import crypto from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { seedReferenceData } from "../prisma/seed.js";
import { getPrismaClient, disconnectPrisma } from "../src/config/prisma.js";
import {
  IndustryCode,
  LedgerAccountType,
  MerchantStatus,
  OrderStatus,
  PaymentAttemptStatus,
  ProviderCode,
  RecordStatus,
  RoleCode,
  UserStatus,
  WithdrawalDestinationType,
  WithdrawalStatus,
} from "../src/generated/prisma/enums.js";
import type { AuthContext } from "../src/middleware/auth.js";
import { getAccountBalance } from "../src/modules/ledger/ledger.service.js";
import {
  listCashierTipWithdrawals,
  withdrawCashierTips,
} from "../src/modules/ledger/withdrawal.service.js";
import { scopeKeys } from "../src/modules/ledger/chartOfAccounts.js";
import {
  initiateHostedDigitalPayment,
  processAddisPayCallback,
  syncDigitalOrderStatus,
} from "../src/modules/orders/digital-payment.service.js";
import { confirmOrder, createDraftOrder, recordCashPayment } from "../src/modules/orders/orders.service.js";
import {
  AddisPayHostedAdapter,
  formatAddisPayAccountNumber,
  formatAddisPayPhone,
  normalizeAddisPayStatus,
  parseEtbToSantim,
  santimToEtbNumber,
  toAddisPayPaymentProvider,
  verifyAddisPayC2bSignature,
} from "../src/modules/providers/addispay.adapter.js";
import type { PaymentGatewayAdapter } from "../src/modules/providers/provider.interfaces.js";
import { AppError } from "../src/utils/appError.js";
import { hashSecret } from "../src/utils/crypto.js";

const runTag = crypto.randomInt(100000, 999999);
const makePhone = (suffix: string) => `+2519${String(runTag).slice(0, 4)}${suffix}`;

describe("AddisPay Hosted Checkout v2 Adapter", () => {
  it("formats santim, ETB amounts, phones, statuses, and C2B signatures accurately", () => {
    expect(santimToEtbNumber(10150n)).toBe(101.5);
    expect(santimToEtbNumber(5000n)).toBe(50);
    expect(parseEtbToSantim("102.50")).toBe(10250n);
    expect(parseEtbToSantim(100)).toBe(10000n);
    expect(formatAddisPayPhone("0934551781")).toBe("251934551781");
    expect(formatAddisPayPhone("+251722399868")).toBe("251722399868");

    expect(normalizeAddisPayStatus("success")).toBe("SUCCESSFUL");
    expect(normalizeAddisPayStatus("FAILED")).toBe("FAILED");
    expect(normalizeAddisPayStatus("expired")).toBe("EXPIRED");
    expect(normalizeAddisPayStatus("pending")).toBe("PENDING");

    const sigKey = "a".repeat(128);
    const uuid = "b23e0c87-034e-4597-9dce-b473b0517433";
    expect(verifyAddisPayC2bSignature(`${sigKey}${uuid}`, uuid, sigKey)).toBe(true);
    expect(verifyAddisPayC2bSignature(`${sigKey}wrong`, uuid, sigKey)).toBe(false);
    expect(verifyAddisPayC2bSignature(undefined, uuid, sigKey)).toBe(false);
  });

  it("calls /checkout-api/v2/create-order with Auth header and /transaction/check-status", async () => {
    const calls: Array<{ url: string; method: string; headers: HeadersInit | undefined; body?: string }> = [];
    const mockFetch: typeof fetch = async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      calls.push({
        url,
        method: init?.method ?? "GET",
        headers: init?.headers,
        body: typeof init?.body === "string" ? init.body : undefined,
      });

      if (url.endsWith("/checkout-api/v2/create-order")) {
        return new Response(
          JSON.stringify({
            status: "success",
            status_code: 200,
            data: {
              uuid: "uuid-uat-123",
              tx_ref: "att-1",
              total_amount: 101.5,
              currency: "ETB",
              checkout_url: "https://uat.checkout.addispay.et/pay",
            },
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        );
      }

      if (url.includes("/checkout-api/v2/transaction/check-status?uuid=uuid-pending")) {
        return new Response(
          JSON.stringify({
            message: "[311] transaction data not found",
            status_code: 311,
            data: null,
          }),
          { status: 400, headers: { "content-type": "application/json" } }
        );
      }

      return new Response(
        JSON.stringify({
          status_code: 200,
          data: {
            transaction_id: "ADP-999",
            third_party_transaction_ref: "FT-777",
            status: "success",
            deposit_created: "101.50",
            deposited_amount: "101.50",
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    };

    const adapter = new AddisPayHostedAdapter({
      baseUrl: "https://uat.api.addispay.et",
      apiKey: "test-uat-key",
      publicBaseUrl: "https://api.example.com",
      redirectUrl: "https://efoypay.et/payment/return",
      fetchImpl: mockFetch,
    });

    const created = await adapter.initiateQr({
      orderId: "ord-1",
      orderReferenceCode: "EFY-1001",
      amountSantim: 10150n,
      idempotencyKey: "att-1",
      expiresInSeconds: 600,
      customerPhone: "+251911223344",
      customerName: "Zema Cafe",
    });

    expect(created.providerIntentRef).toBe("uuid-uat-123");
    expect(created.checkoutUrl).toBe("https://uat.checkout.addispay.et/pay/uuid-uat-123");

    const createCall = calls[0]!;
    expect(createCall.url).toBe("https://uat.api.addispay.et/checkout-api/v2/create-order");
    expect((createCall.headers as Record<string, string>).Auth).toBe("test-uat-key");
    const sent = JSON.parse(createCall.body!) as { data: Record<string, unknown> };
    expect(sent.data.total_amount).toBe(101.5);
    expect(sent.data.beneficiaries).toBeUndefined();
    expect(sent.data.success_callback_url).toBe("https://api.example.com/api/v1/webhooks/addispay/success");

    const pendingRes = await adapter.queryPaymentStatus("uuid-pending");
    expect(pendingRes.status).toBe("PENDING");

    const paidRes = await adapter.queryPaymentStatus("uuid-uat-123");
    expect(paidRes.status).toBe("SUCCESSFUL");
    expect(paidRes.providerTxRef).toBe("ADP-999");
    expect(paidRes.totalAmountSantim).toBe(10150n);
  });

  it("initiates Custom Checkout direct push (/payment/initiate-payment) by phone or bank account", async () => {
    expect(toAddisPayPaymentProvider("CBE_BIRR")).toBe("cbe");
    expect(toAddisPayPaymentProvider("TELEBIRR")).toBe("telebirr");
    expect(formatAddisPayAccountNumber("1000123456789")).toBe("1000123456789");
    expect(formatAddisPayAccountNumber("0911223344")).toBe("251911223344");

    const calls: Array<{ url: string; body?: Record<string, unknown> }> = [];
    const mockFetch: typeof fetch = async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      const body =
        typeof init?.body === "string" ? (JSON.parse(init.body) as Record<string, unknown>) : undefined;
      calls.push({ url, body });

      if (url.endsWith("/checkout-api/v2/create-order")) {
        return new Response(
          JSON.stringify({
            status: "success",
            status_code: 200,
            data: {
              uuid: "uuid-push-1",
              checkout_url: "https://uat.checkout.addispay.et/pay/uuid-push-1",
            },
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        );
      }

      return new Response(
        JSON.stringify({
          status: "success",
          status_code: 200,
          message: "Payment completed successfully",
          data: {
            uuid: "uuid-push-1",
            payment_provider: "cbe",
            account_number: "1000123456789",
            total_amount: 101.5,
            status: "success",
            addispay_transaction_id: "ADP-CBE-1",
            third_party_ref_number: "FT-CBE-1",
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    };

    const adapter = new AddisPayHostedAdapter({
      baseUrl: "https://uat.api.addispay.et",
      apiKey: "test-uat-key",
      fetchImpl: mockFetch,
    });

    const pushRes = await adapter.initiateUssdPush({
      orderId: "ord-cbe-1",
      orderReferenceCode: "EFY-CBE1",
      providerCode: "CBE_BIRR",
      customerAccount: "1000123456789",
      amountSantim: 10150n,
      idempotencyKey: "att-cbe-1",
      expiresInSeconds: 600,
    });

    expect(calls).toHaveLength(2);
    expect(calls[1]!.url).toBe("https://uat.api.addispay.et/checkout-api/v2/payment/initiate-payment");
    expect(calls[1]!.body).toMatchObject({
      uuid: "uuid-push-1",
      account_number: "1000123456789",
      total_amount: 101.5,
      payment_provider: "cbe",
    });
    expect(pushRes.immediateResult?.status).toBe("SUCCESSFUL");
    expect(pushRes.immediateResult?.providerTxRef).toBe("ADP-CBE-1");
  });

  it("formats AddisPay direct-b2c payout request cleanly and accepts status_code 913", async () => {
    const calls: Array<{ url: string; body?: Record<string, unknown> }> = [];
    const mockFetch: typeof fetch = async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      const body =
        typeof init?.body === "string" ? (JSON.parse(init.body) as Record<string, unknown>) : undefined;
      calls.push({ url, body });

      return new Response(
        JSON.stringify({
          message:
            "The direct b2c payment has been processed successfully, The customer shall receive the paid amount.",
          details: "",
          status_code: 913,
          data: null,
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    };

    const adapter = new AddisPayHostedAdapter({
      baseUrl: "https://uat.api.addispay.et",
      apiKey: "test-uat-key",
      fetchImpl: mockFetch,
    });

    const res = await adapter.initiatePayout({
      withdrawalId: "wd-1",
      destinationType: "TELEBIRR",
      destinationAccount: "0911223344",
      amountSantim: 350n,
      idempotencyKey: "tipwd-1",
      customerName: "Hosted Cashier",
    });

    expect(calls).toHaveLength(1);
    expect(calls[0]!.url).toBe("https://uat.api.addispay.et/checkout-api/v1/payment/direct-b2c");
    expect(calls[0]!.body).toMatchObject({
      data: {
        payment_method: "telebirr",
        phone_number: "251911223344",
        total_amount: "3.50",
        tx_ref: "tipwd-1",
        currency: "ETB",
      },
    });
    expect(res.status).toBe("COMPLETED");
  });
});

describe("AddisPay Hosted Checkout End-to-End Integration (DB + Ledger)", () => {
  const prisma = getPrismaClient()!;
  let merchantId = "";
  let branchId = "";
  let cashierAuth: AuthContext;
  let cashierId = "";

  const prevSig = process.env.ADDISPAY_SECURITY_SIGNATURE;

  beforeAll(async () => {
    const existingPerm = await prisma.permission.findUnique({ where: { code: "order:create" } });
    if (!existingPerm) {
      await seedReferenceData(prisma);
    }

    const industry = await prisma.merchantIndustry.findUniqueOrThrow({
      where: { code: IndustryCode.RESTAURANT_CAFE },
    });

    const merchant = await prisma.merchant.create({
      data: {
        industryId: industry.id,
        businessName: `AddisPay Cafe ${runTag}`,
        displayName: `AddisPay Cafe ${runTag}`,
        primaryPhone: makePhone("7101"),
        primaryEmail: `merchant-${runTag}@efoypay.test`,
        status: MerchantStatus.ACTIVE,
        tippingEnabled: true,
      },
    });
    merchantId = merchant.id;

    const branch = await prisma.branch.create({
      data: {
        merchantId,
        name: "Piassa Branch",
        code: `PS-${runTag}`,
        status: RecordStatus.ACTIVE,
      },
    });
    branchId = branch.id;

    const cashierPinHash = await hashSecret("482910");
    const cashier = await prisma.user.create({
      data: {
        merchantId,
        role: RoleCode.CASHIER,
        fullName: "Hosted Cashier",
        phone: makePhone("7102"),
        pinHash: cashierPinHash,
        status: UserStatus.ACTIVE,
      },
    });
    cashierId = cashier.id;

    await prisma.userBranchAssignment.create({
      data: { merchantId, userId: cashierId, branchId, isPrimary: true },
    });

    cashierAuth = {
      userId: cashierId,
      role: RoleCode.CASHIER,
      merchantId,
      sessionId: `sess-${runTag}`,
      permissions: new Set(["order:create", "order:read", "order:cancel"]),
      assignedBranchIds: [branchId],
    };
  }, 120000);

  afterAll(async () => {
    if (prevSig === undefined) {
      delete process.env.ADDISPAY_SECURITY_SIGNATURE;
    } else {
      process.env.ADDISPAY_SECURITY_SIGNATURE = prevSig;
    }

    if (merchantId) {
      await prisma.auditLog.deleteMany({ where: { merchantId } });
      await prisma.webhookEvent.deleteMany({
        where: { paymentAttempt: { merchantId } },
      });
      await prisma.tip.deleteMany({ where: { merchantId } });
      await prisma.ledgerEntry.deleteMany({
        where: { journal: { merchantId } },
      });
      await prisma.ledgerJournal.deleteMany({ where: { merchantId } });
      await prisma.withdrawal.deleteMany({ where: { merchantId } });
      await prisma.wallet.deleteMany({ where: { merchantId } });
      await prisma.ledgerAccount.deleteMany({ where: { merchantId } });
      await prisma.paymentAttempt.deleteMany({ where: { merchantId } });
      await prisma.commissionSnapshot.deleteMany({ where: { merchantId } });
      await prisma.orderItem.deleteMany({ where: { order: { merchantId } } });
      await prisma.order.deleteMany({ where: { merchantId } });
      await prisma.userBranchAssignment.deleteMany({ where: { merchantId } });
      await prisma.user.deleteMany({ where: { merchantId } });
      await prisma.branch.deleteMany({ where: { merchantId } });
      await prisma.merchant.deleteMany({ where: { id: merchantId } });
    }
    await disconnectPrisma();
  }, 120000);

  it("initiates hosted checkout, blocks cash conversion, verifies webhook signature, and posts balanced ledger + tip", async () => {
    process.env.ADDISPAY_SECURITY_SIGNATURE = "sec-sign-test-123456";

    // Order for 100.00 ETB + 5.00 ETB tip (customer also pays 1.50 ETB 1.5% platform fee)
    const draft = await createDraftOrder(cashierAuth, {
      branchId,
      items: [{ oneTimeItem: { itemName: "Special Kitfo", unitPriceSantim: 10000n }, quantity: 1 }],
      tipAmountSantim: 500n,
    });
    const confirmed = await confirmOrder(cashierAuth, draft.id, {
      providerCode: ProviderCode.TELEBIRR,
    });
    expect(confirmed.status).toBe(OrderStatus.AWAITING_PAYMENT);
    expect(BigInt(confirmed.feeAmountSantim)).toBeGreaterThan(0n);

    let gatewayCalls = 0;
    const mockGateway: PaymentGatewayAdapter = {
      async initiateQr(input) {
        gatewayCalls++;
        return {
          providerIntentRef: `session-${runTag}-1`,
          checkoutUrl: `https://uat.checkout.addispay.et/pay/session-${runTag}-1`,
          qrPayload: `https://uat.checkout.addispay.et/pay/session-${runTag}-1`,
          txRef: input.idempotencyKey,
        };
      },
      async initiateUssdPush(input) {
        return this.initiateQr({
          ...input,
        });
      },
      async queryPaymentStatus() {
        return { status: "PENDING" };
      },
    };

    const idemKey = `hosted-${runTag}-001`;
    const initiated = await initiateHostedDigitalPayment(
      cashierAuth,
      confirmed.id,
      {
        idempotencyKey: idemKey,
        providerCode: ProviderCode.TELEBIRR,
        channel: "QR",
      },
      "127.0.0.1",
      mockGateway
    );

    expect(initiated.checkoutUrl).toBe(`https://uat.checkout.addispay.et/pay/session-${runTag}-1`);
    expect(initiated.status).toBe(PaymentAttemptStatus.AWAITING_CUSTOMER_AUTHORIZATION);
    expect(initiated.idempotentReplay).toBe(false);
    expect(gatewayCalls).toBe(1);

    // Idempotent replay does NOT re-call AddisPay
    const replay = await initiateHostedDigitalPayment(
      cashierAuth,
      confirmed.id,
      {
        idempotencyKey: idemKey,
        providerCode: ProviderCode.TELEBIRR,
        channel: "QR",
      },
      "127.0.0.1",
      mockGateway
    );
    expect(replay.idempotentReplay).toBe(true);
    expect(gatewayCalls).toBe(1);

    // Cash recording MUST remain blocked while digital attempt is unresolved
    await expect(
      recordCashPayment(cashierAuth, confirmed.id, {
        idempotencyKey: `cash-block-${runTag}`,
        amountTenderedSantim: BigInt(confirmed.baseAmountSantim),
      })
    ).rejects.toMatchObject({
      code: "DIGITAL_ATTEMPT_IN_PROGRESS",
      statusCode: 409,
    });

    // Sync while AddisPay reports PENDING keeps order AWAITING_PAYMENT
    const syncedPending = await syncDigitalOrderStatus(
      cashierAuth,
      confirmed.id,
      "127.0.0.1",
      mockGateway
    );
    expect(syncedPending.status).toBe(OrderStatus.AWAITING_PAYMENT);

    // Forged callback signature must fail with 401 and leave order unpaid
    await expect(
      processAddisPayCallback(
        {
          session_uuid: `session-${runTag}-1`,
          order_id: initiated.paymentAttemptId,
          addispay_transaction_id: `ADP-BAD-${runTag}`,
          payment_status: "success",
          status_code: 200,
          total_amount: santimToEtbNumber(BigInt(confirmed.totalPayableSantim)),
          signature: "tampered-signature",
        },
        "success",
        "127.0.0.1"
      )
    ).rejects.toBeInstanceOf(AppError);

    // Authentic signed AddisPay C2B callback completes order & posts separated ledger
    const validSig = `sec-sign-test-123456session-${runTag}-1`;
    const cbRes = await processAddisPayCallback(
      {
        session_uuid: `session-${runTag}-1`,
        order_id: initiated.paymentAttemptId,
        addispay_transaction_id: `ADP-OK-${runTag}`,
        third_party_transaction_ref: `FT-${runTag}`,
        payment_status: "success",
        status_code: 200,
        amount: santimToEtbNumber(BigInt(confirmed.totalPayableSantim)),
        total_amount: santimToEtbNumber(BigInt(confirmed.totalPayableSantim)),
        signature: validSig,
      },
      "success",
      "127.0.0.1"
    );
    expect(cbRes.accepted).toBe(true);
    expect(cbRes.signatureValid).toBe(true);
    expect(cbRes.status).toBe(OrderStatus.PAID);

    // Duplicate callback does NOT double-credit balances
    await processAddisPayCallback(
      {
        session_uuid: `session-${runTag}-1`,
        order_id: initiated.paymentAttemptId,
        addispay_transaction_id: `ADP-OK-${runTag}`,
        payment_status: "success",
        status_code: 200,
        total_amount: santimToEtbNumber(BigInt(confirmed.totalPayableSantim)),
        signature: validSig,
      },
      "success",
      "127.0.0.1"
    );

    const [merchantAcc, cashierTipAcc] = await Promise.all([
      prisma.ledgerAccount.findUniqueOrThrow({
        where: { scopeKey: scopeKeys.merchantProceeds(merchantId) },
      }),
      prisma.ledgerAccount.findUniqueOrThrow({
        where: { scopeKey: scopeKeys.cashierTips(merchantId, cashierId) },
      }),
    ]);

    const [merchantBal, tipBal] = await Promise.all([
      getAccountBalance(merchantAcc.id),
      getAccountBalance(cashierTipAcc.id),
    ]);

    // Merchant gets 100% of sale base (10000), cashier gets 100% of tip (500), separated!
    expect(merchantBal.balanceSantim).toBe("10000");
    expect(tipBal.balanceSantim).toBe("500");

    // Failed B2C payout reverses the hold cleanly back to 500 santim
    await expect(
      withdrawCashierTips({
        merchantId,
        userId: cashierId,
        destinationType: WithdrawalDestinationType.TELEBIRR,
        destinationAccount: "0911223344",
        amountSantim: 350n,
        idempotencyKey: `tipwd-fail-${runTag}`,
        payoutGateway: {
          initiatePayout: async () => {
            throw new AppError("[203] Insufficient Funds", 400, "GATEWAY_PAYOUT_FAILED");
          },
        },
      })
    ).rejects.toMatchObject({ code: "GATEWAY_PAYOUT_FAILED" });

    const tipBalAfterFail = await getAccountBalance(cashierTipAcc.id);
    expect(tipBalAfterFail.balanceSantim).toBe("500");

    // Successful B2C payout deducts 350 santim -> 150 santim remaining
    const wdSuccess = await withdrawCashierTips({
      merchantId,
      userId: cashierId,
      destinationType: WithdrawalDestinationType.TELEBIRR,
      destinationAccount: "0911223344",
      amountSantim: 350n,
      idempotencyKey: `tipwd-ok-${runTag}`,
      payoutGateway: {
        initiatePayout: async () => ({
          providerPayoutRef: `ADP-B2C-${runTag}`,
          status: "COMPLETED",
        }),
      },
    });
    expect(wdSuccess.withdrawal.status).toBe(WithdrawalStatus.COMPLETED);
    expect(wdSuccess.walletAvailableSantim).toBe("150");

    const history = await listCashierTipWithdrawals({ merchantId, userId: cashierId });
    expect(history).toHaveLength(2);
    expect(history.some((w) => w.status === WithdrawalStatus.COMPLETED)).toBe(true);
    expect(history.some((w) => w.status === WithdrawalStatus.FAILED)).toBe(true);

    const checkAcc = await prisma.ledgerAccount.findUniqueOrThrow({
      where: {
        scopeKey: scopeKeys.provider(LedgerAccountType.PROVIDER_CLEARING, ProviderCode.TELEBIRR),
      },
    });
    expect(checkAcc.id).toBeTruthy();
  }, 240000);

  it("switches unscanned QR attempt to USSD_PUSH prompt with updated provider + tip and settles separated proceeds & tip", async () => {
    process.env.ADDISPAY_SECURITY_SIGNATURE = "sec-sign-test-123456";

    const [merchantAccBefore, tipAccBefore] = await Promise.all([
      prisma.ledgerAccount.findUniqueOrThrow({
        where: { scopeKey: scopeKeys.merchantProceeds(merchantId) },
      }),
      prisma.ledgerAccount.findUniqueOrThrow({
        where: { scopeKey: scopeKeys.cashierTips(merchantId, cashierId) },
      }),
    ]);
    const [balMerchBefore, balTipBefore] = await Promise.all([
      getAccountBalance(merchantAccBefore.id),
      getAccountBalance(tipAccBefore.id),
    ]);

    const draft = await createDraftOrder(cashierAuth, {
      branchId,
      items: [{ oneTimeItem: { itemName: "Special Pizza", unitPriceSantim: 20000n }, quantity: 1 }],
      tipAmountSantim: 0n,
    });
    const confirmed = await confirmOrder(cashierAuth, draft.id, {
      providerCode: ProviderCode.TELEBIRR,
    });
    const initialFee = BigInt(confirmed.feeAmountSantim);
    expect(BigInt(confirmed.tipAmountSantim)).toBe(0n);

    let lastPushAmountSantim = 0n;
    const switchGateway: PaymentGatewayAdapter = {
      async initiateQr(input) {
        return {
          providerIntentRef: `qr-session-${runTag}`,
          checkoutUrl: `https://uat.checkout.addispay.et/pay/qr-session-${runTag}`,
          qrPayload: `https://uat.checkout.addispay.et/pay/qr-session-${runTag}`,
          txRef: input.idempotencyKey,
        };
      },
      async initiateUssdPush(input) {
        lastPushAmountSantim = input.amountSantim;
        return {
          providerIntentRef: `push-session-${runTag}`,
          checkoutUrl: `https://uat.checkout.addispay.et/pay/push-session-${runTag}`,
          txRef: input.idempotencyKey,
        };
      },
      async queryPaymentStatus() {
        return { status: "PENDING" };
      },
    };

    const qrRes = await initiateHostedDigitalPayment(
      cashierAuth,
      confirmed.id,
      {
        idempotencyKey: `qr-init-${runTag}`,
        providerCode: ProviderCode.TELEBIRR,
        channel: "QR",
      },
      "127.0.0.1",
      switchGateway
    );
    expect(qrRes.status).toBe(PaymentAttemptStatus.AWAITING_CUSTOMER_AUTHORIZATION);

    // Cashier switches to "Customer can't scan? Send payment prompt" with CBE Birr + 15.00 ETB tip
    const pushRes = await initiateHostedDigitalPayment(
      cashierAuth,
      confirmed.id,
      {
        idempotencyKey: `push-switch-${runTag}`,
        providerCode: ProviderCode.CBE_BIRR,
        channel: "USSD_PUSH",
        customerPhone: "0911223344",
        tipAmountSantim: 1500n,
      },
      "127.0.0.1",
      switchGateway
    );

    expect(pushRes.status).toBe(PaymentAttemptStatus.AWAITING_CUSTOMER_AUTHORIZATION);
    expect(BigInt(pushRes.totalPayableSantim)).toBe(20000n + initialFee + 1500n);
    expect(lastPushAmountSantim).toBe(20000n + initialFee + 1500n);

    // Overlapping USSD_PUSH attempt while prompt is active must fail with 409
    await expect(
      initiateHostedDigitalPayment(
        cashierAuth,
        confirmed.id,
        {
          idempotencyKey: `push-dup-${runTag}`,
          providerCode: ProviderCode.TELEBIRR,
          channel: "USSD_PUSH",
          customerPhone: "0911223344",
        },
        "127.0.0.1",
        switchGateway
      )
    ).rejects.toMatchObject({
      code: "DIGITAL_ATTEMPT_IN_PROGRESS",
      statusCode: 409,
    });

    const supersededQr = await prisma.paymentAttempt.findUniqueOrThrow({
      where: { id: qrRes.paymentAttemptId },
    });
    expect(supersededQr.status).toBe(PaymentAttemptStatus.CANCELLED);
    expect(supersededQr.failureCode).toBe("SUPERSEDED_BY_PROMPT");

    // Settle the CBE_BIRR prompt attempt via signed callback
    const validSig = `sec-sign-test-123456push-session-${runTag}`;
    const cbRes = await processAddisPayCallback(
      {
        session_uuid: `push-session-${runTag}`,
        order_id: pushRes.paymentAttemptId,
        addispay_transaction_id: `ADP-PUSH-${runTag}`,
        payment_status: "success",
        status_code: 200,
        amount: santimToEtbNumber(BigInt(pushRes.totalPayableSantim)),
        total_amount: santimToEtbNumber(BigInt(pushRes.totalPayableSantim)),
        signature: validSig,
      },
      "success",
      "127.0.0.1"
    );
    expect(cbRes.status).toBe(OrderStatus.PAID);

    const [balMerchAfter, balTipAfter] = await Promise.all([
      getAccountBalance(merchantAccBefore.id),
      getAccountBalance(tipAccBefore.id),
    ]);

    expect(BigInt(balMerchAfter.balanceSantim) - BigInt(balMerchBefore.balanceSantim)).toBe(
      20000n
    );
    expect(BigInt(balTipAfter.balanceSantim) - BigInt(balTipBefore.balanceSantim)).toBe(
      1500n
    );
  }, 240000);
});
