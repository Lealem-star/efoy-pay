import crypto from "node:crypto";
import { getPrismaClient } from "../../config/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import {
  CommissionTierScope,
  OrderStatus,
  PaymentAttemptStatus,
  PaymentChannel,
  ProviderCode,
  RecordStatus,
  RoleCode,
} from "../../generated/prisma/enums.js";
import type { AuthContext } from "../../middleware/auth.js";
import { assertBranchAccess } from "../../middleware/auth.js";
import { AppError } from "../../utils/appError.js";
import { writeAuditLog } from "../../utils/audit.js";
import { postCashSaleJournal } from "../ledger/posting.primitives.js";
import {
  calculateFullOrderPricing,
  roundHalfUpBps,
} from "../pricing/pricing.service.js";

export const UNRESOLVED_DIGITAL_ATTEMPT_STATUSES: PaymentAttemptStatus[] = [
  PaymentAttemptStatus.PENDING,
  PaymentAttemptStatus.AWAITING_CUSTOMER_AUTHORIZATION,
  PaymentAttemptStatus.PROCESSING,
  PaymentAttemptStatus.UNKNOWN_RECONCILIATION_REQUIRED,
];

const SENSITIVE_METADATA_BLOCKLIST = new Set([
  "pin",
  "password",
  "passcode",
  "otp",
  "token",
  "secret",
  "ssn",
  "nationalid",
  "diagnosis",
  "prescription",
  "medicalnotes",
  "patientname",
  "cardnumber",
  "cvv",
]);

function requirePrisma() {
  const prisma = getPrismaClient();
  if (!prisma) {
    throw new AppError("Database is not configured", 503, "DATABASE_UNAVAILABLE");
  }
  return prisma;
}

export interface DraftItemInput {
  catalogItemId?: string;
  oneTimeItem?: {
    itemName: string;
    unitPriceSantim: bigint;
  };
  quantity: number;
}

export interface SerializedOrderItem {
  id: string;
  catalogItemId: string | null;
  itemName: string;
  unitPriceSantim: string;
  quantity: number;
  lineTotalSantim: string;
}

export interface SerializedOrder {
  id: string;
  merchantId: string;
  branchId: string;
  cashierUserId: string;
  customerReferenceId: string | null;
  orderNumber: number;
  referenceCode: string;
  subtotalSantim: string;
  discountSantim: string;
  taxSantim: string;
  baseAmountSantim: string;
  feeAmountSantim: string;
  tipAmountSantim: string;
  totalPayableSantim: string;
  status: OrderStatus;
  settledProviderCode: ProviderCode | null;
  isOneTimeSale: boolean;
  industryMetadata: unknown;
  confirmedAt: Date | null;
  expiresAt: Date | null;
  paidAt: Date | null;
  cancelledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  items: SerializedOrderItem[];
  commissionSnapshot?: {
    id: string;
    commissionRuleId: string | null;
    appliedScope: CommissionTierScope;
    feeType: string;
    baseAmountSantim: string;
    platformFeeSantim: string;
    providerFeeSantim: string;
    totalFeeSantim: string;
    chargedTo: string;
    ruleSummaryJson: unknown;
    createdAt: Date;
  } | null;
  paymentAttempts?: Array<{
    id: string;
    channel: PaymentChannel;
    status: PaymentAttemptStatus;
    amountRequestedSantim: string;
    providerIntentRef: string | null;
    providerTxRef: string | null;
    qrPayload: string | null;
    checkoutUrl: string | null;
    confirmedAt: Date | null;
    expiresAt: Date | null;
    createdAt: Date;
  }>;
  branch?: { id: string; name: string; code: string };
  cashier?: { id: string; fullName: string };
  customerReference?: {
    id: string;
    refType: string;
    externalRef: string;
    label: string | null;
  } | null;
}

function generateReferenceCode(): string {
  return `EFY-${crypto.randomBytes(5).toString("hex").toUpperCase()}`;
}

export async function lockOrderRow(tx: Prisma.TransactionClient, orderId: string): Promise<void> {
  const rows = await tx.$queryRaw<Array<{ id: string }>>`
    SELECT id FROM \`Order\` WHERE id = ${orderId} FOR UPDATE
  `;
  if (!rows || rows.length === 0) {
    throw new AppError("Order not found", 404, "NOT_FOUND");
  }
}

async function lockMerchantRow(tx: Prisma.TransactionClient, merchantId: string): Promise<void> {
  const rows = await tx.$queryRaw<Array<{ id: string }>>`
    SELECT id FROM Merchant WHERE id = ${merchantId} FOR UPDATE
  `;
  if (!rows || rows.length === 0) {
    throw new AppError("Merchant not found", 404, "NOT_FOUND");
  }
}

function validateIndustryMetadata(
  raw: Record<string, string | number | boolean> | null | undefined,
  allowedKeysJson: unknown
): Prisma.InputJsonValue | undefined {
  if (raw === undefined || raw === null) {
    return undefined;
  }

  const keys = Object.keys(raw);
  if (keys.length === 0) {
    return {};
  }

  const allowedKeys = Array.isArray(allowedKeysJson)
    ? new Set(allowedKeysJson.filter((k): k is string => typeof k === "string"))
    : new Set<string>();

  for (const key of keys) {
    const normalized = key.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (SENSITIVE_METADATA_BLOCKLIST.has(normalized)) {
      throw new AppError(
        `Sensitive metadata key "${key}" is prohibited`,
        400,
        "SENSITIVE_METADATA_PROHIBITED"
      );
    }
    if (allowedKeys.size > 0 && !allowedKeys.has(key)) {
      throw new AppError(
        `Industry metadata key "${key}" is not allowed for this merchant industry`,
        400,
        "INVALID_INDUSTRY_METADATA"
      );
    }
    if (allowedKeys.size === 0) {
      throw new AppError(
        "This merchant industry does not allow custom industryMetadata keys",
        400,
        "INVALID_INDUSTRY_METADATA"
      );
    }
  }

  return raw as Prisma.InputJsonValue;
}

async function resolveOrderLineItem(
  tx: Prisma.TransactionClient,
  merchantId: string,
  branchId: string,
  itemInput: DraftItemInput
): Promise<{
  catalogItemId: string | null;
  itemName: string;
  unitPriceSantim: bigint;
  quantity: number;
  lineTotalSantim: bigint;
  isOneTime: boolean;
}> {
  if (!Number.isInteger(itemInput.quantity) || itemInput.quantity <= 0 || itemInput.quantity > 1000) {
    throw new AppError("quantity must be an integer between 1 and 1000", 400, "VALIDATION_ERROR");
  }

  if (itemInput.catalogItemId && itemInput.oneTimeItem) {
    throw new AppError(
      "Specify either catalogItemId or oneTimeItem, not both",
      400,
      "VALIDATION_ERROR"
    );
  }
  if (!itemInput.catalogItemId && !itemInput.oneTimeItem) {
    throw new AppError(
      "Each item must specify either catalogItemId or oneTimeItem",
      400,
      "VALIDATION_ERROR"
    );
  }

  if (itemInput.catalogItemId) {
    const catalogItem = await tx.catalogItem.findUnique({
      where: { id: itemInput.catalogItemId },
      include: {
        branchOverrides: {
          where: { branchId },
          take: 1,
        },
      },
    });

    if (!catalogItem || catalogItem.merchantId !== merchantId) {
      throw new AppError("Catalog item not found for this merchant", 404, "CATALOG_ITEM_NOT_FOUND");
    }
    if (catalogItem.status !== RecordStatus.ACTIVE || !catalogItem.isAvailable) {
      throw new AppError("Catalog item is currently unavailable", 409, "ITEM_UNAVAILABLE");
    }

    const override = catalogItem.branchOverrides[0];
    if (override && !override.isAvailable) {
      throw new AppError("Catalog item is disabled at this branch", 409, "ITEM_UNAVAILABLE");
    }

    const unitPriceSantim = override?.priceOverrideSantim ?? catalogItem.priceSantim;
    if (unitPriceSantim <= 0n) {
      throw new AppError("Catalog item price must be positive", 400, "VALIDATION_ERROR");
    }

    return {
      catalogItemId: catalogItem.id,
      itemName: catalogItem.name,
      unitPriceSantim,
      quantity: itemInput.quantity,
      lineTotalSantim: unitPriceSantim * BigInt(itemInput.quantity),
      isOneTime: false,
    };
  }

  const oneTime = itemInput.oneTimeItem!;
  const trimmedName = oneTime.itemName.trim();
  if (!trimmedName || trimmedName.length > 150) {
    throw new AppError("oneTimeItem.itemName must be 1 to 150 characters", 400, "VALIDATION_ERROR");
  }
  if (oneTime.unitPriceSantim <= 0n) {
    throw new AppError("oneTimeItem.unitPriceSantim must be greater than 0", 400, "VALIDATION_ERROR");
  }

  return {
    catalogItemId: null,
    itemName: trimmedName,
    unitPriceSantim: oneTime.unitPriceSantim,
    quantity: itemInput.quantity,
    lineTotalSantim: oneTime.unitPriceSantim * BigInt(itemInput.quantity),
    isOneTime: true,
  };
}

function computeDraftTotals(
  subtotalSantim: bigint,
  discountSantim: bigint,
  tipAmountSantim: bigint,
  merchant: { maxDiscountBps: number; taxRateBps: number; tippingEnabled: boolean }
): {
  subtotalSantim: bigint;
  discountSantim: bigint;
  baseAmountSantim: bigint;
  taxSantim: bigint;
  tipAmountSantim: bigint;
  totalPayableSantim: bigint;
} {
  if (discountSantim < 0n) {
    throw new AppError("discountSantim cannot be negative", 400, "VALIDATION_ERROR");
  }
  if (tipAmountSantim < 0n) {
    throw new AppError("tipAmountSantim cannot be negative", 400, "VALIDATION_ERROR");
  }

  if (subtotalSantim === 0n) {
    if (discountSantim > 0n) {
      throw new AppError("Cannot apply a discount to an empty order", 400, "VALIDATION_ERROR");
    }
    return {
      subtotalSantim: 0n,
      discountSantim: 0n,
      baseAmountSantim: 0n,
      taxSantim: 0n,
      tipAmountSantim: 0n,
      totalPayableSantim: 0n,
    };
  }

  const maxAllowedDiscount = (subtotalSantim * BigInt(merchant.maxDiscountBps)) / 10_000n;
  if (discountSantim > maxAllowedDiscount) {
    throw new AppError(
      `Discount ${discountSantim} santim exceeds merchant limit (${maxAllowedDiscount} santim / ${merchant.maxDiscountBps} bps)`,
      400,
      "DISCOUNT_EXCEEDS_LIMIT"
    );
  }

  const baseAmountSantim = subtotalSantim - discountSantim;
  if (baseAmountSantim <= 0n) {
    throw new AppError(
      "Discounted eligible base amount must remain greater than 0",
      400,
      "VALIDATION_ERROR"
    );
  }

  const effectiveTip = merchant.tippingEnabled ? tipAmountSantim : 0n;
  const taxSantim = roundHalfUpBps(baseAmountSantim, merchant.taxRateBps);
  const totalPayableSantim = baseAmountSantim + taxSantim + effectiveTip;

  return {
    subtotalSantim,
    discountSantim,
    baseAmountSantim,
    taxSantim,
    tipAmountSantim: effectiveTip,
    totalPayableSantim,
  };
}

export function serializeOrder(order: {
  id: string;
  merchantId: string;
  branchId: string;
  cashierUserId: string;
  customerReferenceId: string | null;
  orderNumber: number;
  referenceCode: string;
  subtotalSantim: bigint;
  discountSantim: bigint;
  taxSantim: bigint;
  baseAmountSantim: bigint;
  feeAmountSantim: bigint;
  tipAmountSantim: bigint;
  totalPayableSantim: bigint;
  status: OrderStatus;
  settledProviderCode: ProviderCode | null;
  isOneTimeSale: boolean;
  industryMetadata: unknown;
  confirmedAt: Date | null;
  expiresAt: Date | null;
  paidAt: Date | null;
  cancelledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  items: Array<{
    id: string;
    catalogItemId: string | null;
    itemName: string;
    unitPriceSantim: bigint;
    quantity: number;
    lineTotalSantim: bigint;
  }>;
  commissionSnapshot?: {
    id: string;
    commissionRuleId: string | null;
    appliedScope: CommissionTierScope;
    feeType: string;
    baseAmountSantim: bigint;
    platformFeeSantim: bigint;
    providerFeeSantim: bigint;
    totalFeeSantim: bigint;
    chargedTo: string;
    ruleSummaryJson: unknown;
    createdAt: Date;
  } | null;
  paymentAttempts?: Array<{
    id: string;
    channel: PaymentChannel;
    status: PaymentAttemptStatus;
    amountRequestedSantim: bigint;
    providerIntentRef: string | null;
    providerTxRef: string | null;
    qrPayload: string | null;
    confirmedAt: Date | null;
    expiresAt: Date | null;
    createdAt: Date;
  }>;
  branch?: { id: string; name: string; code: string };
  cashier?: { id: string; fullName: string };
  customerReference?: {
    id: string;
    refType: string;
    externalRef: string;
    label: string | null;
  } | null;
}): SerializedOrder {
  return {
    id: order.id,
    merchantId: order.merchantId,
    branchId: order.branchId,
    cashierUserId: order.cashierUserId,
    customerReferenceId: order.customerReferenceId,
    orderNumber: order.orderNumber,
    referenceCode: order.referenceCode,
    subtotalSantim: order.subtotalSantim.toString(),
    discountSantim: order.discountSantim.toString(),
    taxSantim: order.taxSantim.toString(),
    baseAmountSantim: order.baseAmountSantim.toString(),
    feeAmountSantim: order.feeAmountSantim.toString(),
    tipAmountSantim: order.tipAmountSantim.toString(),
    totalPayableSantim: order.totalPayableSantim.toString(),
    status: order.status,
    settledProviderCode: order.settledProviderCode,
    isOneTimeSale: order.isOneTimeSale,
    industryMetadata: order.industryMetadata,
    confirmedAt: order.confirmedAt,
    expiresAt: order.expiresAt,
    paidAt: order.paidAt,
    cancelledAt: order.cancelledAt,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    items: order.items.map((item) => ({
      id: item.id,
      catalogItemId: item.catalogItemId,
      itemName: item.itemName,
      unitPriceSantim: item.unitPriceSantim.toString(),
      quantity: item.quantity,
      lineTotalSantim: item.lineTotalSantim.toString(),
    })),
    ...(order.commissionSnapshot !== undefined
      ? {
          commissionSnapshot: order.commissionSnapshot
            ? {
                id: order.commissionSnapshot.id,
                commissionRuleId: order.commissionSnapshot.commissionRuleId,
                appliedScope: order.commissionSnapshot.appliedScope,
                feeType: order.commissionSnapshot.feeType,
                baseAmountSantim: order.commissionSnapshot.baseAmountSantim.toString(),
                platformFeeSantim: order.commissionSnapshot.platformFeeSantim.toString(),
                providerFeeSantim: order.commissionSnapshot.providerFeeSantim.toString(),
                totalFeeSantim: order.commissionSnapshot.totalFeeSantim.toString(),
                chargedTo: order.commissionSnapshot.chargedTo,
                ruleSummaryJson: order.commissionSnapshot.ruleSummaryJson,
                createdAt: order.commissionSnapshot.createdAt,
              }
            : null,
        }
      : {}),
    ...(order.paymentAttempts !== undefined
      ? {
          paymentAttempts: order.paymentAttempts.map((attempt) => ({
            id: attempt.id,
            channel: attempt.channel,
            status: attempt.status,
            amountRequestedSantim: attempt.amountRequestedSantim.toString(),
            providerIntentRef: attempt.providerIntentRef,
            providerTxRef: attempt.providerTxRef,
            qrPayload: attempt.qrPayload,
            checkoutUrl: attempt.qrPayload,
            confirmedAt: attempt.confirmedAt,
            expiresAt: attempt.expiresAt,
            createdAt: attempt.createdAt,
          })),
        }
      : {}),
    ...(order.branch ? { branch: order.branch } : {}),
    ...(order.cashier ? { cashier: order.cashier } : {}),
    ...(order.customerReference !== undefined
      ? { customerReference: order.customerReference }
      : {}),
  };
}

const ORDER_MUTATION_INCLUDE = {
  items: { orderBy: { id: "asc" as const } },
};

export const ORDER_DETAIL_INCLUDE = {
  items: { orderBy: { id: "asc" as const } },
  commissionSnapshot: true,
  paymentAttempts: {
    select: {
      id: true,
      channel: true,
      status: true,
      amountRequestedSantim: true,
      providerIntentRef: true,
      providerTxRef: true,
      qrPayload: true,
      confirmedAt: true,
      expiresAt: true,
      createdAt: true,
    },
    orderBy: { createdAt: "desc" as const },
  },
  branch: { select: { id: true, name: true, code: true } },
  cashier: { select: { id: true, fullName: true } },
  customerReference: { select: { id: true, refType: true, externalRef: true, label: true } },
};

async function recalculateDraftOrderTotalsTx(
  tx: Prisma.TransactionClient,
  orderId: string,
  merchant: { maxDiscountBps: number; taxRateBps: number; tippingEnabled: boolean },
  overrideDiscountSantim?: bigint,
  overrideTipSantim?: bigint
) {
  const existing = await tx.order.findUnique({
    where: { id: orderId },
    include: { items: { orderBy: { id: "asc" } } },
  });
  if (!existing) {
    throw new AppError("Order not found", 404, "NOT_FOUND");
  }

  let subtotalSantim = 0n;
  let hasOneTime = false;
  for (const item of existing.items) {
    subtotalSantim += item.lineTotalSantim;
    if (!item.catalogItemId) {
      hasOneTime = true;
    }
  }

  const nextDiscount = overrideDiscountSantim ?? existing.discountSantim;
  const nextTip = overrideTipSantim ?? existing.tipAmountSantim;
  const totals = computeDraftTotals(subtotalSantim, nextDiscount, nextTip, merchant);

  const updated = await tx.order.update({
    where: { id: orderId },
    data: {
      subtotalSantim: totals.subtotalSantim,
      discountSantim: totals.discountSantim,
      baseAmountSantim: totals.baseAmountSantim,
      taxSantim: totals.taxSantim,
      tipAmountSantim: totals.tipAmountSantim,
      feeAmountSantim: 0n,
      totalPayableSantim: totals.totalPayableSantim,
      isOneTimeSale: hasOneTime,
    },
    include: ORDER_MUTATION_INCLUDE,
  });

  return updated;
}

export async function createDraftOrder(
  auth: AuthContext,
  input: {
    branchId: string;
    items?: DraftItemInput[];
    discountSantim?: bigint;
    tipAmountSantim?: bigint;
    customerReferenceId?: string;
    customerReference?: {
      refType: string;
      externalRef: string;
      label?: string;
    };
    industryMetadata?: Record<string, string | number | boolean>;
  },
  ipAddress: string | null = null
): Promise<SerializedOrder> {
  if (!auth.merchantId) {
    throw new AppError("Merchant scope is required", 403, "FORBIDDEN");
  }
  const branch = await assertBranchAccess(auth, input.branchId);
  const prisma = requirePrisma();

  const order = await prisma.$transaction(
    async (tx) => {
      await lockMerchantRow(tx, branch.merchantId);

      const merchant = await tx.merchant.findUnique({
        where: { id: branch.merchantId },
        include: { industry: true },
      });
      if (!merchant) {
        throw new AppError("Merchant not found", 404, "NOT_FOUND");
      }

      const branchRow = await tx.branch.findUnique({
        where: { id: branch.id },
        select: { status: true },
      });
      if (!branchRow || branchRow.status !== RecordStatus.ACTIVE) {
        throw new AppError("Branch is not active", 403, "BRANCH_INACTIVE");
      }

      const validatedMetadata = validateIndustryMetadata(
        input.industryMetadata,
        merchant.industry.allowedMetadataKeys
      );

      let resolvedCustomerReferenceId: string | null = null;
      if (input.customerReferenceId) {
        const ref = await tx.customerReference.findUnique({
          where: { id: input.customerReferenceId },
          select: { id: true, merchantId: true, branchId: true },
        });
        if (!ref || ref.merchantId !== merchant.id) {
          throw new AppError("Customer reference not found", 404, "NOT_FOUND");
        }
        if (ref.branchId && ref.branchId !== branch.id) {
          throw new AppError("Customer reference belongs to another branch", 403, "FORBIDDEN");
        }
        resolvedCustomerReferenceId = ref.id;
      } else if (input.customerReference) {
        const existingRef = await tx.customerReference.findUnique({
          where: {
            merchantId_refType_externalRef: {
              merchantId: merchant.id,
              refType: input.customerReference.refType.trim(),
              externalRef: input.customerReference.externalRef.trim(),
            },
          },
        });
        if (existingRef) {
          resolvedCustomerReferenceId = existingRef.id;
        } else {
          const createdRef = await tx.customerReference.create({
            data: {
              merchantId: merchant.id,
              branchId: branch.id,
              refType: input.customerReference.refType.trim(),
              externalRef: input.customerReference.externalRef.trim(),
              label: input.customerReference.label?.trim() ?? null,
            },
          });
          resolvedCustomerReferenceId = createdRef.id;
        }
      }

      const resolvedItems = [];
      let subtotalSantim = 0n;
      let isOneTimeSale = false;
      for (const item of input.items ?? []) {
        const resolved = await resolveOrderLineItem(tx, merchant.id, branch.id, item);
        resolvedItems.push(resolved);
        subtotalSantim += resolved.lineTotalSantim;
        if (resolved.isOneTime) isOneTimeSale = true;
      }

      const totals = computeDraftTotals(
        subtotalSantim,
        input.discountSantim ?? 0n,
        input.tipAmountSantim ?? 0n,
        merchant
      );

      const agg = await tx.order.aggregate({
        where: { merchantId: merchant.id },
        _max: { orderNumber: true },
      });
      const nextOrderNumber = (agg._max.orderNumber ?? 0) + 1;

      const created = await tx.order.create({
        data: {
          merchantId: merchant.id,
          branchId: branch.id,
          cashierUserId: auth.userId,
          customerReferenceId: resolvedCustomerReferenceId,
          orderNumber: nextOrderNumber,
          referenceCode: generateReferenceCode(),
          subtotalSantim: totals.subtotalSantim,
          discountSantim: totals.discountSantim,
          baseAmountSantim: totals.baseAmountSantim,
          taxSantim: totals.taxSantim,
          feeAmountSantim: 0n,
          tipAmountSantim: totals.tipAmountSantim,
          totalPayableSantim: totals.totalPayableSantim,
          status: OrderStatus.DRAFT,
          isOneTimeSale,
          ...(validatedMetadata !== undefined ? { industryMetadata: validatedMetadata } : {}),
          items: {
            create: resolvedItems.map((i) => ({
              catalogItemId: i.catalogItemId,
              itemName: i.itemName,
              unitPriceSantim: i.unitPriceSantim,
              quantity: i.quantity,
              lineTotalSantim: i.lineTotalSantim,
            })),
          },
        },
        include: ORDER_MUTATION_INCLUDE,
      });

      await writeAuditLog(tx, {
        merchantId: merchant.id,
        actorUserId: auth.userId,
        actorRole: auth.role,
        action: "ORDER_CREATED",
        entityType: "Order",
        entityId: created.id,
        metadata: {
          branchId: branch.id,
          orderNumber: created.orderNumber,
          referenceCode: created.referenceCode,
          itemCount: created.items.length,
          totalPayableSantim: created.totalPayableSantim.toString(),
        },
        ipAddress,
      });

      return created;
    },
    { isolationLevel: "ReadCommitted" }
  );

  return serializeOrder(order);
}

export async function addOrderItem(
  auth: AuthContext,
  orderId: string,
  itemInput: DraftItemInput,
  ipAddress: string | null = null
): Promise<SerializedOrder> {
  if (!auth.merchantId) {
    throw new AppError("Merchant scope is required", 403, "FORBIDDEN");
  }
  const prisma = requirePrisma();

  const order = await prisma.$transaction(
    async (tx) => {
      await lockOrderRow(tx, orderId);

      const existing = await tx.order.findUnique({
        where: { id: orderId },
        include: {
          merchant: {
            select: { id: true, maxDiscountBps: true, taxRateBps: true, tippingEnabled: true },
          },
        },
      });
      if (!existing || existing.merchantId !== auth.merchantId) {
        throw new AppError("Order not found", 404, "NOT_FOUND");
      }
      await assertBranchAccess(auth, existing.branchId);

      if (existing.status !== OrderStatus.DRAFT) {
        throw new AppError(
          `Cannot modify items while order is ${existing.status}`,
          409,
          "ORDER_LOCKED"
        );
      }

      const resolved = await resolveOrderLineItem(tx, existing.merchantId, existing.branchId, itemInput);

      // Merge identical active catalog items when adding to draft
      if (resolved.catalogItemId) {
        const sameItem = await tx.orderItem.findFirst({
          where: { orderId, catalogItemId: resolved.catalogItemId },
        });
        if (sameItem) {
          const nextQuantity = sameItem.quantity + resolved.quantity;
          if (nextQuantity > 1000) {
            throw new AppError("Combined item quantity cannot exceed 1000", 400, "VALIDATION_ERROR");
          }
          await tx.orderItem.update({
            where: { id: sameItem.id },
            data: {
              unitPriceSantim: resolved.unitPriceSantim,
              quantity: nextQuantity,
              lineTotalSantim: resolved.unitPriceSantim * BigInt(nextQuantity),
            },
          });
        } else {
          await tx.orderItem.create({
            data: {
              orderId,
              catalogItemId: resolved.catalogItemId,
              itemName: resolved.itemName,
              unitPriceSantim: resolved.unitPriceSantim,
              quantity: resolved.quantity,
              lineTotalSantim: resolved.lineTotalSantim,
            },
          });
        }
      } else {
        await tx.orderItem.create({
          data: {
            orderId,
            catalogItemId: null,
            itemName: resolved.itemName,
            unitPriceSantim: resolved.unitPriceSantim,
            quantity: resolved.quantity,
            lineTotalSantim: resolved.lineTotalSantim,
          },
        });
      }

      const updated = await recalculateDraftOrderTotalsTx(tx, orderId, existing.merchant);

      await writeAuditLog(tx, {
        merchantId: existing.merchantId,
        actorUserId: auth.userId,
        actorRole: auth.role,
        action: "ORDER_ITEM_ADDED",
        entityType: "Order",
        entityId: orderId,
        metadata: {
          branchId: existing.branchId,
          itemName: resolved.itemName,
          quantity: resolved.quantity,
          totalPayableSantim: updated.totalPayableSantim.toString(),
        },
        ipAddress,
      });

      return updated;
    },
    { isolationLevel: "ReadCommitted" }
  );

  return serializeOrder(order);
}

export async function updateOrderItem(
  auth: AuthContext,
  orderId: string,
  itemId: string,
  quantity: number,
  ipAddress: string | null = null
): Promise<SerializedOrder> {
  if (!auth.merchantId) {
    throw new AppError("Merchant scope is required", 403, "FORBIDDEN");
  }
  if (!Number.isInteger(quantity) || quantity <= 0 || quantity > 1000) {
    throw new AppError("quantity must be an integer between 1 and 1000", 400, "VALIDATION_ERROR");
  }

  const prisma = requirePrisma();
  const order = await prisma.$transaction(
    async (tx) => {
      await lockOrderRow(tx, orderId);

      const existing = await tx.order.findUnique({
        where: { id: orderId },
        include: {
          merchant: {
            select: { id: true, maxDiscountBps: true, taxRateBps: true, tippingEnabled: true },
          },
        },
      });
      if (!existing || existing.merchantId !== auth.merchantId) {
        throw new AppError("Order not found", 404, "NOT_FOUND");
      }
      await assertBranchAccess(auth, existing.branchId);

      if (existing.status !== OrderStatus.DRAFT) {
        throw new AppError(
          `Cannot update items while order is ${existing.status}`,
          409,
          "ORDER_LOCKED"
        );
      }

      const item = await tx.orderItem.findFirst({
        where: { id: itemId, orderId },
      });
      if (!item) {
        throw new AppError("Order item not found", 404, "NOT_FOUND");
      }

      let unitPriceSantim = item.unitPriceSantim;
      if (item.catalogItemId) {
        const refreshed = await resolveOrderLineItem(tx, existing.merchantId, existing.branchId, {
          catalogItemId: item.catalogItemId,
          quantity,
        });
        unitPriceSantim = refreshed.unitPriceSantim;
      }

      await tx.orderItem.update({
        where: { id: itemId },
        data: {
          unitPriceSantim,
          quantity,
          lineTotalSantim: unitPriceSantim * BigInt(quantity),
        },
      });

      const updated = await recalculateDraftOrderTotalsTx(tx, orderId, existing.merchant);

      await writeAuditLog(tx, {
        merchantId: existing.merchantId,
        actorUserId: auth.userId,
        actorRole: auth.role,
        action: "ORDER_ITEM_UPDATED",
        entityType: "Order",
        entityId: orderId,
        metadata: {
          branchId: existing.branchId,
          itemId,
          quantity,
          totalPayableSantim: updated.totalPayableSantim.toString(),
        },
        ipAddress,
      });

      return updated;
    },
    { isolationLevel: "ReadCommitted" }
  );

  return serializeOrder(order);
}

export async function removeOrderItem(
  auth: AuthContext,
  orderId: string,
  itemId: string,
  ipAddress: string | null = null
): Promise<SerializedOrder> {
  if (!auth.merchantId) {
    throw new AppError("Merchant scope is required", 403, "FORBIDDEN");
  }
  const prisma = requirePrisma();

  const order = await prisma.$transaction(
    async (tx) => {
      await lockOrderRow(tx, orderId);

      const existing = await tx.order.findUnique({
        where: { id: orderId },
        include: {
          merchant: {
            select: { id: true, maxDiscountBps: true, taxRateBps: true, tippingEnabled: true },
          },
        },
      });
      if (!existing || existing.merchantId !== auth.merchantId) {
        throw new AppError("Order not found", 404, "NOT_FOUND");
      }
      await assertBranchAccess(auth, existing.branchId);

      if (existing.status !== OrderStatus.DRAFT) {
        throw new AppError(
          `Cannot remove items while order is ${existing.status}`,
          409,
          "ORDER_LOCKED"
        );
      }

      const item = await tx.orderItem.findFirst({
        where: { id: itemId, orderId },
      });
      if (!item) {
        throw new AppError("Order item not found", 404, "NOT_FOUND");
      }

      await tx.orderItem.delete({ where: { id: itemId } });

      // If last item removed, reset discount and tip to 0 so totals remain valid at 0
      const remainingCount = await tx.orderItem.count({ where: { orderId } });
      const updated = await recalculateDraftOrderTotalsTx(
        tx,
        orderId,
        existing.merchant,
        remainingCount === 0 ? 0n : undefined,
        remainingCount === 0 ? 0n : undefined
      );

      await writeAuditLog(tx, {
        merchantId: existing.merchantId,
        actorUserId: auth.userId,
        actorRole: auth.role,
        action: "ORDER_ITEM_REMOVED",
        entityType: "Order",
        entityId: orderId,
        metadata: {
          branchId: existing.branchId,
          itemId,
          totalPayableSantim: updated.totalPayableSantim.toString(),
        },
        ipAddress,
      });

      return updated;
    },
    { isolationLevel: "ReadCommitted" }
  );

  return serializeOrder(order);
}

export async function updateDraftOrderAdjustments(
  auth: AuthContext,
  orderId: string,
  input: {
    discountSantim?: bigint;
    tipAmountSantim?: bigint;
    industryMetadata?: Record<string, string | number | boolean>;
  },
  ipAddress: string | null = null
): Promise<SerializedOrder> {
  if (!auth.merchantId) {
    throw new AppError("Merchant scope is required", 403, "FORBIDDEN");
  }
  const prisma = requirePrisma();

  const order = await prisma.$transaction(
    async (tx) => {
      await lockOrderRow(tx, orderId);

      const existing = await tx.order.findUnique({
        where: { id: orderId },
        include: {
          merchant: { include: { industry: true } },
        },
      });
      if (!existing || existing.merchantId !== auth.merchantId) {
        throw new AppError("Order not found", 404, "NOT_FOUND");
      }
      await assertBranchAccess(auth, existing.branchId);

      if (existing.status !== OrderStatus.DRAFT) {
        throw new AppError(
          `Cannot modify order adjustments while order is ${existing.status}`,
          409,
          "ORDER_LOCKED"
        );
      }

      const validatedMetadata =
        input.industryMetadata !== undefined
          ? validateIndustryMetadata(
              input.industryMetadata,
              existing.merchant.industry.allowedMetadataKeys
            )
          : undefined;

      if (validatedMetadata !== undefined) {
        await tx.order.update({
          where: { id: orderId },
          data: { industryMetadata: validatedMetadata },
        });
      }

      const updated = await recalculateDraftOrderTotalsTx(
        tx,
        orderId,
        existing.merchant,
        input.discountSantim,
        input.tipAmountSantim
      );

      await writeAuditLog(tx, {
        merchantId: existing.merchantId,
        actorUserId: auth.userId,
        actorRole: auth.role,
        action: "ORDER_UPDATED",
        entityType: "Order",
        entityId: orderId,
        metadata: {
          branchId: existing.branchId,
          discountSantim: updated.discountSantim.toString(),
          tipAmountSantim: updated.tipAmountSantim.toString(),
          totalPayableSantim: updated.totalPayableSantim.toString(),
        },
        ipAddress,
      });

      return updated;
    },
    { isolationLevel: "ReadCommitted" }
  );

  return serializeOrder(order);
}

export async function confirmOrder(
  auth: AuthContext,
  orderId: string,
  input: {
    providerCode?: ProviderCode;
    discountSantim?: bigint;
    tipAmountSantim?: bigint;
  } = {},
  ipAddress: string | null = null
): Promise<SerializedOrder> {
  if (!auth.merchantId) {
    throw new AppError("Merchant scope is required", 403, "FORBIDDEN");
  }
  const prisma = requirePrisma();
  const providerCode = input.providerCode ?? ProviderCode.CASH;

  const order = await prisma.$transaction(
    async (tx) => {
      await lockOrderRow(tx, orderId);

      const existing = await tx.order.findUnique({
        where: { id: orderId },
        include: { items: true },
      });
      if (!existing || existing.merchantId !== auth.merchantId) {
        throw new AppError("Order not found", 404, "NOT_FOUND");
      }
      await assertBranchAccess(auth, existing.branchId);

      if (existing.status !== OrderStatus.DRAFT) {
        throw new AppError(
          `Only DRAFT orders can be confirmed (current status: ${existing.status})`,
          409,
          "INVALID_ORDER_STATUS"
        );
      }

      if (existing.items.length === 0) {
        throw new AppError("Cannot confirm an order with no items", 400, "EMPTY_ORDER");
      }

      let subtotalSantim = 0n;
      for (const item of existing.items) {
        subtotalSantim += item.lineTotalSantim;
      }

      const discountSantim = input.discountSantim ?? existing.discountSantim;
      const tipAmountSantim = input.tipAmountSantim ?? existing.tipAmountSantim;

      const pricing = await calculateFullOrderPricing(
        {
          merchantId: existing.merchantId,
          branchId: existing.branchId,
          providerCode,
          subtotalSantim,
          discountSantim,
          tipAmountSantim,
        },
        tx
      );

      await tx.commissionSnapshot.upsert({
        where: { orderId },
        create: {
          orderId,
          merchantId: existing.merchantId,
          branchId: existing.branchId,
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

      const confirmedAt = new Date();
      const updated = await tx.order.update({
        where: { id: orderId },
        data: {
          subtotalSantim: pricing.subtotalSantim,
          discountSantim: pricing.discountSantim,
          baseAmountSantim: pricing.baseAmountSantim,
          taxSantim: pricing.taxSantim,
          feeAmountSantim: pricing.feeAmountSantim,
          tipAmountSantim: pricing.tipAmountSantim,
          totalPayableSantim: pricing.totalPayableSantim,
          status: OrderStatus.AWAITING_PAYMENT,
          confirmedAt,
        },
        include: ORDER_DETAIL_INCLUDE,
      });

      await writeAuditLog(tx, {
        merchantId: existing.merchantId,
        actorUserId: auth.userId,
        actorRole: auth.role,
        action: "ORDER_CONFIRMED",
        entityType: "Order",
        entityId: orderId,
        metadata: {
          branchId: existing.branchId,
          providerCode,
          subtotalSantim: pricing.subtotalSantim.toString(),
          discountSantim: pricing.discountSantim.toString(),
          baseAmountSantim: pricing.baseAmountSantim.toString(),
          taxSantim: pricing.taxSantim.toString(),
          feeAmountSantim: pricing.feeAmountSantim.toString(),
          tipAmountSantim: pricing.tipAmountSantim.toString(),
          totalPayableSantim: pricing.totalPayableSantim.toString(),
          appliedScope: pricing.appliedScope,
        },
        ipAddress,
      });

      return updated;
    },
    { isolationLevel: "ReadCommitted" }
  );

  return serializeOrder(order);
}

export async function recordCashPayment(
  auth: AuthContext,
  orderId: string,
  input: {
    idempotencyKey: string;
    amountTenderedSantim: bigint;
    note?: string;
  },
  ipAddress: string | null = null
): Promise<{ order: SerializedOrder; idempotentReplay: boolean }> {
  if (!auth.merchantId) {
    throw new AppError("Merchant scope is required", 403, "FORBIDDEN");
  }
  const idempotencyKey = input.idempotencyKey.trim();
  if (idempotencyKey.length < 8 || idempotencyKey.length > 64) {
    throw new AppError(
      "Idempotency-Key header must be 8 to 64 characters",
      400,
      "INVALID_IDEMPOTENCY_KEY"
    );
  }
  if (input.amountTenderedSantim <= 0n) {
    throw new AppError("amountTenderedSantim must be positive", 400, "VALIDATION_ERROR");
  }

  const prisma = requirePrisma();
  const result = await prisma.$transaction(
    async (tx) => {
      await lockOrderRow(tx, orderId);

      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: ORDER_DETAIL_INCLUDE,
      });
      if (!order || order.merchantId !== auth.merchantId) {
        throw new AppError("Order not found", 404, "NOT_FOUND");
      }
      await assertBranchAccess(auth, order.branchId);

      // Idempotency key inspection before rejecting already-paid orders
      const existingByIdemKey = await tx.paymentAttempt.findUnique({
        where: { idempotencyKey },
      });
      if (existingByIdemKey) {
        if (
          existingByIdemKey.merchantId !== order.merchantId ||
          existingByIdemKey.orderId !== order.id ||
          existingByIdemKey.channel !== PaymentChannel.CASH
        ) {
          throw new AppError(
            "Idempotency key has already been used for another payment request",
            409,
            "IDEMPOTENCY_KEY_REUSED"
          );
        }
        if (existingByIdemKey.amountRequestedSantim !== input.amountTenderedSantim) {
          throw new AppError(
            "Idempotency key payload mismatch for cash amount",
            409,
            "IDEMPOTENCY_MISMATCH"
          );
        }
        return { order: serializeOrder(order), idempotentReplay: true };
      }

      if (order.status === OrderStatus.PAID) {
        throw new AppError("Order is already paid", 409, "ALREADY_PAID");
      }
      if (order.status === OrderStatus.CANCELLED || order.status === OrderStatus.EXPIRED) {
        throw new AppError(`Cannot pay a ${order.status} order`, 409, "INVALID_ORDER_STATUS");
      }
      if (order.status === OrderStatus.DRAFT) {
        throw new AppError(
          "Order must be confirmed before recording cash payment",
          409,
          "ORDER_NOT_CONFIRMED"
        );
      }

      // Guard: cannot silently convert pending or uncertain digital payments to cash
      const blockingDigital = await tx.paymentAttempt.findFirst({
        where: {
          orderId,
          channel: { not: PaymentChannel.CASH },
          status: { in: UNRESOLVED_DIGITAL_ATTEMPT_STATUSES },
        },
        select: { id: true, status: true },
      });
      if (blockingDigital) {
        throw new AppError(
          `Cannot record cash payment while digital attempt ${blockingDigital.id} is ${blockingDigital.status}`,
          409,
          "DIGITAL_ATTEMPT_IN_PROGRESS"
        );
      }

      const confirmedDigital = await tx.paymentAttempt.findFirst({
        where: {
          orderId,
          channel: { not: PaymentChannel.CASH },
          status: PaymentAttemptStatus.SUCCESSFUL,
        },
        select: { id: true },
      });
      if (confirmedDigital) {
        throw new AppError("Order already has a confirmed digital payment", 409, "ALREADY_PAID");
      }

      const expectedCashSantim = order.baseAmountSantim + order.taxSantim;
      if (expectedCashSantim <= 0n) {
        throw new AppError("Payable cash total must be greater than 0", 400, "VALIDATION_ERROR");
      }
      if (input.amountTenderedSantim !== expectedCashSantim) {
        throw new AppError(
          `Cash amount mismatch: expected ${expectedCashSantim} santim, received ${input.amountTenderedSantim} santim`,
          400,
          "AMOUNT_MISMATCH"
        );
      }

      const cashProvider = await tx.paymentProvider.findUnique({
        where: { code: ProviderCode.CASH },
        select: { id: true, isActive: true },
      });
      if (!cashProvider || !cashProvider.isActive) {
        throw new AppError("CASH payment provider is not active", 503, "PROVIDER_UNAVAILABLE");
      }

      const now = new Date();
      const attempt = await tx.paymentAttempt.create({
        data: {
          orderId,
          merchantId: order.merchantId,
          branchId: order.branchId,
          providerId: cashProvider.id,
          channel: PaymentChannel.CASH,
          idempotencyKey,
          amountRequestedSantim: expectedCashSantim,
          status: PaymentAttemptStatus.SUCCESSFUL,
          confirmedAt: now,
        },
      });

      // Cash clearing ledger posting ONLY (does not touch PROVIDER_CLEARING, MERCHANT_PROCEEDS, or CASHIER_TIPS)
      const journal = await postCashSaleJournal(
        {
          idempotencyKey: `cash-sale:${idempotencyKey}`,
          merchantId: order.merchantId,
          orderId: order.id,
          paymentAttemptId: attempt.id,
          amountSantim: expectedCashSantim,
          createdByUserId: auth.userId,
          description: input.note
            ? `Cash payment (${order.referenceCode}): ${input.note}`
            : `Cash payment (${order.referenceCode})`,
        },
        tx
      );

      const paidOrder = await tx.order.update({
        where: { id: orderId },
        data: {
          status: OrderStatus.PAID,
          settledProviderCode: ProviderCode.CASH,
          feeAmountSantim: 0n,
          tipAmountSantim: 0n,
          totalPayableSantim: expectedCashSantim,
          paidAt: now,
        },
        include: ORDER_DETAIL_INCLUDE,
      });

      await writeAuditLog(tx, {
        merchantId: order.merchantId,
        actorUserId: auth.userId,
        actorRole: auth.role,
        action: "CASH_PAYMENT_RECORDED",
        entityType: "Order",
        entityId: orderId,
        metadata: {
          branchId: order.branchId,
          paymentAttemptId: attempt.id,
          ledgerJournalId: journal.id,
          idempotencyKey,
          amountSantim: expectedCashSantim.toString(),
          ...(input.note ? { note: input.note } : {}),
        },
        ipAddress,
      });

      return { order: serializeOrder(paidOrder), idempotentReplay: false };
    },
    { isolationLevel: "ReadCommitted" }
  );

  return result;
}

export async function cancelOrder(
  auth: AuthContext,
  orderId: string,
  reason: string,
  ipAddress: string | null = null
): Promise<SerializedOrder> {
  if (!auth.merchantId) {
    throw new AppError("Merchant scope is required", 403, "FORBIDDEN");
  }
  const prisma = requirePrisma();

  const updated = await prisma.$transaction(
    async (tx) => {
      await lockOrderRow(tx, orderId);

      const existing = await tx.order.findUnique({
        where: { id: orderId },
      });
      if (!existing || existing.merchantId !== auth.merchantId) {
        throw new AppError("Order not found", 404, "NOT_FOUND");
      }
      await assertBranchAccess(auth, existing.branchId);

      if (existing.status === OrderStatus.PAID) {
        throw new AppError("Cannot cancel an already paid order", 409, "CANNOT_CANCEL_PAID_ORDER");
      }
      if (existing.status === OrderStatus.CANCELLED || existing.status === OrderStatus.EXPIRED) {
        throw new AppError(`Order is already ${existing.status}`, 409, "ALREADY_CANCELLED");
      }

      const blockingDigital = await tx.paymentAttempt.findFirst({
        where: {
          orderId,
          channel: { not: PaymentChannel.CASH },
          status: { in: UNRESOLVED_DIGITAL_ATTEMPT_STATUSES },
        },
        select: { id: true, status: true },
      });
      if (blockingDigital) {
        throw new AppError(
          `Cannot cancel order while digital attempt ${blockingDigital.id} is ${blockingDigital.status}`,
          409,
          "DIGITAL_ATTEMPT_IN_PROGRESS"
        );
      }

      const cancelled = await tx.order.update({
        where: { id: orderId },
        data: {
          status: OrderStatus.CANCELLED,
          cancelledAt: new Date(),
        },
        include: ORDER_DETAIL_INCLUDE,
      });

      await writeAuditLog(tx, {
        merchantId: existing.merchantId,
        actorUserId: auth.userId,
        actorRole: auth.role,
        action: "ORDER_CANCELLED",
        entityType: "Order",
        entityId: orderId,
        metadata: { branchId: existing.branchId, reason: reason.trim() },
        ipAddress,
      });

      return cancelled;
    },
    { isolationLevel: "ReadCommitted" }
  );

  return serializeOrder(updated);
}

export async function getOrderDetail(
  auth: AuthContext,
  orderId: string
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
  return serializeOrder(order);
}

export async function listOrders(
  auth: AuthContext,
  filters: {
    branchId?: string;
    status?: OrderStatus;
    settledProviderCode?: ProviderCode;
    search?: string;
    from?: Date;
    to?: Date;
    page?: number;
    limit?: number;
  }
) {
  if (!auth.merchantId) {
    throw new AppError("Merchant scope is required", 403, "FORBIDDEN");
  }
  const prisma = requirePrisma();

  if (filters.branchId) {
    await assertBranchAccess(auth, filters.branchId);
  }

  const page = Math.max(1, filters.page ?? 1);
  const limit = Math.min(100, Math.max(1, filters.limit ?? 20));
  const skip = (page - 1) * limit;

  const where: Prisma.OrderWhereInput = {
    merchantId: auth.merchantId,
    ...(filters.branchId
      ? { branchId: filters.branchId }
      : auth.role === RoleCode.CASHIER
        ? { branchId: { in: auth.assignedBranchIds } }
        : {}),
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.settledProviderCode ? { settledProviderCode: filters.settledProviderCode } : {}),
    ...(filters.from || filters.to
      ? {
          createdAt: {
            ...(filters.from ? { gte: filters.from } : {}),
            ...(filters.to ? { lte: filters.to } : {}),
          },
        }
      : {}),
    ...(filters.search
      ? {
          referenceCode: { contains: filters.search.trim() },
        }
      : {}),
  };

  const [total, orders] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      include: {
        items: { orderBy: { id: "asc" } },
        branch: { select: { id: true, name: true, code: true } },
        cashier: { select: { id: true, fullName: true } },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip,
      take: limit,
    }),
  ]);

  return {
    items: orders.map(serializeOrder),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getOrderReceipt(auth: AuthContext, orderId: string) {
  if (!auth.merchantId) {
    throw new AppError("Merchant scope is required", 403, "FORBIDDEN");
  }
  const prisma = requirePrisma();
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      items: { orderBy: { id: "asc" } },
      merchant: { select: { businessName: true, tinNumber: true } },
      branch: { select: { id: true, name: true, code: true } },
      cashier: { select: { fullName: true } },
    },
  });

  if (!order || order.merchantId !== auth.merchantId) {
    throw new AppError("Order not found", 404, "NOT_FOUND");
  }
  await assertBranchAccess(auth, order.branchId);

  if (order.status !== OrderStatus.PAID) {
    throw new AppError(
      `Receipt is only available for PAID orders (current status: ${order.status})`,
      409,
      "ORDER_NOT_PAID"
    );
  }

  return {
    receiptNumber: order.referenceCode,
    orderNumber: order.orderNumber,
    merchantName: order.merchant.businessName,
    merchantTin: order.merchant.tinNumber ?? null,
    branchName: order.branch.name,
    branchCode: order.branch.code,
    cashierName: order.cashier.fullName,
    paymentMethod: order.settledProviderCode ?? ProviderCode.CASH,
    currency: "ETB",
    paidAt: order.paidAt,
    items: order.items.map((item) => ({
      itemName: item.itemName,
      quantity: item.quantity,
      unitPriceSantim: item.unitPriceSantim.toString(),
      lineTotalSantim: item.lineTotalSantim.toString(),
    })),
    subtotalSantim: order.subtotalSantim.toString(),
    discountSantim: order.discountSantim.toString(),
    taxSantim: order.taxSantim.toString(),
    baseAmountSantim: order.baseAmountSantim.toString(),
    feeAmountSantim: order.feeAmountSantim.toString(),
    tipAmountSantim: order.tipAmountSantim.toString(),
    totalPaidSantim: order.totalPayableSantim.toString(),
  };
}
