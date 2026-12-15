import crypto from "node:crypto";
import { getPrismaClient } from "../../config/prisma.js";
import {
  type LedgerAccountType,
  LedgerDirection,
  LedgerJournalType,
  Prisma,
  type ProviderCode,
} from "../../generated/prisma/client.js";
import { AppError } from "../../utils/appError.js";
import {
  assertPositiveSantim,
  computeNormalBalanceSantim,
  getNormalBalance,
  scopeKeys,
} from "./chartOfAccounts.js";
import type {
  AccountBalanceResult,
  PostedJournalResult,
  PostJournalInput,
} from "./ledger.types.js";

export type LedgerTx = Prisma.TransactionClient;

function requirePrisma() {
  const prisma = getPrismaClient();
  if (!prisma) {
    throw new AppError("Database is not configured", 503, "DATABASE_UNAVAILABLE");
  }
  return prisma;
}

function generateJournalRef(): string {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `JRN-${ts}-${rand}`;
}

function isUniqueConstraintError(err: unknown): string | null {
  if (typeof err === "object" && err !== null && "code" in err && (err as { code: unknown }).code === "P2002") {
    const meta = (err as { meta?: { target?: unknown } }).meta;
    if (Array.isArray(meta?.target)) return meta.target.join(",");
    if (typeof meta?.target === "string") return meta.target;
    return "unique";
  }
  return null;
}

async function runInTx<T>(
  externalTx: LedgerTx | undefined,
  fn: (tx: LedgerTx) => Promise<T>,
  isolationLevel?: Prisma.TransactionIsolationLevel
): Promise<T> {
  if (externalTx) {
    return fn(externalTx);
  }
  const prisma = requirePrisma();
  return prisma.$transaction((tx) => fn(tx), isolationLevel ? { isolationLevel } : undefined);
}

export async function getOrCreateLedgerAccount(
  params: {
    scopeKey: string;
    accountType: LedgerAccountType;
    merchantId?: string | null;
    userId?: string | null;
    paymentProviderId?: string | null;
    currency?: string;
  },
  externalTx?: LedgerTx
) {
  return runInTx(externalTx, async (tx) => {
    return tx.ledgerAccount.upsert({
      where: { scopeKey: params.scopeKey },
      update: {},
      create: {
        scopeKey: params.scopeKey,
        accountType: params.accountType,
        merchantId: params.merchantId ?? null,
        userId: params.userId ?? null,
        paymentProviderId: params.paymentProviderId ?? null,
        currency: params.currency ?? "ETB",
      },
    });
  });
}

export async function resolveProviderAccountId(
  accountType: LedgerAccountType,
  providerCode: ProviderCode,
  externalTx?: LedgerTx
): Promise<string> {
  return runInTx(externalTx, async (tx) => {
    const provider = await tx.paymentProvider.findUnique({
      where: { code: providerCode },
      select: { id: true },
    });
    if (!provider) {
      throw new AppError(`Payment provider ${providerCode} not found`, 404, "NOT_FOUND");
    }

    const account = await getOrCreateLedgerAccount(
      {
        scopeKey: scopeKeys.provider(accountType, providerCode),
        accountType,
        paymentProviderId: provider.id,
      },
      tx
    );
    return account.id;
  });
}

export async function lockLedgerAccountForUpdate(tx: LedgerTx, ledgerAccountId: string): Promise<void> {
  const rows = await tx.$queryRaw<Array<{ id: string }>>`
    SELECT id FROM LedgerAccount WHERE id = ${ledgerAccountId} FOR UPDATE
  `;
  if (!rows || rows.length === 0) {
    throw new AppError("Ledger account not found", 404, "NOT_FOUND");
  }
}

export async function getAccountBalance(
  ledgerAccountId: string,
  externalTx?: LedgerTx
): Promise<AccountBalanceResult> {
  const db = externalTx ?? requirePrisma();
  const account = await db.ledgerAccount.findUnique({
    where: { id: ledgerAccountId },
    select: { id: true, scopeKey: true, accountType: true, currency: true },
  });
  if (!account) {
    throw new AppError("Ledger account not found", 404, "NOT_FOUND");
  }

  const grouped = await db.ledgerEntry.groupBy({
    by: ["direction"],
    where: { ledgerAccountId },
    _sum: { amountSantim: true },
  });

  let totalDebit = 0n;
  let totalCredit = 0n;

  for (const row of grouped) {
    const sum = row._sum.amountSantim ?? 0n;
    if (row.direction === LedgerDirection.DEBIT) {
      totalDebit = sum;
    } else if (row.direction === LedgerDirection.CREDIT) {
      totalCredit = sum;
    }
  }

  const balance = computeNormalBalanceSantim(account.accountType, totalDebit, totalCredit);

  return {
    ledgerAccountId: account.id,
    scopeKey: account.scopeKey,
    accountType: account.accountType,
    normalBalance: getNormalBalance(account.accountType),
    currency: account.currency,
    totalDebitSantim: totalDebit.toString(),
    totalCreditSantim: totalCredit.toString(),
    balanceSantim: balance.toString(),
  };
}

export async function getMerchantProceedsBalance(
  merchantId: string,
  externalTx?: LedgerTx
): Promise<AccountBalanceResult> {
  const db = externalTx ?? requirePrisma();
  const account = await db.ledgerAccount.findUnique({
    where: { scopeKey: scopeKeys.merchantProceeds(merchantId) },
    select: { id: true },
  });
  if (!account) {
    throw new AppError("Merchant proceeds ledger account not found", 404, "NOT_FOUND");
  }
  return getAccountBalance(account.id, externalTx);
}

export async function getCashierTipsBalance(
  merchantId: string,
  cashierUserId: string,
  externalTx?: LedgerTx
): Promise<AccountBalanceResult> {
  const db = externalTx ?? requirePrisma();
  const account = await db.ledgerAccount.findUnique({
    where: { scopeKey: scopeKeys.cashierTips(merchantId, cashierUserId) },
    select: { id: true },
  });
  if (!account) {
    throw new AppError("Cashier tips ledger account not found", 404, "NOT_FOUND");
  }
  return getAccountBalance(account.id, externalTx);
}

export async function getCashClearingBalance(
  merchantId: string,
  externalTx?: LedgerTx
): Promise<AccountBalanceResult> {
  const db = externalTx ?? requirePrisma();
  const account = await db.ledgerAccount.findUnique({
    where: { scopeKey: scopeKeys.cashClearing(merchantId) },
    select: { id: true },
  });
  if (!account) {
    throw new AppError("Cash clearing ledger account not found", 404, "NOT_FOUND");
  }
  return getAccountBalance(account.id, externalTx);
}

/**
 * Validates and atomically posts an immutable double-entry LedgerJournal.
 * Enforces:
 * - >= 2 lines
 * - Positive BigInt santim amounts
 * - Total Debits === Total Credits
 * - Tenant isolation across referenced LedgerAccounts
 * - Unique idempotencyKey
 */
export async function postBalancedJournal(
  input: PostJournalInput,
  externalTx?: LedgerTx
): Promise<PostedJournalResult> {
  if (!input.idempotencyKey || input.idempotencyKey.trim().length === 0) {
    throw new AppError("idempotencyKey is required", 400, "VALIDATION_ERROR");
  }
  if (!input.description || input.description.trim().length === 0) {
    throw new AppError("description is required", 400, "VALIDATION_ERROR");
  }
  if (!Array.isArray(input.lines) || input.lines.length < 2) {
    throw new AppError("A journal requires at least 2 ledger entries", 400, "UNBALANCED_JOURNAL");
  }

  let totalDebit = 0n;
  let totalCredit = 0n;

  for (const line of input.lines) {
    assertPositiveSantim(line.amountSantim, "line.amountSantim");
    if (line.direction === LedgerDirection.DEBIT) {
      totalDebit += line.amountSantim;
    } else if (line.direction === LedgerDirection.CREDIT) {
      totalCredit += line.amountSantim;
    } else {
      throw new AppError("Invalid ledger entry direction", 400, "VALIDATION_ERROR");
    }
  }

  if (totalDebit !== totalCredit) {
    throw new AppError(
      `Unbalanced journal: total debits (${totalDebit}) do not equal total credits (${totalCredit})`,
      400,
      "UNBALANCED_JOURNAL"
    );
  }

  return runInTx(externalTx, async (tx) => {
    const uniqueAccountIds = [...new Set(input.lines.map((l) => l.ledgerAccountId))];
    const accounts = await tx.ledgerAccount.findMany({
      where: { id: { in: uniqueAccountIds } },
      select: { id: true, merchantId: true },
    });

    if (accounts.length !== uniqueAccountIds.length) {
      throw new AppError("One or more ledger accounts do not exist", 404, "NOT_FOUND");
    }

    // Enforce strict tenant isolation: a merchant-scoped journal cannot touch another merchant's account
    if (input.merchantId) {
      for (const acc of accounts) {
        if (acc.merchantId !== null && acc.merchantId !== input.merchantId) {
          throw new AppError(
            "Cross-merchant ledger account access forbidden",
            403,
            "TENANT_MISMATCH"
          );
        }
      }
    }

    try {
      const created = await tx.ledgerJournal.create({
        data: {
          journalRef: generateJournalRef(),
          journalType: input.journalType,
          merchantId: input.merchantId ?? null,
          orderId: input.orderId ?? null,
          paymentAttemptId: input.paymentAttemptId ?? null,
          withdrawalId: input.withdrawalId ?? null,
          refundId: input.refundId ?? null,
          settlementId: input.settlementId ?? null,
          reversedJournalId: input.reversedJournalId ?? null,
          createdByUserId: input.createdByUserId ?? null,
          idempotencyKey: input.idempotencyKey.trim(),
          currency: "ETB",
          description: input.description.trim().slice(0, 255),
          entries: {
            create: input.lines.map((line) => ({
              ledgerAccountId: line.ledgerAccountId,
              direction: line.direction,
              amountSantim: line.amountSantim,
            })),
          },
        },
        include: {
          entries: true,
        },
      });

      return {
        id: created.id,
        journalRef: created.journalRef,
        journalType: created.journalType,
        idempotencyKey: created.idempotencyKey,
        merchantId: created.merchantId,
        reversedJournalId: created.reversedJournalId,
        currency: created.currency,
        description: created.description,
        postedAt: created.postedAt,
        entries: created.entries.map((e) => ({
          id: e.id,
          ledgerAccountId: e.ledgerAccountId,
          direction: e.direction,
          amountSantim: e.amountSantim.toString(),
          createdAt: e.createdAt,
        })),
      };
    } catch (err) {
      const target = isUniqueConstraintError(err);
      if (target) {
        if (target.includes("reversedJournalId")) {
          throw new AppError("Journal has already been reversed", 409, "ALREADY_REVERSED");
        }
        throw new AppError(
          "Duplicate journal posting prevented by idempotencyKey",
          409,
          "IDEMPOTENCY_CONFLICT"
        );
      }
      throw err;
    }
  });
}

/**
 * Atomically posts a full reversing journal for an existing immutable LedgerJournal.
 * Enforces single-reversal per original journal via reversedJournalId @unique constraint.
 */
export async function reverseJournal(
  input: {
    originalJournalId: string;
    idempotencyKey: string;
    reason: string;
    journalType?: LedgerJournalType;
    createdByUserId?: string | null;
  },
  externalTx?: LedgerTx
): Promise<PostedJournalResult> {
  return runInTx(
    externalTx,
    async (tx) => {
    const locked = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM LedgerJournal WHERE id = ${input.originalJournalId} FOR UPDATE
    `;
    if (!locked || locked.length === 0) {
      throw new AppError("Original ledger journal not found", 404, "NOT_FOUND");
    }

    const original = await tx.ledgerJournal.findUnique({
      where: { id: input.originalJournalId },
      include: {
        entries: true,
        reversingJournal: { select: { id: true } },
      },
    });
    if (!original) {
      throw new AppError("Original ledger journal not found", 404, "NOT_FOUND");
    }

    if (original.reversingJournal) {
      throw new AppError("Original journal has already been reversed", 409, "ALREADY_REVERSED");
    }

    return postBalancedJournal(
      {
        journalType: input.journalType ?? LedgerJournalType.REVERSAL,
        idempotencyKey: input.idempotencyKey,
        description: `Reversal of ${original.journalRef}: ${input.reason}`,
        merchantId: original.merchantId,
        orderId: original.orderId,
        paymentAttemptId: original.paymentAttemptId,
        withdrawalId: original.withdrawalId,
        refundId: original.refundId,
        settlementId: original.settlementId,
        reversedJournalId: original.id,
        createdByUserId: input.createdByUserId ?? null,
        lines: original.entries.map((entry) => ({
          ledgerAccountId: entry.ledgerAccountId,
          direction:
            entry.direction === LedgerDirection.DEBIT
              ? LedgerDirection.CREDIT
              : LedgerDirection.DEBIT,
          amountSantim: entry.amountSantim,
        })),
      },
      tx
    );
  },
  Prisma.TransactionIsolationLevel.ReadCommitted
  );
}
