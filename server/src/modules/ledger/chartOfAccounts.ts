import { LedgerAccountType, LedgerDirection, ProviderCode } from "../../generated/prisma/enums.js";
import { AppError } from "../../utils/appError.js";

export type NormalBalance = "DEBIT" | "CREDIT";

export interface AccountCategorySpec {
  accountType: LedgerAccountType;
  category: "ASSET" | "LIABILITY" | "REVENUE" | "CLEARING";
  normalBalance: NormalBalance;
  withdrawable: boolean;
  description: string;
}

/**
 * Authoritative Chart of Accounts normal-balance definitions.
 * Asset & cash/provider receivable accounts carry a DEBIT normal balance (DR - CR).
 * Liability, revenue, hold, and clearing payable accounts carry a CREDIT normal balance (CR - DR).
 */
export const CHART_OF_ACCOUNTS: Record<LedgerAccountType, AccountCategorySpec> = {
  [LedgerAccountType.PROVIDER_CLEARING]: {
    accountType: LedgerAccountType.PROVIDER_CLEARING,
    category: "ASSET",
    normalBalance: LedgerDirection.DEBIT,
    withdrawable: false,
    description:
      "Gross digital payment receivable owed by AddisPay / provider rail (does not represent settled bank cash).",
  },
  [LedgerAccountType.SETTLEMENT_BANK_CLEARING]: {
    accountType: LedgerAccountType.SETTLEMENT_BANK_CLEARING,
    category: "ASSET",
    normalBalance: LedgerDirection.DEBIT,
    withdrawable: false,
    description: "Settled net funds received from AddisPay into Efoy Pay settlement bank account.",
  },
  [LedgerAccountType.CASH_CLEARING]: {
    accountType: LedgerAccountType.CASH_CLEARING,
    category: "ASSET",
    normalBalance: LedgerDirection.DEBIT,
    withdrawable: false,
    description:
      "Branch physical cash tracking account, strictly isolated from digital withdrawable proceeds.",
  },
  [LedgerAccountType.CASH_SALES_OFFSET]: {
    accountType: LedgerAccountType.CASH_SALES_OFFSET,
    category: "CLEARING",
    normalBalance: LedgerDirection.CREDIT,
    withdrawable: false,
    description:
      "Non-withdrawable control offset account balancing physical CASH_CLEARING entries.",
  },
  [LedgerAccountType.MERCHANT_PROCEEDS]: {
    accountType: LedgerAccountType.MERCHANT_PROCEEDS,
    category: "LIABILITY",
    normalBalance: LedgerDirection.CREDIT,
    withdrawable: true,
    description: "Merchant eligible digital sales proceeds (100% of base order amount, excluding customer-paid fees and cashier tips).",
  },
  [LedgerAccountType.CASHIER_TIPS]: {
    accountType: LedgerAccountType.CASHIER_TIPS,
    category: "LIABILITY",
    normalBalance: LedgerDirection.CREDIT,
    withdrawable: true,
    description: "Cashier-owned digital tips, strictly segregated from merchant revenue.",
  },
  [LedgerAccountType.PLATFORM_FEE_REVENUE]: {
    accountType: LedgerAccountType.PLATFORM_FEE_REVENUE,
    category: "REVENUE",
    normalBalance: LedgerDirection.CREDIT,
    withdrawable: false,
    description: "Efoy Pay platform commission recognized on confirmed digital payments.",
  },
  [LedgerAccountType.PROVIDER_FEE_PAYABLE]: {
    accountType: LedgerAccountType.PROVIDER_FEE_PAYABLE,
    category: "LIABILITY",
    normalBalance: LedgerDirection.CREDIT,
    withdrawable: false,
    description: "Upstream provider / AddisPay fee payable or retained at settlement.",
  },
  [LedgerAccountType.PAYOUT_HOLD_CLEARING]: {
    accountType: LedgerAccountType.PAYOUT_HOLD_CLEARING,
    category: "CLEARING",
    normalBalance: LedgerDirection.CREDIT,
    withdrawable: false,
    description: "Escrow clearing account holding funds reserved for in-flight withdrawals.",
  },
  [LedgerAccountType.DISBURSEMENT_CLEARING]: {
    accountType: LedgerAccountType.DISBURSEMENT_CLEARING,
    category: "CLEARING",
    normalBalance: LedgerDirection.CREDIT,
    withdrawable: false,
    description: "Outbound payout clearing account for completed withdrawals.",
  },
  [LedgerAccountType.REFUND_CLEARING]: {
    accountType: LedgerAccountType.REFUND_CLEARING,
    category: "CLEARING",
    normalBalance: LedgerDirection.CREDIT,
    withdrawable: false,
    description: "Clearing account for customer refunds pending/completed against provider.",
  },
};

export function getNormalBalance(accountType: LedgerAccountType): NormalBalance {
  return CHART_OF_ACCOUNTS[accountType].normalBalance;
}

export function computeNormalBalanceSantim(
  accountType: LedgerAccountType,
  totalDebitSantim: bigint,
  totalCreditSantim: bigint
): bigint {
  const normal = getNormalBalance(accountType);
  return normal === LedgerDirection.DEBIT
    ? totalDebitSantim - totalCreditSantim
    : totalCreditSantim - totalDebitSantim;
}

export function assertPositiveSantim(value: unknown, fieldName: string): asserts value is bigint {
  if (typeof value !== "bigint" || value <= 0n) {
    throw new AppError(
      `${fieldName} must be a positive integer BigInt in santim`,
      400,
      "INVALID_LEDGER_AMOUNT"
    );
  }
}

export function assertNonNegativeSantim(value: unknown, fieldName: string): asserts value is bigint {
  if (typeof value !== "bigint" || value < 0n) {
    throw new AppError(
      `${fieldName} must be a non-negative integer BigInt in santim`,
      400,
      "INVALID_LEDGER_AMOUNT"
    );
  }
}

export const scopeKeys = {
  merchantProceeds: (merchantId: string) => `MERCHANT_PROCEEDS:${merchantId}:ETB`,
  cashierTips: (merchantId: string, userId: string) => `CASHIER_TIPS:${merchantId}:${userId}:ETB`,
  cashClearing: (merchantId?: string) =>
    merchantId ? `CASH_CLEARING:${merchantId}:ETB` : "CASH_CLEARING:GLOBAL:ETB",
  cashSalesOffset: (merchantId?: string) =>
    merchantId ? `CASH_SALES_OFFSET:${merchantId}:ETB` : "CASH_SALES_OFFSET:GLOBAL:ETB",
  global: (accountType: LedgerAccountType) => `${accountType}:GLOBAL:ETB`,
  provider: (accountType: LedgerAccountType, providerCode: ProviderCode) =>
    `${accountType}:PROVIDER:${providerCode}:ETB`,
};
