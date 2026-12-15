import crypto from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { seedReferenceData } from "../prisma/seed.js";
import { createApp } from "../src/app.js";
import { disconnectPrisma, getPrismaClient } from "../src/config/prisma.js";
import {
  CommissionFeeType,
  CommissionTierScope,
  IndustryCode,
  LedgerAccountType,
  MerchantStatus,
  PaymentAttemptStatus,
  PaymentChannel,
  ProviderCode,
  RecordStatus,
  RoleCode,
  UserStatus,
} from "../src/generated/prisma/enums.js";
import { scopeKeys } from "../src/modules/ledger/chartOfAccounts.js";
import {
  getCashClearingBalance,
  getCashierTipsBalance,
  getMerchantProceedsBalance,
  getOrCreateLedgerAccount,
} from "../src/modules/ledger/ledger.service.js";
import { recordCashPayment } from "../src/modules/orders/orders.service.js";
import { hashSecret } from "../src/utils/crypto.js";

const runTag = crypto.randomInt(100000, 999999);
const makePhone = (suffix: string) => `+2519${String(runTag).slice(0, 4)}${suffix}`;

describe("Phase 3B: Orders, Server Pricing & Cash Sales Integration (TiDB Cloud)", () => {
  const app = createApp();
  const prisma = getPrismaClient()!;

  const createdMerchantIds: string[] = [];
  const createdRuleIds: string[] = [];

  let merchantAId = "";
  let branchA1Id = "";
  let branchA2Id = "";
  let ownerAToken = "";
  let ownerAId = "";
  let cashierA1Id = "";
  let cashierA1Token = "";
  let coffeeItemId = "";
  let cakeItemId = "";
  let unavailableItemId = "";

  let merchantBId = "";
  let branchB1Id = "";
  let cashierB1Token = "";

  beforeAll(async () => {
    const existingPerm = await prisma.permission.findUnique({ where: { code: "order:pay_cash" } });
    if (!existingPerm) {
      await seedReferenceData(prisma);
    }

    const [restaurantIndustry, clinicIndustry, telebirrProvider] = await Promise.all([
      prisma.merchantIndustry.findUniqueOrThrow({
        where: { code: IndustryCode.RESTAURANT_CAFE },
      }),
      prisma.merchantIndustry.findUniqueOrThrow({
        where: { code: IndustryCode.HOSPITAL_CLINIC },
      }),
      prisma.paymentProvider.findUniqueOrThrow({
        where: { code: ProviderCode.TELEBIRR },
      }),
    ]);

    const ownerAPass = `OwnerA!${runTag}Pass`;
    const cashierAPin = "246810";
    const cashierBPin = "135792";
    const [ownerAHash, cashierAHash, cashierBHash] = await Promise.all([
      hashSecret(ownerAPass),
      hashSecret(cashierAPin),
      hashSecret(cashierBPin),
    ]);

    const mA = await prisma.merchant.create({
      data: {
        industryId: restaurantIndustry.id,
        businessName: `Order Bistro ${runTag}`,
        displayName: `Order Bistro ${runTag}`,
        tinNumber: `TIN-${runTag}`,
        primaryPhone: makePhone("7101"),
        status: MerchantStatus.ACTIVE,
        tippingEnabled: true,
        taxRateBps: 1500, // 15% tax
        maxDiscountBps: 2000, // 20% max discount
      },
    });
    merchantAId = mA.id;
    createdMerchantIds.push(merchantAId);

    const [bA1, bA2] = await Promise.all([
      prisma.branch.create({
        data: {
          merchantId: merchantAId,
          name: "Bole Flagship",
          code: `BL-${runTag}`,
          status: RecordStatus.ACTIVE,
        },
      }),
      prisma.branch.create({
        data: {
          merchantId: merchantAId,
          name: "Kazanchis Kiosk",
          code: `KZ-${runTag}`,
          status: RecordStatus.ACTIVE,
        },
      }),
    ]);
    branchA1Id = bA1.id;
    branchA2Id = bA2.id;

    const ownerAPhone = makePhone("7102");
    const cashierA1Phone = makePhone("7103");
    const [oA, cA1] = await Promise.all([
      prisma.user.create({
        data: {
          merchantId: merchantAId,
          role: RoleCode.OWNER,
          fullName: "Order Owner A",
          phone: ownerAPhone,
          passwordHash: ownerAHash,
          status: UserStatus.ACTIVE,
        },
      }),
      prisma.user.create({
        data: {
          merchantId: merchantAId,
          role: RoleCode.CASHIER,
          fullName: "Order Cashier A1",
          phone: cashierA1Phone,
          pinHash: cashierAHash,
          status: UserStatus.ACTIVE,
        },
      }),
    ]);
    ownerAId = oA.id;
    cashierA1Id = cA1.id;

    await prisma.userBranchAssignment.create({
      data: {
        merchantId: merchantAId,
        userId: cashierA1Id,
        branchId: branchA1Id,
      },
    });

    const catA = await prisma.catalogCategory.create({
      data: {
        merchantId: merchantAId,
        name: `Hot Drinks ${runTag}`,
      },
    });

    const [coffee, cake, pausedItem] = await Promise.all([
      prisma.catalogItem.create({
        data: {
          merchantId: merchantAId,
          categoryId: catA.id,
          name: "Macchiato",
          priceSantim: 4500n,
          isAvailable: true,
        },
      }),
      prisma.catalogItem.create({
        data: {
          merchantId: merchantAId,
          categoryId: catA.id,
          name: "Cheesecake",
          priceSantim: 10000n,
          isAvailable: true,
        },
      }),
      prisma.catalogItem.create({
        data: {
          merchantId: merchantAId,
          categoryId: catA.id,
          name: "Seasonal Tea",
          priceSantim: 3000n,
          isAvailable: false,
        },
      }),
    ]);
    coffeeItemId = coffee.id;
    cakeItemId = cake.id;
    unavailableItemId = pausedItem.id;

    // Branch A1 overrides Macchiato price from 4500 -> 5000 santim (50.00 ETB)
    await prisma.branchCatalogItem.create({
      data: {
        branchId: branchA1Id,
        catalogItemId: coffeeItemId,
        priceOverrideSantim: 5000n,
        isAvailable: true,
      },
    });

    // Commission rules on Merchant A & Branch A1 to verify BRANCH_OVERRIDE > MERCHANT precedence
    const [merchRule, branchRule] = await Promise.all([
      prisma.commissionRule.create({
        data: {
          scope: CommissionTierScope.MERCHANT,
          merchantId: merchantAId,
          providerId: telebirrProvider.id,
          feeType: CommissionFeeType.PERCENTAGE,
          platformPercentageBps: 200, // 2%
          providerPercentageBps: 50,
          isActive: true,
          createdById: ownerAId,
        },
      }),
      prisma.commissionRule.create({
        data: {
          scope: CommissionTierScope.BRANCH_OVERRIDE,
          merchantId: merchantAId,
          branchId: branchA1Id,
          providerId: telebirrProvider.id,
          feeType: CommissionFeeType.HYBRID,
          platformPercentageBps: 100, // 1%
          platformFixedSantim: 50n,
          providerPercentageBps: 25, // 0.25%
          providerFixedSantim: 0n,
          isActive: true,
          createdById: ownerAId,
        },
      }),
    ]);
    createdRuleIds.push(merchRule.id, branchRule.id);

    // Merchant B (different tenant)
    const mB = await prisma.merchant.create({
      data: {
        industryId: clinicIndustry.id,
        businessName: `Order Clinic ${runTag}`,
        displayName: `Order Clinic ${runTag}`,
        primaryPhone: makePhone("7201"),
        status: MerchantStatus.ACTIVE,
        tippingEnabled: false,
      },
    });
    merchantBId = mB.id;
    createdMerchantIds.push(merchantBId);

    const bB1 = await prisma.branch.create({
      data: {
        merchantId: merchantBId,
        name: "Main Clinic",
        code: `MC-${runTag}`,
        status: RecordStatus.ACTIVE,
      },
    });
    branchB1Id = bB1.id;

    const cashierB1Phone = makePhone("7202");
    const cB1 = await prisma.user.create({
      data: {
        merchantId: merchantBId,
        role: RoleCode.CASHIER,
        fullName: "Order Cashier B1",
        phone: cashierB1Phone,
        pinHash: cashierBHash,
        status: UserStatus.ACTIVE,
      },
    });
    await prisma.userBranchAssignment.create({
      data: {
        merchantId: merchantBId,
        userId: cB1.id,
        branchId: branchB1Id,
      },
    });

    const [loginOwnerA, loginCashierA1, loginCashierB1] = await Promise.all([
      request(app).post("/api/v1/auth/login").send({
        identifier: ownerAPhone,
        secret: ownerAPass,
        platform: "WEB",
      }),
      request(app).post("/api/v1/auth/login").send({
        identifier: cashierA1Phone,
        secret: cashierAPin,
        platform: "MOBILE",
      }),
      request(app).post("/api/v1/auth/login").send({
        identifier: cashierB1Phone,
        secret: cashierBPin,
        platform: "MOBILE",
      }),
    ]);
    expect(loginOwnerA.status).toBe(200);
    expect(loginCashierA1.status).toBe(200);
    expect(loginCashierB1.status).toBe(200);
    ownerAToken = loginOwnerA.body.data.accessToken;
    cashierA1Token = loginCashierA1.body.data.accessToken;
    cashierB1Token = loginCashierB1.body.data.accessToken;

    await Promise.all([
      getOrCreateLedgerAccount({
        scopeKey: scopeKeys.cashClearing(merchantAId),
        accountType: LedgerAccountType.CASH_CLEARING,
        merchantId: merchantAId,
      }),
      getOrCreateLedgerAccount({
        scopeKey: scopeKeys.merchantProceeds(merchantAId),
        accountType: LedgerAccountType.MERCHANT_PROCEEDS,
        merchantId: merchantAId,
      }),
      getOrCreateLedgerAccount({
        scopeKey: scopeKeys.cashierTips(merchantAId, cashierA1Id),
        accountType: LedgerAccountType.CASHIER_TIPS,
        merchantId: merchantAId,
        userId: cashierA1Id,
      }),
    ]);
  }, 120000);

  afterAll(async () => {
    if (createdRuleIds.length > 0) {
      await prisma.commissionRule.deleteMany({ where: { id: { in: createdRuleIds } } });
    }
    if (createdMerchantIds.length > 0) {
      const journals = await prisma.ledgerJournal.findMany({
        where: { merchantId: { in: createdMerchantIds } },
        select: { id: true },
      });
      const jIds = journals.map((j) => j.id);
      if (jIds.length > 0) {
        await prisma.ledgerEntry.deleteMany({ where: { journalId: { in: jIds } } });
        await prisma.ledgerJournal.updateMany({
          where: { id: { in: jIds }, reversedJournalId: { not: null } },
          data: { reversedJournalId: null },
        });
        await prisma.ledgerJournal.deleteMany({ where: { id: { in: jIds } } });
      }
      await prisma.commissionSnapshot.deleteMany({
        where: { merchantId: { in: createdMerchantIds } },
      });
      await prisma.paymentAttempt.deleteMany({
        where: { merchantId: { in: createdMerchantIds } },
      });
      await prisma.orderItem.deleteMany({
        where: { order: { merchantId: { in: createdMerchantIds } } },
      });
      await prisma.order.deleteMany({
        where: { merchantId: { in: createdMerchantIds } },
      });
      await prisma.customerReference.deleteMany({
        where: { merchantId: { in: createdMerchantIds } },
      });
      await prisma.auditLog.deleteMany({ where: { merchantId: { in: createdMerchantIds } } });
      await prisma.branchCatalogItem.deleteMany({
        where: { branch: { merchantId: { in: createdMerchantIds } } },
      });
      await prisma.catalogItem.deleteMany({ where: { merchantId: { in: createdMerchantIds } } });
      await prisma.catalogCategory.deleteMany({ where: { merchantId: { in: createdMerchantIds } } });
      await prisma.wallet.deleteMany({ where: { merchantId: { in: createdMerchantIds } } });
      await prisma.ledgerAccount.deleteMany({ where: { merchantId: { in: createdMerchantIds } } });
      await prisma.userBranchAssignment.deleteMany({
        where: { merchantId: { in: createdMerchantIds } },
      });
      await prisma.user.deleteMany({ where: { merchantId: { in: createdMerchantIds } } });
      await prisma.branch.deleteMany({ where: { merchantId: { in: createdMerchantIds } } });
      await prisma.merchant.deleteMany({ where: { id: { in: createdMerchantIds } } });
    }
    await disconnectPrisma();
  }, 90000);

  let lifecycleOrderId = "";

  it("rejects client price/tenant tampering, unavailable items, and prohibited metadata on draft creation", async () => {
    const tampered = await request(app)
      .post("/api/v1/orders")
      .set("Authorization", `Bearer ${cashierA1Token}`)
      .send({
        branchId: branchA1Id,
        merchantId: merchantBId,
        items: [{ catalogItemId: coffeeItemId, quantity: 1 }],
      });
    expect(tampered.status).toBe(400);

    const unavailableRes = await request(app)
      .post("/api/v1/orders")
      .set("Authorization", `Bearer ${cashierA1Token}`)
      .send({
        branchId: branchA1Id,
        items: [{ catalogItemId: unavailableItemId, quantity: 1 }],
      });
    expect(unavailableRes.status).toBe(409);

    const sensitiveMeta = await request(app)
      .post("/api/v1/orders")
      .set("Authorization", `Bearer ${cashierA1Token}`)
      .send({
        branchId: branchA1Id,
        items: [{ catalogItemId: coffeeItemId, quantity: 1 }],
        industryMetadata: { diagnosis: "confidential" },
      });
    expect(sensitiveMeta.status).toBe(400);

    const createRes = await request(app)
      .post("/api/v1/orders")
      .set("Authorization", `Bearer ${cashierA1Token}`)
      .send({
        branchId: branchA1Id,
        items: [
          { catalogItemId: coffeeItemId, quantity: 2 },
          {
            oneTimeItem: { itemName: "Fresh Avocado Juice", unitPriceSantim: "6000" },
            quantity: 1,
          },
        ],
        industryMetadata: { tableNumber: "T-04" },
      });
    expect(createRes.status).toBe(201);
    const order = createRes.body.data;
    lifecycleOrderId = order.id;
    expect(order.subtotalSantim).toBe("16000");
    expect(order.taxSantim).toBe("2400");
    expect(order.isOneTimeSale).toBe(true);
    expect(order.status).toBe("DRAFT");

    const coffeeLine = order.items.find((i: { catalogItemId: string | null }) => i.catalogItemId === coffeeItemId);
    expect(coffeeLine.unitPriceSantim).toBe("5000");
  }, 150000);

  it("supports draft item CRUD, enforces discount caps, locks CommissionSnapshot, and blocks post-confirm edits", async () => {
    const addCake = await request(app)
      .post(`/api/v1/orders/${lifecycleOrderId}/items`)
      .set("Authorization", `Bearer ${cashierA1Token}`)
      .send({ catalogItemId: cakeItemId, quantity: 1 });
    expect(addCake.status).toBe(200);
    expect(addCake.body.data.subtotalSantim).toBe("26000");
    const coffeeLine = addCake.body.data.items.find((i: { catalogItemId: string | null }) => i.catalogItemId === coffeeItemId);
    const cakeLine = addCake.body.data.items.find((i: { catalogItemId: string | null }) => i.catalogItemId === cakeItemId);

    const qtyRes = await request(app)
      .patch(`/api/v1/orders/${lifecycleOrderId}/items/${coffeeLine.id}`)
      .set("Authorization", `Bearer ${cashierA1Token}`)
      .send({ quantity: 3 });
    expect(qtyRes.status).toBe(200);
    expect(qtyRes.body.data.subtotalSantim).toBe("31000");

    const delCake = await request(app)
      .delete(`/api/v1/orders/${lifecycleOrderId}/items/${cakeLine.id}`)
      .set("Authorization", `Bearer ${cashierA1Token}`);
    expect(delCake.status).toBe(200);
    expect(delCake.body.data.subtotalSantim).toBe("21000");

    const badDiscount = await request(app)
      .patch(`/api/v1/orders/${lifecycleOrderId}`)
      .set("Authorization", `Bearer ${cashierA1Token}`)
      .send({ discountSantim: "5000" });
    expect(badDiscount.status).toBe(400);

    const confirmRes = await request(app)
      .post(`/api/v1/orders/${lifecycleOrderId}/confirm`)
      .set("Authorization", `Bearer ${cashierA1Token}`)
      .send({
        providerCode: "TELEBIRR",
        discountSantim: "1000",
        tipAmountSantim: "1500",
      });
    expect(confirmRes.status).toBe(200);
    const confirmed = confirmRes.body.data;
    expect(confirmed.status).toBe("AWAITING_PAYMENT");
    expect(confirmed.baseAmountSantim).toBe("20000");
    expect(confirmed.taxSantim).toBe("3000");
    expect(confirmed.feeAmountSantim).toBe("300");
    expect(confirmed.tipAmountSantim).toBe("1500");
    expect(confirmed.totalPayableSantim).toBe("24800");
    expect(confirmed.commissionSnapshot.appliedScope).toBe("BRANCH_OVERRIDE");
    expect(confirmed.commissionSnapshot.chargedTo).toBe("CUSTOMER");

    const lockedRes = await request(app)
      .post(`/api/v1/orders/${lifecycleOrderId}/items`)
      .set("Authorization", `Bearer ${cashierA1Token}`)
      .send({ catalogItemId: cakeItemId, quantity: 1 });
    expect(lockedRes.status).toBe(409);
  }, 150000);

  it("records cash payment idempotently, isolates CASH_CLEARING from digital accounts, emits sanitized receipt, and logs audit events", async () => {
    const preCashClearing = BigInt((await getCashClearingBalance(merchantAId)).balanceSantim);
    const preProceeds = BigInt((await getMerchantProceedsBalance(merchantAId)).balanceSantim);
    const preTips = BigInt((await getCashierTipsBalance(merchantAId, cashierA1Id)).balanceSantim);

    // Create & confirm Cheesecake order (10000 + 15% tax 1500 = 11500)
    const created = await request(app)
      .post("/api/v1/orders")
      .set("Authorization", `Bearer ${cashierA1Token}`)
      .send({
        branchId: branchA1Id,
        items: [{ catalogItemId: cakeItemId, quantity: 1 }],
      });
    const orderId = created.body.data.id;

    // Missing confirmation blocks cash payment
    const unconfirmedPay = await request(app)
      .post(`/api/v1/orders/${orderId}/pay/cash`)
      .set("Authorization", `Bearer ${cashierA1Token}`)
      .set("Idempotency-Key", `cash-${runTag}-unconf`)
      .send({ amountTenderedSantim: "11500" });
    expect(unconfirmedPay.status).toBe(409);

    const conf = await request(app)
      .post(`/api/v1/orders/${orderId}/confirm`)
      .set("Authorization", `Bearer ${cashierA1Token}`)
      .send({ providerCode: "CASH" });
    expect(conf.status).toBe(200);

    // Missing Idempotency-Key rejected
    const missingKey = await request(app)
      .post(`/api/v1/orders/${orderId}/pay/cash`)
      .set("Authorization", `Bearer ${cashierA1Token}`)
      .send({ amountTenderedSantim: "11500" });
    expect(missingKey.status).toBe(400);

    // Wrong cash amount rejected
    const wrongAmt = await request(app)
      .post(`/api/v1/orders/${orderId}/pay/cash`)
      .set("Authorization", `Bearer ${cashierA1Token}`)
      .set("Idempotency-Key", `cash-${runTag}-wrong`)
      .send({ amountTenderedSantim: "11400" });
    expect(wrongAmt.status).toBe(400);

    // Valid cash payment
    const idemKey = `cash-${runTag}-valid-1`;
    const paidRes = await request(app)
      .post(`/api/v1/orders/${orderId}/pay/cash`)
      .set("Authorization", `Bearer ${cashierA1Token}`)
      .set("Idempotency-Key", idemKey)
      .send({ amountTenderedSantim: "11500", note: "Paid exact cash" });
    expect(paidRes.status).toBe(200);
    expect(paidRes.body.idempotentReplay).toBe(false);
    expect(paidRes.body.data.status).toBe("PAID");
    expect(paidRes.body.data.settledProviderCode).toBe("CASH");
    expect(paidRes.body.data.totalPayableSantim).toBe("11500");

    // Verify ledger separation: CASH_CLEARING +11500, MERCHANT_PROCEEDS +0, CASHIER_TIPS +0
    const postCashClearing = BigInt((await getCashClearingBalance(merchantAId)).balanceSantim);
    const postProceeds = BigInt((await getMerchantProceedsBalance(merchantAId)).balanceSantim);
    const postTips = BigInt((await getCashierTipsBalance(merchantAId, cashierA1Id)).balanceSantim);
    expect(postCashClearing - preCashClearing).toBe(11500n);
    expect(postProceeds - preProceeds).toBe(0n);
    expect(postTips - preTips).toBe(0n);

    // Replay same Idempotency-Key -> idempotentReplay: true, balance unchanged
    const replayRes = await request(app)
      .post(`/api/v1/orders/${orderId}/pay/cash`)
      .set("Authorization", `Bearer ${cashierA1Token}`)
      .set("Idempotency-Key", idemKey)
      .send({ amountTenderedSantim: "11500" });
    expect(replayRes.status).toBe(200);
    expect(replayRes.body.idempotentReplay).toBe(true);
    expect(BigInt((await getCashClearingBalance(merchantAId)).balanceSantim)).toBe(postCashClearing);

    // Duplicate cash payment with NEW Idempotency-Key rejected 409 ALREADY_PAID
    const dupPay = await request(app)
      .post(`/api/v1/orders/${orderId}/pay/cash`)
      .set("Authorization", `Bearer ${cashierA1Token}`)
      .set("Idempotency-Key", `cash-${runTag}-dup-2`)
      .send({ amountTenderedSantim: "11500" });
    expect(dupPay.status).toBe(409);

    // Cancel paid order blocked
    const cancelPaid = await request(app)
      .post(`/api/v1/orders/${orderId}/cancel`)
      .set("Authorization", `Bearer ${cashierA1Token}`)
      .send({ reason: "Customer changed mind" });
    expect(cancelPaid.status).toBe(409);

    // Receipt DTO check (no sensitive or internal ledger fields)
    const receiptRes = await request(app)
      .get(`/api/v1/orders/${orderId}/receipt`)
      .set("Authorization", `Bearer ${cashierA1Token}`);
    expect(receiptRes.status).toBe(200);
    const receipt = receiptRes.body.data;
    expect(receipt.paymentMethod).toBe("CASH");
    expect(receipt.subtotalSantim).toBe("10000");
    expect(receipt.taxSantim).toBe("1500");
    expect(receipt.totalPaidSantim).toBe("11500");
    const serialized = JSON.stringify(receipt);
    expect(serialized).not.toContain("ledgerAccountId");
    expect(serialized).not.toContain("journalId");
    expect(serialized).not.toContain("pinHash");
    expect(serialized).not.toContain("customerPhoneHash");

    // AuditLog verification
    const audits = await prisma.auditLog.findMany({
      where: { entityType: "Order", entityId: orderId },
      select: { action: true },
    });
    const actions = audits.map((a) => a.action);
    expect(actions).toContain("ORDER_CREATED");
    expect(actions).toContain("ORDER_CONFIRMED");
    expect(actions).toContain("CASH_PAYMENT_RECORDED");
  }, 240000);

  it("blocks cash conversion and cancellation while an unresolved digital PaymentAttempt exists", async () => {
    const created = await request(app)
      .post("/api/v1/orders")
      .set("Authorization", `Bearer ${cashierA1Token}`)
      .send({
        branchId: branchA1Id,
        items: [{ catalogItemId: cakeItemId, quantity: 1 }],
      });
    const orderId = created.body.data.id;
    const confRes = await request(app)
      .post(`/api/v1/orders/${orderId}/confirm`)
      .set("Authorization", `Bearer ${cashierA1Token}`)
      .send({ providerCode: "TELEBIRR" });
    expect(confRes.status).toBe(200);

    const telebirr = await prisma.paymentProvider.findUniqueOrThrow({
      where: { code: ProviderCode.TELEBIRR },
    });
    const digitalAttempt = await prisma.paymentAttempt.create({
      data: {
        orderId,
        merchantId: merchantAId,
        branchId: branchA1Id,
        providerId: telebirr.id,
        channel: PaymentChannel.USSD_PUSH,
        idempotencyKey: `dig-${runTag}-${orderId}`,
        amountRequestedSantim: 11850n,
        status: PaymentAttemptStatus.AWAITING_CUSTOMER_AUTHORIZATION,
      },
    });

    // Cash payment blocked while pending
    const blockedCash = await request(app)
      .post(`/api/v1/orders/${orderId}/pay/cash`)
      .set("Authorization", `Bearer ${cashierA1Token}`)
      .set("Idempotency-Key", `cash-${runTag}-blocked`)
      .send({ amountTenderedSantim: "11500" });
    expect(blockedCash.status).toBe(409);
    expect(blockedCash.body.error.code).toBe("DIGITAL_ATTEMPT_IN_PROGRESS");

    // Cancel blocked while uncertain
    await prisma.paymentAttempt.update({
      where: { id: digitalAttempt.id },
      data: { status: PaymentAttemptStatus.UNKNOWN_RECONCILIATION_REQUIRED },
    });
    const blockedCancel = await request(app)
      .post(`/api/v1/orders/${orderId}/cancel`)
      .set("Authorization", `Bearer ${cashierA1Token}`)
      .send({ reason: "Customer left" });
    expect(blockedCancel.status).toBe(409);
    expect(blockedCancel.body.error.code).toBe("DIGITAL_ATTEMPT_IN_PROGRESS");

    // Once failed explicitly, cash fallback succeeds
    await prisma.paymentAttempt.update({
      where: { id: digitalAttempt.id },
      data: { status: PaymentAttemptStatus.FAILED },
    });
    const fallbackCash = await request(app)
      .post(`/api/v1/orders/${orderId}/pay/cash`)
      .set("Authorization", `Bearer ${cashierA1Token}`)
      .set("Idempotency-Key", `cash-${runTag}-fallback`)
      .send({ amountTenderedSantim: "11500" });
    expect(fallbackCash.status).toBe(200);
    expect(fallbackCash.body.data.status).toBe("PAID");
  }, 150000);

  it("enforces cross-merchant isolation, cross-branch restriction, cancellation, and paginated listing", async () => {
    // Cashier A1 blocked from Branch A2 (unassigned)
    const crossBranch = await request(app)
      .post("/api/v1/orders")
      .set("Authorization", `Bearer ${cashierA1Token}`)
      .send({
        branchId: branchA2Id,
        items: [{ catalogItemId: cakeItemId, quantity: 1 }],
      });
    expect(crossBranch.status).toBe(403);

    // Owner A creates order on Branch A2, Cashier A1 cannot read it; Merchant B cannot read it
    const ownerOrderRes = await request(app)
      .post("/api/v1/orders")
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({
        branchId: branchA2Id,
        items: [{ catalogItemId: cakeItemId, quantity: 1 }],
      });
    expect(ownerOrderRes.status).toBe(201);
    const branch2OrderId = ownerOrderRes.body.data.id;

    const cashierReadA2 = await request(app)
      .get(`/api/v1/orders/${branch2OrderId}`)
      .set("Authorization", `Bearer ${cashierA1Token}`);
    expect(cashierReadA2.status).toBe(403);

    const crossTenantRead = await request(app)
      .get(`/api/v1/orders/${branch2OrderId}`)
      .set("Authorization", `Bearer ${cashierB1Token}`);
    expect(crossTenantRead.status).toBe(404);

    // Cancel unpaid order
    const cancelRes = await request(app)
      .post(`/api/v1/orders/${branch2OrderId}/cancel`)
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({ reason: "Wrong branch selected" });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.status).toBe("CANCELLED");

    // Paginated order listing for Owner A
    const listRes = await request(app)
      .get("/api/v1/orders?page=1&limit=2&status=PAID")
      .set("Authorization", `Bearer ${ownerAToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.pagination.limit).toBe(2);
    expect(listRes.body.data.items.length).toBeGreaterThanOrEqual(1);
    expect(
      listRes.body.data.items.every((o: { status: string; merchantId: string }) =>
        o.status === "PAID" && o.merchantId === merchantAId
      )
    ).toBe(true);
  }, 150000);

  it("handles concurrent order confirmation race cleanly and rolls back on payment/ledger failure", async () => {
    const created = await request(app)
      .post("/api/v1/orders")
      .set("Authorization", `Bearer ${cashierA1Token}`)
      .send({
        branchId: branchA1Id,
        items: [{ catalogItemId: cakeItemId, quantity: 1 }],
      });
    const orderId = created.body.data.id;

    // Simultaneous confirm attempts -> strictly 1 succeeds (200), 1 fails (409)
    const [r1, r2] = await Promise.all([
      request(app)
        .post(`/api/v1/orders/${orderId}/confirm`)
        .set("Authorization", `Bearer ${cashierA1Token}`)
        .send({ providerCode: "CASH" }),
      request(app)
        .post(`/api/v1/orders/${orderId}/confirm`)
        .set("Authorization", `Bearer ${cashierA1Token}`)
        .send({ providerCode: "CASH" }),
    ]);
    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([200, 409]);

    const snapshotCount = await prisma.commissionSnapshot.count({ where: { orderId } });
    expect(snapshotCount).toBe(1);

    // Transaction rollback safety: invalid CASH payment (e.g., disabled provider or amount mismatch) leaves 0 PaymentAttempts & status AWAITING_PAYMENT
    await expect(
      recordCashPayment(
        {
          userId: cashierA1Id,
          sessionId: "test-sess",
          role: RoleCode.CASHIER,
          merchantId: merchantAId,
          assignedBranchIds: [branchA1Id],
        },
        orderId,
        {
          idempotencyKey: `cash-${runTag}-rollback`,
          amountTenderedSantim: 99999n, // mismatch throws
        }
      )
    ).rejects.toThrow();

    const dbOrder = await prisma.order.findUniqueOrThrow({ where: { id: orderId } });
    expect(dbOrder.status).toBe("AWAITING_PAYMENT");
    expect(await prisma.paymentAttempt.count({ where: { orderId } })).toBe(0);
    expect(await prisma.ledgerJournal.count({ where: { orderId } })).toBe(0);
  }, 150000);
});
