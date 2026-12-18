import crypto from "node:crypto";
import { env } from "../../config/env.js";
import { getPrismaClient } from "../../config/prisma.js";
import { Prisma } from "../../generated/prisma/client.js";
import {
  OrderStatus,
  PaymentAttemptStatus,
  PaymentChannel,
  ProviderCode,
  TipStatus,
} from "../../generated/prisma/enums.js";
import type { AuthContext } from "../../middleware/auth.js";
import { assertBranchAccess } from "../../middleware/auth.js";
import { AppError } from "../../utils/appError.js";
import { writeAuditLog } from "../../utils/audit.js";
import { maskPhone, normalizeEthiopianPhone } from "../../utils/phone.js";
import { postConfirmedDigitalSaleJournal } from "../ledger/posting.primitives.js";
import { calculateFullOrderPricing } from "../pricing/pricing.service.js";
import {
  getAddisPayGatewayAdapter,
  isAddisPayConfigured,
  parseEtbToSantim,
  verifyAddisPayC2bSignature,
} from "../providers/addispay.adapter.js";
import type {
  PaymentGatewayAdapter,
  ProviderStatusResult,
} from "../providers/provider.interfaces.js";
import {
  ORDER_DETAIL_INCLUDE,
  type SerializedOrder,
  UNRESOLVED_DIGITAL_ATTEMPT_STATUSES,
  lockOrderRow,
  serializeOrder,
} from "./orders.service.js";

function requirePrisma() {
  const prisma = getPrismaClient();
  if (!prisma) {
    throw new AppError("Database is not configured", 503, "DATABASE_UNAVAILABLE");
  }
  return prisma;
}

function hashCustomerIdentifier(normalizedAccountOrPhone: string): string {
  const pepper = env.otpPepper ?? "efoy-customer-phone-hash";
  return crypto.createHmac("sha256", pepper).update(normalizedAccountOrPhone).digest("hex");
}

function maskBankAccount(raw: string): string {
  const clean = raw.replace(/\s+/g, "");
  if (clean.length <= 4) return "****";
  return `${"*".repeat(Math.min(8, clean.length - 4))}${clean.slice(-4)}`;
}

function resolveCustomerAccountInput(rawAccount?: string, rawPhone?: string): {
  customerPhone?: string;
  customerAccount?: string;
  masked?: string;
  hash?: string;
} {
  const raw = (rawAccount?.trim() || rawPhone?.trim() || "");
  if (!raw) return {};

  // Check if input looks like an Ethiopian mobile number (09..., 07..., +251..., 251...)
  const digits = raw.replace(/\D/g, "");
  const looksLikePhone =
    raw.startsWith("+") ||
    digits.startsWith("251") ||
    ((digits.startsWith("09") || digits.startsWith("07")) && digits.length === 10) ||
    ((digits.startsWith("9") || digits.startsWith("7")) && digits.length === 9);

  if (looksLikePhone) {
    const normalizedPhone = normalizeEthiopianPhone(raw);
    return {
      customerPhone: normalizedPhone,
      customerAccount: normalizedPhone,
      masked: maskPhone(normalizedPhone),
      hash: hashCustomerIdentifier(normalizedPhone),
    };
  }

  // Otherwise treat as bank account identifier (6-24 alphanumeric/digits)
  const cleanAccount = raw.replace(/[\s-]+/g, "");
  if (!/^[A-Za-z0-9]{6,24}$/.test(cleanAccount)) {
    throw new AppError(
      "Enter a valid Ethiopian phone number (09/07) or bank account number (6-24 digits)",
      400,
      "VALIDATION_ERROR"
    );
  }
  return {
    customerAccount: cleanAccount,
    masked: maskBankAccount(cleanAccount),
    hash: hashCustomerIdentifier(cleanAccount),
  };
}

function sanitizeCallbackPayload(raw: Record<string, unknown>): Prisma.InputJsonValue {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw)) {
    const lower = k.toLowerCase();
    if (lower.includes("pin") || lower.includes("password") || lower === "signature") {
      out[k] = "[REDACTED]";
    } else if (lower.includes("phone") || lower === "account_number") {
      out[k] = typeof v === "string" ? maskPhone(v) : "[REDACTED]";
    } else {
      out[k] = v;
    }
  }
  return out as Prisma.InputJsonValue;
}

export interface InitiateDigitalPaymentResult {
  paymentAttemptId: string;
  orderId: string;
  referenceCode: string;
  providerCode: ProviderCode;
  channel: PaymentChannel;
  status: PaymentAttemptStatus;
  orderStatus: OrderStatus;
  providerIntentRef: string;
  checkoutUrl: string;
  qrPayload: string;
  totalPayableSantim: string;
  expiresAt: Date | null;
  idempotentReplay: boolean;
}

export async function initiateHostedDigitalPayment(
  auth: AuthContext,
  orderId: string,
  input: {
    idempotencyKey: string;
    providerCode: ProviderCode;
    channel: "QR" | "USSD_PUSH";
    customerPhone?: string;
    customerAccount?: string;
    tipAmountSantim?: bigint;
  },
  ipAddress: string | null = null,
  gatewayOverride?: PaymentGatewayAdapter
): Promise<InitiateDigitalPaymentResult> {
  if (!auth.merchantId) {
    throw new AppError("Merchant scope is required", 403, "FORBIDDEN");
  }

  const idempotencyKey = input.idempotencyKey.trim();
  if (idempotencyKey.length < 8 || idempotencyKey.length > 64) {
    throw new AppError(
      "Idempotency-Key header (8-64 chars) is required for digital payment initiation",
      400,
      "INVALID_IDEMPOTENCY_KEY"
    );
  }

  const gateway = gatewayOverride ?? getAddisPayGatewayAdapter();

  const resolvedAccount = resolveCustomerAccountInput(
    input.customerAccount,
    input.customerPhone
  );
  if (input.channel === "USSD_PUSH" && !resolvedAccount.customerAccount) {
    throw new AppError(
      "Customer phone number or bank account number is required for direct payment push",
      400,
      "VALIDATION_ERROR"
    );
  }
  const customerPhoneMasked = resolvedAccount.masked ?? null;
  const customerPhoneHash = resolvedAccount.hash ?? null;

  const prisma = requirePrisma();
  const channelEnum = input.channel === "QR" ? PaymentChannel.QR : PaymentChannel.USSD_PUSH;

  // Fail closed when AddisPay is not configured yet (preserves Phase 2/3B security boundary)
  if (!gatewayOverride && !isAddisPayConfigured()) {
    // Still validate order/provider access first so invalid calls return proper 400/403/404/409
    const preOrder = await prisma.order.findUnique({
      where: { id: orderId },
      select: { id: true, merchantId: true, branchId: true, status: true },
    });
    if (!preOrder || preOrder.merchantId !== auth.merchantId) {
      throw new AppError("Order not found", 404, "NOT_FOUND");
    }
    await assertBranchAccess(auth, preOrder.branchId);
    if (preOrder.status !== OrderStatus.AWAITING_PAYMENT) {
      throw new AppError(
        `Order must be AWAITING_PAYMENT before initiating digital payment (current: ${preOrder.status})`,
        409,
        "INVALID_ORDER_STATUS"
      );
    }
    const provider = await prisma.paymentProvider.findUnique({
      where: { code: input.providerCode },
    });
    if (!provider || !provider.isActive) {
      throw new AppError("Selected payment provider is not available", 400, "PROVIDER_UNAVAILABLE");
    }
    if (input.channel === "QR" && !provider.supportsQr) {
      throw new AppError("QR payment is not supported by this provider", 400, "UNSUPPORTED_CHANNEL");
    }
    if (input.channel === "USSD_PUSH" && !provider.supportsUssdPush) {
      throw new AppError(
        "Payment prompt is not supported by this provider",
        400,
        "UNSUPPORTED_CHANNEL"
      );
    }
    await gateway.initiateQr({
      orderId,
      orderReferenceCode: orderId,
      amountSantim: 0n,
      idempotencyKey,
      expiresInSeconds: provider.defaultExpirySeconds,
    });
  }

  // Step 1: Create PENDING attempt under order row lock before outbound HTTP call
  const prep = await prisma.$transaction(
    async (tx) => {
      await lockOrderRow(tx, orderId);

      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: {
          items: true,
          merchant: { select: { displayName: true, primaryEmail: true } },
        },
      });
      if (!order || order.merchantId !== auth.merchantId) {
        throw new AppError("Order not found", 404, "NOT_FOUND");
      }
      await assertBranchAccess(auth, order.branchId);

      const provider = await tx.paymentProvider.findUnique({
        where: { code: input.providerCode },
      });
      if (!provider || !provider.isActive || provider.code === ProviderCode.CASH) {
        throw new AppError(
          "Selected payment provider is not available",
          400,
          "PROVIDER_UNAVAILABLE"
        );
      }
      if (channelEnum === PaymentChannel.QR && !provider.supportsQr) {
        throw new AppError("QR payment is not supported by this provider", 400, "UNSUPPORTED_CHANNEL");
      }
      if (channelEnum === PaymentChannel.USSD_PUSH && !provider.supportsUssdPush) {
        throw new AppError(
          "Payment prompt is not supported by this provider",
          400,
          "UNSUPPORTED_CHANNEL"
        );
      }

      const existingByIdemKey = await tx.paymentAttempt.findUnique({
        where: { idempotencyKey },
        include: { provider: { select: { code: true } } },
      });
      if (existingByIdemKey) {
        if (
          existingByIdemKey.merchantId !== order.merchantId ||
          existingByIdemKey.orderId !== order.id ||
          existingByIdemKey.channel !== channelEnum ||
          existingByIdemKey.provider.code !== input.providerCode
        ) {
          throw new AppError(
            "Idempotency key already used for another payment request",
            409,
            "IDEMPOTENCY_KEY_REUSED"
          );
        }
        return {
          replay: existingByIdemKey,
          order,
          provider,
          attempt: null,
        };
      }

      if (order.status === OrderStatus.PAID) {
        throw new AppError("Order is already paid", 409, "ALREADY_PAID");
      }
      if (order.status !== OrderStatus.AWAITING_PAYMENT) {
        throw new AppError(
          `Order must be AWAITING_PAYMENT before initiating digital payment (current: ${order.status})`,
          409,
          "INVALID_ORDER_STATUS"
        );
      }

      const activeAttempt = await tx.paymentAttempt.findFirst({
        where: {
          orderId: order.id,
          channel: { not: PaymentChannel.CASH },
          status: { in: UNRESOLVED_DIGITAL_ATTEMPT_STATUSES },
        },
        orderBy: { createdAt: "desc" },
      });
      if (activeAttempt) {
        if (
          activeAttempt.channel === PaymentChannel.QR &&
          channelEnum === PaymentChannel.USSD_PUSH
        ) {
          await tx.paymentAttempt.update({
            where: { id: activeAttempt.id },
            data: {
              status: PaymentAttemptStatus.CANCELLED,
              failureCode: "SUPERSEDED_BY_PROMPT",
              failureReason: "Customer switched from QR to direct payment prompt",
            },
          });
        } else if (
          activeAttempt.channel === PaymentChannel.QR &&
          channelEnum === PaymentChannel.QR &&
          input.tipAmountSantim === undefined &&
          activeAttempt.qrPayload &&
          activeAttempt.providerIntentRef &&
          (!activeAttempt.expiresAt || activeAttempt.expiresAt > new Date())
        ) {
          return {
            replay: activeAttempt,
            order,
            provider,
            attempt: null,
          };
        } else {
          throw new AppError(
            `Digital payment attempt ${activeAttempt.id} is still ${activeAttempt.status}. Sync status or cancel before retrying.`,
            409,
            "DIGITAL_ATTEMPT_IN_PROGRESS"
          );
        }
      }

      let effectiveOrder = order;
      if (channelEnum === PaymentChannel.USSD_PUSH || input.tipAmountSantim !== undefined) {
        const nextTipSantim = input.tipAmountSantim ?? order.tipAmountSantim;
        const pricing = await calculateFullOrderPricing(
          {
            merchantId: order.merchantId,
            branchId: order.branchId,
            providerCode: input.providerCode,
            subtotalSantim: order.subtotalSantim,
            discountSantim: order.discountSantim,
            tipAmountSantim: nextTipSantim,
          },
          tx
        );

        await tx.commissionSnapshot.upsert({
          where: { orderId: order.id },
          create: {
            orderId: order.id,
            merchantId: order.merchantId,
            branchId: order.branchId,
            commissionRuleId: pricing.commissionRuleId,
            appliedScope: pricing.appliedScope,
            feeType: pricing.feeType,
            baseAmountSantim: pricing.baseAmountSantim,
            platformFeeSantim: pricing.platformFeeSantim,
            providerFeeSantim: pricing.providerFeeSantim,
            totalFeeSantim: pricing.feeAmountSantim,
            chargedTo: "CUSTOMER",
            ruleSummaryJson: pricing.ruleSummaryJson,
          },
          update: {
            commissionRuleId: pricing.commissionRuleId,
            appliedScope: pricing.appliedScope,
            feeType: pricing.feeType,
            baseAmountSantim: pricing.baseAmountSantim,
            platformFeeSantim: pricing.platformFeeSantim,
            providerFeeSantim: pricing.providerFeeSantim,
            totalFeeSantim: pricing.feeAmountSantim,
            chargedTo: "CUSTOMER",
            ruleSummaryJson: pricing.ruleSummaryJson,
          },
        });

        effectiveOrder = await tx.order.update({
          where: { id: order.id },
          data: {
            feeAmountSantim: pricing.feeAmountSantim,
            tipAmountSantim: pricing.tipAmountSantim,
            totalPayableSantim: pricing.totalPayableSantim,
          },
          include: {
            items: true,
            merchant: { select: { displayName: true, primaryEmail: true } },
          },
        });
      }

      const expirySec = Math.max(provider.defaultExpirySeconds, env.addisPaySessionExpiredSeconds);
      const expiresAt = new Date(Date.now() + expirySec * 1000);

      const attempt = await tx.paymentAttempt.create({
        data: {
          orderId: effectiveOrder.id,
          merchantId: effectiveOrder.merchantId,
          branchId: effectiveOrder.branchId,
          providerId: provider.id,
          channel: channelEnum,
          idempotencyKey,
          customerPhoneMasked,
          customerPhoneHash,
          amountRequestedSantim: effectiveOrder.totalPayableSantim,
          status: PaymentAttemptStatus.PENDING,
          expiresAt,
        },
      });

      return {
        replay: null,
        order: effectiveOrder,
        provider,
        attempt,
      };
    },
    { isolationLevel: "ReadCommitted" }
  );

  if (prep.replay) {
    const r = prep.replay;
    if (!r.qrPayload || !r.providerIntentRef) {
      throw new AppError(
        `Existing payment attempt ${r.id} has no checkout URL yet (status: ${r.status})`,
        409,
        "DIGITAL_ATTEMPT_IN_PROGRESS"
      );
    }
    return {
      paymentAttemptId: r.id,
      orderId: prep.order.id,
      referenceCode: prep.order.referenceCode,
      providerCode: prep.provider.code,
      channel: r.channel,
      status: r.status,
      orderStatus: prep.order.status,
      providerIntentRef: r.providerIntentRef,
      checkoutUrl: r.qrPayload,
      qrPayload: r.qrPayload,
      totalPayableSantim: prep.order.totalPayableSantim.toString(),
      expiresAt: r.expiresAt,
      idempotentReplay: true,
    };
  }

  const attempt = prep.attempt!;
  const itemsDesc =
    prep.order.items
      .slice(0, 3)
      .map((i) => `${i.quantity}x ${i.itemName}`)
      .join(", ") || `Efoy Pay ${prep.order.referenceCode}`;
  const expirySeconds = Math.max(
    prep.provider.defaultExpirySeconds,
    env.addisPaySessionExpiredSeconds
  );

  // Step 2: Create AddisPay session (and push to customer phone/bank account if USSD_PUSH)
  try {
    let immediateResult: ProviderStatusResult | undefined;
    let created: {
      providerIntentRef: string;
      checkoutUrl?: string;
      qrPayload?: string;
    };

    if (channelEnum === PaymentChannel.QR) {
      created = await gateway.initiateQr({
        orderId: prep.order.id,
        orderReferenceCode: prep.order.referenceCode,
        amountSantim: prep.order.totalPayableSantim,
        idempotencyKey: attempt.id,
        expiresInSeconds: expirySeconds,
        customerPhone: resolvedAccount.customerPhone ?? null,
        customerName: prep.order.merchant.displayName,
        customerEmail: prep.order.merchant.primaryEmail ?? null,
        description: itemsDesc,
      });
    } else {
      const pushRes = await gateway.initiateUssdPush({
        orderId: prep.order.id,
        orderReferenceCode: prep.order.referenceCode,
        providerCode: prep.provider.code,
        customerPhone: resolvedAccount.customerPhone ?? null,
        customerAccount: resolvedAccount.customerAccount ?? null,
        customerName: prep.order.merchant.displayName,
        customerEmail: prep.order.merchant.primaryEmail ?? null,
        amountSantim: prep.order.totalPayableSantim,
        idempotencyKey: attempt.id,
        expiresInSeconds: expirySeconds,
        description: itemsDesc,
      });
      created = pushRes;
      immediateResult = pushRes.immediateResult;
    }

    const checkoutUrl = created.checkoutUrl ?? created.qrPayload ?? "";
    const updatedAttempt = await prisma.$transaction(async (tx) => {
      const updated = await tx.paymentAttempt.update({
        where: { id: attempt.id },
        data: {
          status: PaymentAttemptStatus.AWAITING_CUSTOMER_AUTHORIZATION,
          providerIntentRef: created.providerIntentRef,
          qrPayload: checkoutUrl,
        },
      });

      await writeAuditLog(tx, {
        merchantId: prep.order.merchantId,
        actorUserId: auth.userId,
        actorRole: auth.role,
        action: "DIGITAL_PAYMENT_INITIATED",
        entityType: "PaymentAttempt",
        entityId: attempt.id,
        metadata: {
          orderId: prep.order.id,
          referenceCode: prep.order.referenceCode,
          providerCode: prep.provider.code,
          channel: channelEnum,
          providerIntentRef: created.providerIntentRef,
          amountSantim: prep.order.totalPayableSantim.toString(),
        },
        ipAddress,
      });

      return updated;
    });

    // If AddisPay `initiate-payment` already completed synchronously with `success`, finalize immediately!
    let finalAttemptStatus = updatedAttempt.status;
    let finalOrderStatus: OrderStatus = prep.order.status;
    if (immediateResult && immediateResult.status !== "PENDING") {
      const finalized = await finalizeDigitalPaymentAttempt(
        { attemptId: updatedAttempt.id },
        immediateResult,
        "CHECK_STATUS",
        auth.userId,
        ipAddress
      );
      if (finalized) {
        finalOrderStatus = finalized.status;
        const matched = finalized.paymentAttempts?.find((a) => a.id === updatedAttempt.id);
        if (matched) {
          finalAttemptStatus = matched.status;
        }
      }
    }

    return {
      paymentAttemptId: updatedAttempt.id,
      orderId: prep.order.id,
      referenceCode: prep.order.referenceCode,
      providerCode: prep.provider.code,
      channel: updatedAttempt.channel,
      status: finalAttemptStatus,
      orderStatus: finalOrderStatus,
      providerIntentRef: created.providerIntentRef,
      checkoutUrl,
      qrPayload: checkoutUrl,
      totalPayableSantim: prep.order.totalPayableSantim.toString(),
      expiresAt: updatedAttempt.expiresAt,
      idempotentReplay: false,
    };
  } catch (err) {
    const code = err instanceof AppError ? err.code : "GATEWAY_ERROR";
    const reason = err instanceof Error ? err.message.slice(0, 250) : "AddisPay initiation failed";
    await prisma.$transaction(async (tx) => {
      await tx.paymentAttempt.update({
        where: { id: attempt.id },
        data: {
          status: PaymentAttemptStatus.FAILED,
          failureCode: code.slice(0, 64),
          failureReason: reason,
        },
      });
      await writeAuditLog(tx, {
        merchantId: prep.order.merchantId,
        actorUserId: auth.userId,
        actorRole: auth.role,
        action: "DIGITAL_PAYMENT_INITIATION_FAILED",
        entityType: "PaymentAttempt",
        entityId: attempt.id,
        metadata: {
          orderId: prep.order.id,
          providerCode: prep.provider.code,
          failureCode: code,
          failureReason: reason,
        },
        ipAddress,
      });
    });
    throw err;
  }
}

export async function finalizeDigitalPaymentAttempt(
  attemptLookup: { attemptId?: string; providerIntentRef?: string },
  result: ProviderStatusResult,
  source: "WEBHOOK" | "CHECK_STATUS",
  actorUserId: string | null = null,
  ipAddress: string | null = null
): Promise<SerializedOrder | null> {
  const prisma = requirePrisma();

  const foundAttempt = attemptLookup.attemptId
    ? await prisma.paymentAttempt.findUnique({
        where: { id: attemptLookup.attemptId },
        select: { id: true, orderId: true },
      })
    : attemptLookup.providerIntentRef
      ? await prisma.paymentAttempt.findFirst({
          where: { providerIntentRef: attemptLookup.providerIntentRef },
          select: { id: true, orderId: true },
        })
      : null;

  if (!foundAttempt) {
    return null;
  }

  return prisma.$transaction(
    async (tx) => {
      await lockOrderRow(tx, foundAttempt.orderId);

      const order = await tx.order.findUnique({
        where: { id: foundAttempt.orderId },
        include: {
          ...ORDER_DETAIL_INCLUDE,
          commissionSnapshot: true,
        },
      });
      if (!order) {
        return null;
      }

      const attempt = await tx.paymentAttempt.findUnique({
        where: { id: foundAttempt.id },
        include: { provider: true },
      });
      if (!attempt) {
        return serializeOrder(order);
      }

      if (attempt.status === PaymentAttemptStatus.SUCCESSFUL || order.status === OrderStatus.PAID) {
        return serializeOrder(order);
      }

      if (result.status === "PENDING") {
        return serializeOrder(order);
      }

      if (
        result.status === "FAILED" ||
        result.status === "CANCELLED" ||
        result.status === "EXPIRED"
      ) {
        const nextStatus =
          result.status === "EXPIRED"
            ? PaymentAttemptStatus.EXPIRED
            : result.status === "CANCELLED"
              ? PaymentAttemptStatus.CANCELLED
              : PaymentAttemptStatus.FAILED;

        await tx.paymentAttempt.update({
          where: { id: attempt.id },
          data: {
            status: nextStatus,
            failureCode: result.rawStatus?.slice(0, 64) ?? result.status,
            failureReason: result.rawMessage?.slice(0, 255) ?? `Provider reported ${result.status}`,
          },
        });

        await writeAuditLog(tx, {
          merchantId: order.merchantId,
          actorUserId: actorUserId ?? order.cashierUserId,
          actorRole: actorUserId ? undefined : undefined,
          action: `DIGITAL_PAYMENT_${result.status}`,
          entityType: "PaymentAttempt",
          entityId: attempt.id,
          metadata: {
            orderId: order.id,
            source,
            providerIntentRef: attempt.providerIntentRef,
            rawStatus: result.rawStatus,
          },
          ipAddress,
        });

        const refreshed = await tx.order.findUniqueOrThrow({
          where: { id: order.id },
          include: ORDER_DETAIL_INCLUDE,
        });
        return serializeOrder(refreshed);
      }

      if (result.status === "UNKNOWN") {
        await tx.paymentAttempt.update({
          where: { id: attempt.id },
          data: {
            status: PaymentAttemptStatus.UNKNOWN_RECONCILIATION_REQUIRED,
            failureCode: "UNKNOWN_PROVIDER_STATUS",
            failureReason: result.rawMessage?.slice(0, 255) ?? "Unrecognized status from provider",
          },
        });
        const refreshed = await tx.order.findUniqueOrThrow({
          where: { id: order.id },
          include: ORDER_DETAIL_INCLUDE,
        });
        return serializeOrder(refreshed);
      }

      // SUCCESSFUL — verify settled amount is not less than requested amount
      const verifiedPaidSantim = result.totalAmountSantim ?? result.amountSantim ?? null;
      if (verifiedPaidSantim !== null && verifiedPaidSantim < attempt.amountRequestedSantim) {
        await tx.paymentAttempt.update({
          where: { id: attempt.id },
          data: {
            status: PaymentAttemptStatus.UNKNOWN_RECONCILIATION_REQUIRED,
            failureCode: "AMOUNT_MISMATCH",
            failureReason: `Provider settled ${verifiedPaidSantim} santim < expected ${attempt.amountRequestedSantim} santim`,
          },
        });
        await writeAuditLog(tx, {
          merchantId: order.merchantId,
          actorUserId: actorUserId ?? order.cashierUserId,
          action: "DIGITAL_PAYMENT_AMOUNT_MISMATCH",
          entityType: "PaymentAttempt",
          entityId: attempt.id,
          metadata: {
            orderId: order.id,
            expectedSantim: attempt.amountRequestedSantim.toString(),
            settledSantim: verifiedPaidSantim.toString(),
          },
          ipAddress,
        });
        const refreshed = await tx.order.findUniqueOrThrow({
          where: { id: order.id },
          include: ORDER_DETAIL_INCLUDE,
        });
        return serializeOrder(refreshed);
      }

      const now = new Date();
      const txRef =
        result.providerTxRef ?? result.thirdPartyRef ?? attempt.providerIntentRef ?? attempt.id;

      await tx.paymentAttempt.update({
        where: { id: attempt.id },
        data: {
          status: PaymentAttemptStatus.SUCCESSFUL,
          providerTxRef: txRef,
          confirmedAt: now,
          failureCode: null,
          failureReason: null,
        },
      });

      const merchantProceedsSantim = order.baseAmountSantim + order.taxSantim;
      const platformFeeSantim = order.commissionSnapshot?.platformFeeSantim ?? order.feeAmountSantim;
      const providerFeeSantim = order.commissionSnapshot?.providerFeeSantim ?? 0n;

      await postConfirmedDigitalSaleJournal(
        {
          idempotencyKey: `digital-sale:${attempt.id}`,
          merchantId: order.merchantId,
          cashierUserId: order.cashierUserId,
          providerCode: attempt.provider.code,
          baseAmountSantim: merchantProceedsSantim,
          tipAmountSantim: order.tipAmountSantim,
          platformFeeSantim,
          providerFeeSantim,
          orderId: order.id,
          paymentAttemptId: attempt.id,
          createdByUserId: actorUserId ?? order.cashierUserId,
          description: `AddisPay payment confirmed (${order.referenceCode} / ${attempt.provider.code})`,
        },
        tx
      );

      if (order.tipAmountSantim > 0n) {
        await tx.tip.upsert({
          where: { orderId: order.id },
          create: {
            orderId: order.id,
            merchantId: order.merchantId,
            branchId: order.branchId,
            cashierUserId: order.cashierUserId,
            amountSantim: order.tipAmountSantim,
            status: TipStatus.CONFIRMED,
            confirmedAt: now,
          },
          update: {
            amountSantim: order.tipAmountSantim,
            status: TipStatus.CONFIRMED,
            confirmedAt: now,
          },
        });
      }

      await tx.order.update({
        where: { id: order.id },
        data: {
          status: OrderStatus.PAID,
          settledProviderCode: attempt.provider.code,
          paidAt: now,
        },
      });

      await writeAuditLog(tx, {
        merchantId: order.merchantId,
        actorUserId: actorUserId ?? order.cashierUserId,
        action: "DIGITAL_PAYMENT_CONFIRMED",
        entityType: "Order",
        entityId: order.id,
        metadata: {
          paymentAttemptId: attempt.id,
          providerCode: attempt.provider.code,
          providerIntentRef: attempt.providerIntentRef,
          providerTxRef: txRef,
          source,
          totalPayableSantim: order.totalPayableSantim.toString(),
          tipAmountSantim: order.tipAmountSantim.toString(),
        },
        ipAddress,
      });

      const paidOrder = await tx.order.findUniqueOrThrow({
        where: { id: order.id },
        include: ORDER_DETAIL_INCLUDE,
      });
      return serializeOrder(paidOrder);
    },
    { isolationLevel: "ReadCommitted" }
  );
}

export async function syncDigitalOrderStatus(
  auth: AuthContext,
  orderId: string,
  ipAddress: string | null = null,
  gatewayOverride?: PaymentGatewayAdapter
): Promise<SerializedOrder> {
  if (!auth.merchantId) {
    throw new AppError("Merchant scope is required", 403, "FORBIDDEN");
  }
  const prisma = requirePrisma();
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: ORDER_DETAIL_INCLUDE,
  });
  if (!order || order.merchantId !== auth.merchantId) {
    throw new AppError("Order not found", 404, "NOT_FOUND");
  }
  await assertBranchAccess(auth, order.branchId);

  if (order.status === OrderStatus.PAID) {
    return serializeOrder(order);
  }

  const latestDigitalAttempt = order.paymentAttempts.find(
    (a) =>
      a.channel !== PaymentChannel.CASH &&
      Boolean(a.providerIntentRef) &&
      UNRESOLVED_DIGITAL_ATTEMPT_STATUSES.includes(a.status)
  );

  if (!latestDigitalAttempt || !latestDigitalAttempt.providerIntentRef) {
    return serializeOrder(order);
  }

  const gateway = gatewayOverride ?? getAddisPayGatewayAdapter();
  const statusResult = await gateway.queryPaymentStatus(latestDigitalAttempt.providerIntentRef);

  const finalized = await finalizeDigitalPaymentAttempt(
    { attemptId: latestDigitalAttempt.id },
    statusResult,
    "CHECK_STATUS",
    auth.userId,
    ipAddress
  );

  return finalized ?? serializeOrder(order);
}

export async function processAddisPayCallback(
  rawBody: Record<string, unknown>,
  callbackKind: "success" | "error" | "webhook",
  ipAddress: string | null = null,
  gatewayOverride?: PaymentGatewayAdapter
): Promise<{
  accepted: boolean;
  signatureValid: boolean;
  orderId: string | null;
  status: string | null;
}> {
  const prisma = requirePrisma();

  const payload =
    rawBody.data && typeof rawBody.data === "object" && !Array.isArray(rawBody.data)
      ? { ...rawBody, ...(rawBody.data as Record<string, unknown>) }
      : rawBody;

  const sessionUuid =
    typeof payload.session_uuid === "string" && payload.session_uuid.trim()
      ? payload.session_uuid.trim()
      : typeof payload.uuid === "string" && payload.uuid.trim()
        ? payload.uuid.trim()
        : undefined;

  const attemptId =
    typeof payload.order_id === "string" && payload.order_id.trim()
      ? payload.order_id.trim()
      : typeof payload.tx_ref === "string" && payload.tx_ref.trim()
        ? payload.tx_ref.trim()
        : typeof payload.nonce === "string" && payload.nonce.trim()
          ? payload.nonce.trim()
          : undefined;

  const receivedSignature =
    typeof payload.signature === "string" ? payload.signature.trim() : undefined;

  const securitySignature =
    process.env.ADDISPAY_SECURITY_SIGNATURE?.trim() || env.addisPaySecuritySignature;
  const hasConfiguredSignature = Boolean(securitySignature);
  const signatureValid = hasConfiguredSignature
    ? verifyAddisPayC2bSignature(receivedSignature, sessionUuid, securitySignature)
    : false;

  const matchedAttempt = attemptId
    ? await prisma.paymentAttempt.findUnique({
        where: { id: attemptId },
        select: { id: true, orderId: true, providerIntentRef: true },
      })
    : sessionUuid
      ? await prisma.paymentAttempt.findFirst({
          where: { providerIntentRef: sessionUuid },
          select: { id: true, orderId: true, providerIntentRef: true },
        })
      : null;

  const addisTxId =
    typeof payload.addispay_transaction_id === "string" && payload.addispay_transaction_id.trim()
      ? payload.addispay_transaction_id.trim()
      : undefined;
  const rawStatus = String(
    payload.payment_status ?? payload.status ?? (callbackKind === "error" ? "failed" : "unknown")
  );
  const eventKey = `${addisTxId ?? sessionUuid ?? attemptId ?? crypto.randomUUID()}:${callbackKind}:${rawStatus}`;

  await prisma.webhookEvent.upsert({
    where: { providerEventId: eventKey.slice(0, 128) },
    create: {
      provider: "ADDISPAY",
      providerEventId: eventKey.slice(0, 128),
      paymentAttemptId: matchedAttempt?.id ?? null,
      signatureValid,
      payloadSanitized: sanitizeCallbackPayload(payload),
    },
    update: {
      signatureValid,
      paymentAttemptId: matchedAttempt?.id ?? null,
    },
  });

  if (hasConfiguredSignature && !signatureValid) {
    throw new AppError("Invalid AddisPay callback signature", 401, "INVALID_WEBHOOK_SIGNATURE");
  }

  if (!matchedAttempt) {
    return {
      accepted: true,
      signatureValid,
      orderId: null,
      status: null,
    };
  }

  // If ADDISPAY_SECURITY_SIGNATURE is configured and valid, we can trust the signed payload directly;
  // otherwise we verify authoritatively with AddisPay via GET /transaction/check-status before crediting!
  let authoritativeResult: ProviderStatusResult;
  if (signatureValid) {
    const statusNorm =
      callbackKind === "error"
        ? "FAILED"
        : rawStatus.toLowerCase() === "success" || payload.status_code === 200
          ? "SUCCESSFUL"
          : "FAILED";
    authoritativeResult = {
      status: statusNorm,
      providerTxRef: addisTxId ?? null,
      thirdPartyRef:
        typeof payload.third_party_transaction_ref === "string"
          ? payload.third_party_transaction_ref
          : null,
      amountSantim: parseEtbToSantim(payload.amount),
      totalAmountSantim: parseEtbToSantim(payload.total_amount ?? payload.amount),
      providerFeeSantim: parseEtbToSantim(payload.transaction_fee),
      rawStatus,
      rawMessage:
        typeof payload.payment_reason === "string"
          ? payload.payment_reason
          : typeof payload.third_party_message === "string"
            ? payload.third_party_message
            : null,
    };
  } else {
    const intentRef = sessionUuid ?? matchedAttempt.providerIntentRef;
    if (!intentRef) {
      throw new AppError(
        "Callback signature unverified and no session_uuid available for check-status verification",
        401,
        "UNVERIFIED_WEBHOOK"
      );
    }
    const gateway = gatewayOverride ?? getAddisPayGatewayAdapter();
    authoritativeResult = await gateway.queryPaymentStatus(intentRef);
  }

  const order = await finalizeDigitalPaymentAttempt(
    { attemptId: matchedAttempt.id },
    authoritativeResult,
    "WEBHOOK",
    null,
    ipAddress
  );

  await prisma.webhookEvent.updateMany({
    where: { providerEventId: eventKey.slice(0, 128), processedAt: null },
    data: { processedAt: new Date() },
  });

  return {
    accepted: true,
    signatureValid,
    orderId: order?.id ?? matchedAttempt.orderId,
    status: order?.status ?? null,
  };
}
