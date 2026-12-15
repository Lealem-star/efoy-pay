import { describe, expect, it } from "vitest";
import {
  CommissionFeeType,
  CommissionTierScope,
  ProviderCode,
} from "../src/generated/prisma/enums.js";
import {
  calculateFullOrderPricing,
  roundHalfUpBps,
} from "../src/modules/pricing/pricing.service.js";
import { AppError } from "../src/utils/appError.js";

function makeFakePricingDb(options: {
  tippingEnabled?: boolean;
  taxRateBps?: number;
  maxDiscountBps?: number;
  providerActive?: boolean;
  rules?: Array<{
    id: string;
    scope: CommissionTierScope;
    feeType: CommissionFeeType;
    platformPercentageBps: number;
    platformFixedSantim: bigint;
    providerPercentageBps: number;
    providerFixedSantim: bigint;
    minTotalFeeSantim: bigint;
    maxTotalFeeSantim: bigint | null;
    effectiveFrom?: Date;
  }>;
}) {
  return {
    merchant: {
      findUnique: async () => ({
        id: "m-unit-1",
        industryId: "ind-1",
        tippingEnabled: options.tippingEnabled ?? true,
        taxRateBps: options.taxRateBps ?? 1500,
        maxDiscountBps: options.maxDiscountBps ?? 2000,
      }),
    },
    paymentProvider: {
      findUnique: async ({ where }: { where: { code: ProviderCode } }) => ({
        id: `prov-${where.code}`,
        code: where.code,
        isActive: options.providerActive ?? true,
      }),
    },
    commissionRule: {
      findMany: async () =>
        (options.rules ?? []).map((r) => ({
          ...r,
          effectiveFrom: r.effectiveFrom ?? new Date("2026-01-01T00:00:00Z"),
        })),
    },
  } as unknown as Parameters<typeof calculateFullOrderPricing>[1];
}

describe("Order Pricing Engine (BigInt Santim Unit Tests)", () => {
  it("rounds basis points half-up accurately with zero floating-point math", () => {
    expect(roundHalfUpBps(10000n, 1500)).toBe(1500n);
    expect(roundHalfUpBps(100n, 25)).toBe(0n); // 0.25 -> 0
    expect(roundHalfUpBps(200n, 25)).toBe(1n); // 0.50 -> 1 (half-up)
    expect(roundHalfUpBps(1010n, 50)).toBe(5n); // 5.05 -> 5
    expect(roundHalfUpBps(10000n, 0)).toBe(0n);
    expect(roundHalfUpBps(0n, 1500)).toBe(0n);
  });

  it("calculates tax and commission strictly on discounted baseAmount (tax & tip excluded from fee base)", async () => {
    const dbNoTax = makeFakePricingDb({
      taxRateBps: 0,
      maxDiscountBps: 2000,
      tippingEnabled: true,
      rules: [
        {
          id: "rule-merch",
          scope: CommissionTierScope.MERCHANT,
          feeType: CommissionFeeType.HYBRID,
          platformPercentageBps: 100, // 1.00%
          platformFixedSantim: 50n,
          providerPercentageBps: 50, // 0.50%
          providerFixedSantim: 25n,
          minTotalFeeSantim: 0n,
          maxTotalFeeSantim: null,
        },
      ],
    });
    const dbWithTax = makeFakePricingDb({
      taxRateBps: 1500, // 15% VAT
      maxDiscountBps: 2000,
      tippingEnabled: true,
      rules: [
        {
          id: "rule-merch",
          scope: CommissionTierScope.MERCHANT,
          feeType: CommissionFeeType.HYBRID,
          platformPercentageBps: 100,
          platformFixedSantim: 50n,
          providerPercentageBps: 50,
          providerFixedSantim: 25n,
          minTotalFeeSantim: 0n,
          maxTotalFeeSantim: null,
        },
      ],
    });

    const resNoTax = await calculateFullOrderPricing(
      {
        merchantId: "m-unit-1",
        branchId: "b-1",
        providerCode: ProviderCode.TELEBIRR,
        subtotalSantim: 10000n,
        discountSantim: 2000n, // base = 8000n
        tipAmountSantim: 1500n,
      },
      dbNoTax
    );
    const resWithTax = await calculateFullOrderPricing(
      {
        merchantId: "m-unit-1",
        branchId: "b-1",
        providerCode: ProviderCode.TELEBIRR,
        subtotalSantim: 10000n,
        discountSantim: 2000n, // base = 8000n
        tipAmountSantim: 1500n,
      },
      dbWithTax
    );

    // Base = 8000; Platform = 80 + 50 = 130; Provider = 40 + 25 = 65; Total fee = 195
    expect(resWithTax.baseAmountSantim).toBe(8000n);
    expect(resWithTax.taxSantim).toBe(1200n); // 15% of 8000
    expect(resWithTax.platformFeeSantim).toBe(130n);
    expect(resWithTax.providerFeeSantim).toBe(65n);
    expect(resWithTax.feeAmountSantim).toBe(195n);
    expect(resWithTax.tipAmountSantim).toBe(1500n);
    expect(resWithTax.totalPayableSantim).toBe(8000n + 1200n + 195n + 1500n);

    // Fees MUST remain invariant regardless of tax rate
    expect(resWithTax.feeAmountSantim).toBe(resNoTax.feeAmountSantim);
  });

  it("enforces commission hierarchy BRANCH_OVERRIDE > MERCHANT > INDUSTRY > GLOBAL", async () => {
    const db = makeFakePricingDb({
      rules: [
        {
          id: "rule-global",
          scope: CommissionTierScope.GLOBAL,
          feeType: CommissionFeeType.FIXED,
          platformPercentageBps: 0,
          platformFixedSantim: 500n,
          providerPercentageBps: 0,
          providerFixedSantim: 0n,
          minTotalFeeSantim: 0n,
          maxTotalFeeSantim: null,
        },
        {
          id: "rule-industry",
          scope: CommissionTierScope.INDUSTRY,
          feeType: CommissionFeeType.FIXED,
          platformPercentageBps: 0,
          platformFixedSantim: 400n,
          providerPercentageBps: 0,
          providerFixedSantim: 0n,
          minTotalFeeSantim: 0n,
          maxTotalFeeSantim: null,
        },
        {
          id: "rule-merchant",
          scope: CommissionTierScope.MERCHANT,
          feeType: CommissionFeeType.FIXED,
          platformPercentageBps: 0,
          platformFixedSantim: 300n,
          providerPercentageBps: 0,
          providerFixedSantim: 0n,
          minTotalFeeSantim: 0n,
          maxTotalFeeSantim: null,
        },
        {
          id: "rule-branch",
          scope: CommissionTierScope.BRANCH_OVERRIDE,
          feeType: CommissionFeeType.FIXED,
          platformPercentageBps: 0,
          platformFixedSantim: 100n,
          providerPercentageBps: 0,
          providerFixedSantim: 0n,
          minTotalFeeSantim: 0n,
          maxTotalFeeSantim: null,
        },
      ],
    });

    const result = await calculateFullOrderPricing(
      {
        merchantId: "m-unit-1",
        branchId: "b-1",
        providerCode: ProviderCode.TELEBIRR,
        subtotalSantim: 10000n,
      },
      db
    );

    expect(result.appliedScope).toBe(CommissionTierScope.BRANCH_OVERRIDE);
    expect(result.commissionRuleId).toBe("rule-branch");
    expect(result.feeAmountSantim).toBe(100n);
  });

  it("applies minTotalFeeSantim and maxTotalFeeSantim caps while preserving providerFee precedence", async () => {
    const db = makeFakePricingDb({
      taxRateBps: 0,
      rules: [
        {
          id: "rule-capped",
          scope: CommissionTierScope.GLOBAL,
          feeType: CommissionFeeType.PERCENTAGE,
          platformPercentageBps: 200, // 2%
          platformFixedSantim: 0n,
          providerPercentageBps: 100, // 1%
          providerFixedSantim: 0n,
          minTotalFeeSantim: 500n,
          maxTotalFeeSantim: 1500n,
        },
      ],
    });

    // Small order: 3% of 5000 = 150 -> bumped to min 500 (provider = 50, platform = 450)
    const minResult = await calculateFullOrderPricing(
      {
        merchantId: "m-unit-1",
        branchId: "b-1",
        providerCode: ProviderCode.CBE_BIRR,
        subtotalSantim: 5000n,
      },
      db
    );
    expect(minResult.feeAmountSantim).toBe(500n);
    expect(minResult.providerFeeSantim).toBe(50n);
    expect(minResult.platformFeeSantim).toBe(450n);

    // Large order: 3% of 100000 = 3000 -> capped at max 1500 (provider 1000, platform 500)
    const maxResult = await calculateFullOrderPricing(
      {
        merchantId: "m-unit-1",
        branchId: "b-1",
        providerCode: ProviderCode.CBE_BIRR,
        subtotalSantim: 100000n,
      },
      db
    );
    expect(maxResult.feeAmountSantim).toBe(1500n);
    expect(maxResult.providerFeeSantim).toBe(1000n);
    expect(maxResult.platformFeeSantim).toBe(500n);
  });

  it("exempts CASH sales from fees and tips while retaining tax", async () => {
    const db = makeFakePricingDb({ taxRateBps: 1500, tippingEnabled: true });
    const res = await calculateFullOrderPricing(
      {
        merchantId: "m-unit-1",
        branchId: "b-1",
        providerCode: ProviderCode.CASH,
        subtotalSantim: 10000n,
        tipAmountSantim: 500n, // ignored for CASH
      },
      db
    );

    expect(res.feeAmountSantim).toBe(0n);
    expect(res.tipAmountSantim).toBe(0n);
    expect(res.taxSantim).toBe(1500n);
    expect(res.totalPayableSantim).toBe(11500n);
    expect(res.quote.appliedScope).toBe("NONE");
  });

  it("rejects discounts exceeding maxDiscountBps and invalid amounts", async () => {
    const db = makeFakePricingDb({ maxDiscountBps: 1000 }); // 10% max

    await expect(
      calculateFullOrderPricing(
        {
          merchantId: "m-unit-1",
          branchId: "b-1",
          providerCode: ProviderCode.CASH,
          subtotalSantim: 10000n,
          discountSantim: 1001n, // > 10%
        },
        db
      )
    ).rejects.toMatchObject({ code: "DISCOUNT_NOT_PERMITTED" });

    await expect(
      calculateFullOrderPricing(
        {
          merchantId: "m-unit-1",
          branchId: "b-1",
          providerCode: ProviderCode.CASH,
          subtotalSantim: 0n,
        },
        db
      )
    ).rejects.toThrow(/greater than 0/i);

    await expect(
      calculateFullOrderPricing(
        {
          merchantId: "m-unit-1",
          branchId: "b-1",
          providerCode: ProviderCode.CASH,
          subtotalSantim: 1000n,
          tipAmountSantim: -5n,
        },
        db
      )
    ).rejects.toThrow(/negative/i);
  });
});
