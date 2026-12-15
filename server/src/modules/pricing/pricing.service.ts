import { getPrismaClient } from "../../config/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import {
  CommissionFeeType,
  CommissionTierScope,
  ProviderCode,
} from "../../generated/prisma/enums.js";
import { AppError } from "../../utils/appError.js";

export type PricingDb = Prisma.TransactionClient | ReturnType<typeof requirePrisma>;

function requirePrisma() {
  const prisma = getPrismaClient();
  if (!prisma) {
    throw new AppError("Database is not configured", 503, "DATABASE_UNAVAILABLE");
  }
  return prisma;
}

export function roundHalfUpBps(amountSantim: bigint, bps: number): bigint {
  if (bps <= 0 || amountSantim <= 0n) return 0n;
  return (amountSantim * BigInt(bps) + 5_000n) / 10_000n;
}

export interface QuoteCalculation {
  subtotalSantim: string;
  discountSantim: string;
  baseAmountSantim: string;
  taxSantim: string;
  platformFeeSantim: string;
  providerFeeSantim: string;
  feeAmountSantim: string;
  tipAmountSantim: string;
  totalPayableSantim: string;
  appliedScope: CommissionTierScope | "NONE";
  commissionRuleId: string | null;
  chargedTo: "CUSTOMER";
}

export interface FullOrderPricingResult {
  quote: QuoteCalculation;
  subtotalSantim: bigint;
  discountSantim: bigint;
  baseAmountSantim: bigint;
  taxSantim: bigint;
  platformFeeSantim: bigint;
  providerFeeSantim: bigint;
  feeAmountSantim: bigint;
  tipAmountSantim: bigint;
  totalPayableSantim: bigint;
  appliedScope: CommissionTierScope;
  feeType: CommissionFeeType;
  commissionRuleId: string | null;
  ruleSummaryJson: Prisma.InputJsonValue;
}

/**
 * Authoritative BigInt santim pricing engine:
 * 1. Validates permitted discount against Merchant.maxDiscountBps.
 * 2. Computes eligible commission base = subtotalSantim - discountSantim (> 0).
 * 3. Computes tax = roundHalfUpBps(baseAmountSantim, merchant.taxRateBps) (excluded from commission base).
 * 4. Computes customer-paid platform + provider fees strictly on baseAmountSantim using:
 *    BRANCH_OVERRIDE -> MERCHANT -> INDUSTRY -> GLOBAL (0 for CASH).
 * 5. Adds optional tip (when merchant.tippingEnabled && digital provider; excluded from commission base).
 */
export async function calculateFullOrderPricing(
  input: {
    merchantId: string;
    branchId: string;
    providerCode: ProviderCode;
    subtotalSantim: bigint;
    discountSantim?: bigint;
    tipAmountSantim?: bigint;
  },
  externalDb?: Prisma.TransactionClient
): Promise<FullOrderPricingResult> {
  const db = externalDb ?? requirePrisma();
  const discountSantim = input.discountSantim ?? 0n;
  const requestedTip = input.tipAmountSantim ?? 0n;

  if (input.subtotalSantim <= 0n) {
    throw new AppError("subtotalSantim must be greater than 0", 400, "VALIDATION_ERROR");
  }
  if (discountSantim < 0n) {
    throw new AppError("discountSantim cannot be negative", 400, "VALIDATION_ERROR");
  }
  if (requestedTip < 0n) {
    throw new AppError("tipAmountSantim cannot be negative", 400, "VALIDATION_ERROR");
  }

  const [merchant, provider] = await Promise.all([
    db.merchant.findUnique({
      where: { id: input.merchantId },
      select: {
        id: true,
        industryId: true,
        tippingEnabled: true,
        taxRateBps: true,
        maxDiscountBps: true,
      },
    }),
    db.paymentProvider.findUnique({
      where: { code: input.providerCode },
      select: { id: true, code: true, isActive: true },
    }),
  ]);

  if (!merchant) {
    throw new AppError("Merchant not found", 404, "NOT_FOUND");
  }
  if (!provider || !provider.isActive) {
    throw new AppError("Selected payment provider is not active", 400, "VALIDATION_ERROR");
  }

  const maxAllowedDiscount =
    (input.subtotalSantim * BigInt(merchant.maxDiscountBps)) / 10_000n;
  if (discountSantim > maxAllowedDiscount) {
    throw new AppError(
      merchant.maxDiscountBps === 0
        ? "Discounts are not enabled for this merchant"
        : `Discount exceeds permitted maximum (${merchant.maxDiscountBps} bps)`,
      400,
      "DISCOUNT_NOT_PERMITTED"
    );
  }

  const baseAmountSantim = input.subtotalSantim - discountSantim;
  if (baseAmountSantim <= 0n) {
    throw new AppError(
      "Eligible sale amount after discount must be greater than 0 santim",
      400,
      "VALIDATION_ERROR"
    );
  }

  const taxSantim = roundHalfUpBps(baseAmountSantim, merchant.taxRateBps);

  if (input.providerCode === ProviderCode.CASH) {
    const totalPayable = baseAmountSantim + taxSantim;
    return {
      quote: {
        subtotalSantim: input.subtotalSantim.toString(),
        discountSantim: discountSantim.toString(),
        baseAmountSantim: baseAmountSantim.toString(),
        taxSantim: taxSantim.toString(),
        platformFeeSantim: "0",
        providerFeeSantim: "0",
        feeAmountSantim: "0",
        tipAmountSantim: "0",
        totalPayableSantim: totalPayable.toString(),
        appliedScope: "NONE",
        commissionRuleId: null,
        chargedTo: "CUSTOMER",
      },
      subtotalSantim: input.subtotalSantim,
      discountSantim,
      baseAmountSantim,
      taxSantim,
      platformFeeSantim: 0n,
      providerFeeSantim: 0n,
      feeAmountSantim: 0n,
      tipAmountSantim: 0n,
      totalPayableSantim: totalPayable,
      appliedScope: CommissionTierScope.GLOBAL,
      feeType: CommissionFeeType.FIXED,
      commissionRuleId: null,
      ruleSummaryJson: {
        providerCode: ProviderCode.CASH,
        feeExempt: true,
        taxRateBps: merchant.taxRateBps,
      },
    };
  }

  const effectiveTip = merchant.tippingEnabled ? requestedTip : 0n;
  const now = new Date();

  const candidateRules = await db.commissionRule.findMany({
    where: {
      isActive: true,
      effectiveFrom: { lte: now },
      OR: [{ effectiveTo: null }, { effectiveTo: { gt: now } }],
      AND: [
        {
          OR: [{ providerId: provider.id }, { providerId: null }],
        },
        {
          OR: [
            {
              scope: CommissionTierScope.BRANCH_OVERRIDE,
              merchantId: merchant.id,
              branchId: input.branchId,
            },
            { scope: CommissionTierScope.MERCHANT, merchantId: merchant.id, branchId: null },
            {
              scope: CommissionTierScope.INDUSTRY,
              industryId: merchant.industryId,
              merchantId: null,
            },
            {
              scope: CommissionTierScope.GLOBAL,
              merchantId: null,
              branchId: null,
              industryId: null,
            },
          ],
        },
      ],
    },
    orderBy: { createdAt: "desc" },
  });

  const scopeRank: Record<CommissionTierScope, number> = {
    [CommissionTierScope.BRANCH_OVERRIDE]: 1,
    [CommissionTierScope.MERCHANT]: 2,
    [CommissionTierScope.INDUSTRY]: 3,
    [CommissionTierScope.GLOBAL]: 4,
  };

  candidateRules.sort((a, b) => {
    const rankDiff = scopeRank[a.scope] - scopeRank[b.scope];
    if (rankDiff !== 0) return rankDiff;
    const aSpecific = a.providerId === provider.id ? 0 : 1;
    const bSpecific = b.providerId === provider.id ? 0 : 1;
    return aSpecific - bSpecific;
  });

  const rule = candidateRules[0];
  if (!rule) {
    const totalPayable = baseAmountSantim + taxSantim + effectiveTip;
    return {
      quote: {
        subtotalSantim: input.subtotalSantim.toString(),
        discountSantim: discountSantim.toString(),
        baseAmountSantim: baseAmountSantim.toString(),
        taxSantim: taxSantim.toString(),
        platformFeeSantim: "0",
        providerFeeSantim: "0",
        feeAmountSantim: "0",
        tipAmountSantim: effectiveTip.toString(),
        totalPayableSantim: totalPayable.toString(),
        appliedScope: "NONE",
        commissionRuleId: null,
        chargedTo: "CUSTOMER",
      },
      subtotalSantim: input.subtotalSantim,
      discountSantim,
      baseAmountSantim,
      taxSantim,
      platformFeeSantim: 0n,
      providerFeeSantim: 0n,
      feeAmountSantim: 0n,
      tipAmountSantim: effectiveTip,
      totalPayableSantim: totalPayable,
      appliedScope: CommissionTierScope.GLOBAL,
      feeType: CommissionFeeType.FIXED,
      commissionRuleId: null,
      ruleSummaryJson: {
        providerCode: input.providerCode,
        noActiveRuleMatched: true,
        taxRateBps: merchant.taxRateBps,
      },
    };
  }

  let platformFee = 0n;
  let providerFee = 0n;

  if (
    rule.feeType === CommissionFeeType.PERCENTAGE ||
    rule.feeType === CommissionFeeType.HYBRID
  ) {
    platformFee += roundHalfUpBps(baseAmountSantim, rule.platformPercentageBps);
    providerFee += roundHalfUpBps(baseAmountSantim, rule.providerPercentageBps);
  }
  if (rule.feeType === CommissionFeeType.FIXED || rule.feeType === CommissionFeeType.HYBRID) {
    platformFee += rule.platformFixedSantim;
    providerFee += rule.providerFixedSantim;
  }

  let totalFee = platformFee + providerFee;
  if (totalFee < rule.minTotalFeeSantim) {
    platformFee += rule.minTotalFeeSantim - totalFee;
    totalFee = rule.minTotalFeeSantim;
  }
  if (rule.maxTotalFeeSantim !== null && totalFee > rule.maxTotalFeeSantim) {
    totalFee = rule.maxTotalFeeSantim;
    if (providerFee >= totalFee) {
      providerFee = totalFee;
      platformFee = 0n;
    } else {
      platformFee = totalFee - providerFee;
    }
  }

  const totalPayable = baseAmountSantim + taxSantim + totalFee + effectiveTip;

  return {
    quote: {
      subtotalSantim: input.subtotalSantim.toString(),
      discountSantim: discountSantim.toString(),
      baseAmountSantim: baseAmountSantim.toString(),
      taxSantim: taxSantim.toString(),
      platformFeeSantim: platformFee.toString(),
      providerFeeSantim: providerFee.toString(),
      feeAmountSantim: totalFee.toString(),
      tipAmountSantim: effectiveTip.toString(),
      totalPayableSantim: totalPayable.toString(),
      appliedScope: rule.scope,
      commissionRuleId: rule.id,
      chargedTo: "CUSTOMER",
    },
    subtotalSantim: input.subtotalSantim,
    discountSantim,
    baseAmountSantim,
    taxSantim,
    platformFeeSantim: platformFee,
    providerFeeSantim: providerFee,
    feeAmountSantim: totalFee,
    tipAmountSantim: effectiveTip,
    totalPayableSantim: totalPayable,
    appliedScope: rule.scope,
    feeType: rule.feeType,
    commissionRuleId: rule.id,
    ruleSummaryJson: {
      ruleId: rule.id,
      scope: rule.scope,
      feeType: rule.feeType,
      providerCode: input.providerCode,
      platformPercentageBps: rule.platformPercentageBps,
      platformFixedSantim: rule.platformFixedSantim.toString(),
      providerPercentageBps: rule.providerPercentageBps,
      providerFixedSantim: rule.providerFixedSantim.toString(),
      minTotalFeeSantim: rule.minTotalFeeSantim.toString(),
      maxTotalFeeSantim: rule.maxTotalFeeSantim?.toString() ?? null,
      taxRateBps: merchant.taxRateBps,
    },
  };
}

export async function calculateOrderQuote(input: {
  merchantId: string;
  branchId: string;
  providerCode: ProviderCode;
  baseAmountSantim: bigint;
  tipAmountSantim: bigint;
  discountSantim?: bigint;
}): Promise<QuoteCalculation> {
  const result = await calculateFullOrderPricing({
    merchantId: input.merchantId,
    branchId: input.branchId,
    providerCode: input.providerCode,
    subtotalSantim: input.baseAmountSantim + (input.discountSantim ?? 0n),
    discountSantim: input.discountSantim ?? 0n,
    tipAmountSantim: input.tipAmountSantim,
  });
  return result.quote;
}
