import type {
  LedgerAccountType,
  LedgerDirection,
  LedgerJournalType,
  ProviderCode,
} from "../../generated/prisma/enums.js";

export interface LedgerLineInput {
  ledgerAccountId: string;
  direction: LedgerDirection;
  amountSantim: bigint;
}

export interface PostJournalInput {
  journalType: LedgerJournalType;
  idempotencyKey: string;
  description: string;
  merchantId?: string | null;
  orderId?: string | null;
  paymentAttemptId?: string | null;
  withdrawalId?: string | null;
  refundId?: string | null;
  settlementId?: string | null;
  reversedJournalId?: string | null;
  createdByUserId?: string | null;
  lines: LedgerLineInput[];
}

export interface PostedLedgerEntryDto {
  id: string;
  ledgerAccountId: string;
  direction: LedgerDirection;
  amountSantim: string;
  createdAt: Date;
}

export interface PostedJournalResult {
  id: string;
  journalRef: string;
  journalType: LedgerJournalType;
  idempotencyKey: string;
  merchantId: string | null;
  reversedJournalId: string | null;
  currency: string;
  description: string;
  postedAt: Date;
  entries: PostedLedgerEntryDto[];
}

export interface AccountBalanceResult {
  ledgerAccountId: string;
  scopeKey: string;
  accountType: LedgerAccountType;
  normalBalance: "DEBIT" | "CREDIT";
  currency: string;
  totalDebitSantim: string;
  totalCreditSantim: string;
  balanceSantim: string;
}

export interface ConfirmedDigitalSaleInput {
  idempotencyKey: string;
  merchantId: string;
  cashierUserId: string;
  providerCode: ProviderCode;
  orderId?: string | null;
  paymentAttemptId?: string | null;
  baseAmountSantim: bigint;
  tipAmountSantim: bigint;
  platformFeeSantim: bigint;
  providerFeeSantim: bigint;
  createdByUserId?: string | null;
  description?: string;
}
