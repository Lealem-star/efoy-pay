import { getPrismaClient } from "../../config/prisma.js";
import {
  LedgerAccountType,
  LedgerDirection,
  LedgerJournalType,
  Prisma,
  ProviderCode,
  WalletType,
} from "../../generated/prisma/client.js";
import { AppError } from "../../utils/appError.js";
import { writeAuditLog } from "../../utils/audit.js";
import {
  assertNonNegativeSantim,
  assertPositiveSantim,
  scopeKeys,
} from "./chartOfAccounts.js";
import {
  getAccountBalance,
  getOrCreateLedgerAccount,
  type LedgerTx,
  lockLedgerAccountForUpdate,
  postBalancedJournal,
  resolveProviderAccountId,
  reverseJournal,
} from "./ledger.service.js";
import type {
  ConfirmedDigitalSaleInput,
  LedgerLineInput,
  PostedJournalResult,
} from "./ledger.types.js";

function requirePrisma() {
  const prisma = getPrismaClient();
  if (!prisma) {
    throw new AppError("Database is not configured", 503, "DATABASE_UNAVAILABLE");
  }
  return prisma;
}

async function runInTx<T>(
  externalTx: LedgerTx | undefined,
  fn: (tx: LedgerTx) => Promise<T>,
  isolationLevel?: Prisma.TransactionIsolationLevel
): Promise<T> {
  if (externalTx) {
    return fn(externalTx);
  }
  return requirePrisma().$transaction((tx) => fn(tx), isolationLevel ? { isolationLevel } : undefined);
}

function assertDigitalProvider(providerCode: ProviderCode): void {
  if (providerCode === ProviderCode.CASH) {
    throw new AppError(
      "Cash transactions cannot be posted to digital provider clearing or withdrawable proceeds",
      400,
      "INVALID_PROVIDER_FOR_LEDGER"
    );
  }
}

/**
 * Records a physical cash sale strictly in non-withdrawable CASH_CLEARING / CASH_SALES_OFFSET.
 * Never touches PROVIDER_CLEARING, MERCHANT_PROCEEDS, CASHIER_TIPS, or fee accounts.
 */
export async function postCashSaleJournal(
  input: {
    idempotencyKey: string;
    merchantId: string;
    orderId: string;
    paymentAttemptId: string;
    amountSantim: bigint;
    createdByUserId?: string | null;
    description?: string;
  },
  externalTx?: LedgerTx
): Promise<PostedJournalResult> {
  assertPositiveSantim(input.amountSantim, "amountSantim");

  return runInTx(externalTx, async (tx) => {
    const [cashClearingAcc, cashSalesOffsetAcc] = await Promise.all([
      getOrCreateLedgerAccount(
        {
          scopeKey: scopeKeys.cashClearing(input.merchantId),
          accountType: LedgerAccountType.CASH_CLEARING,
          merchantId: input.merchantId,
        },
        tx
      ),
      getOrCreateLedgerAccount(
        {
          scopeKey: scopeKeys.cashSalesOffset(input.merchantId),
          accountType: LedgerAccountType.CASH_SALES_OFFSET,
          merchantId: input.merchantId,
        },
        tx
      ),
    ]);

    return postBalancedJournal(
      {
        journalType: LedgerJournalType.CASH_SALE_RECORDED,
        idempotencyKey: input.idempotencyKey,
        description: input.description ?? "Cash sale recorded",
        merchantId: input.merchantId,
        orderId: input.orderId,
        paymentAttemptId: input.paymentAttemptId,
        createdByUserId: input.createdByUserId ?? null,
        lines: [
          {
            ledgerAccountId: cashClearingAcc.id,
            direction: LedgerDirection.DEBIT,
            amountSantim: input.amountSantim,
          },
          {
            ledgerAccountId: cashSalesOffsetAcc.id,
            direction: LedgerDirection.CREDIT,
            amountSantim: input.amountSantim,
          },
        ],
      },
      tx
    );
  });
}

/**
 * Credits merchant business proceeds (100% of base order amount) against PROVIDER_CLEARING.
 */
export async function postMerchantProceedsCredit(
  input: {
    idempotencyKey: string;
    merchantId: string;
    providerCode: ProviderCode;
    amountSantim: bigint;
    orderId?: string | null;
    paymentAttemptId?: string | null;
    createdByUserId?: string | null;
    description?: string;
  },
  externalTx?: LedgerTx
): Promise<PostedJournalResult> {
  assertDigitalProvider(input.providerCode);
  assertPositiveSantim(input.amountSantim, "amountSantim");

  return runInTx(externalTx, async (tx) => {
    const providerClearingId = await resolveProviderAccountId(
      LedgerAccountType.PROVIDER_CLEARING,
      input.providerCode,
      tx
    );
    const merchantProceedsAcc = await getOrCreateLedgerAccount(
      {
        scopeKey: scopeKeys.merchantProceeds(input.merchantId),
        accountType: LedgerAccountType.MERCHANT_PROCEEDS,
        merchantId: input.merchantId,
      },
      tx
    );

    return postBalancedJournal(
      {
        journalType: LedgerJournalType.PAYMENT_CONFIRMED,
        idempotencyKey: input.idempotencyKey,
        description: input.description ?? `Merchant proceeds credit (${input.providerCode})`,
        merchantId: input.merchantId,
        orderId: input.orderId ?? null,
        paymentAttemptId: input.paymentAttemptId ?? null,
        createdByUserId: input.createdByUserId ?? null,
        lines: [
          {
            ledgerAccountId: providerClearingId,
            direction: LedgerDirection.DEBIT,
            amountSantim: input.amountSantim,
          },
          {
            ledgerAccountId: merchantProceedsAcc.id,
            direction: LedgerDirection.CREDIT,
            amountSantim: input.amountSantim,
          },
        ],
      },
      tx
    );
  });
}

/**
 * Credits cashier-owned digital tips strictly into CASHIER_TIPS (never MERCHANT_PROCEEDS).
 */
export async function postCashierTipCredit(
  input: {
    idempotencyKey: string;
    merchantId: string;
    cashierUserId: string;
    providerCode: ProviderCode;
    amountSantim: bigint;
    orderId?: string | null;
    paymentAttemptId?: string | null;
    createdByUserId?: string | null;
    description?: string;
  },
  externalTx?: LedgerTx
): Promise<PostedJournalResult> {
  assertDigitalProvider(input.providerCode);
  assertPositiveSantim(input.amountSantim, "amountSantim");

  return runInTx(externalTx, async (tx) => {
    const cashier = await tx.user.findUnique({
      where: { id: input.cashierUserId },
      select: { id: true, merchantId: true },
    });
    if (!cashier || cashier.merchantId !== input.merchantId) {
      throw new AppError("Cashier does not belong to merchant", 403, "TENANT_MISMATCH");
    }

    const providerClearingId = await resolveProviderAccountId(
      LedgerAccountType.PROVIDER_CLEARING,
      input.providerCode,
      tx
    );
    const cashierTipAcc = await getOrCreateLedgerAccount(
      {
        scopeKey: scopeKeys.cashierTips(input.merchantId, input.cashierUserId),
        accountType: LedgerAccountType.CASHIER_TIPS,
        merchantId: input.merchantId,
        userId: input.cashierUserId,
      },
      tx
    );

    return postBalancedJournal(
      {
        journalType: LedgerJournalType.PAYMENT_CONFIRMED,
        idempotencyKey: input.idempotencyKey,
        description: input.description ?? `Cashier tip credit (${input.providerCode})`,
        merchantId: input.merchantId,
        orderId: input.orderId ?? null,
        paymentAttemptId: input.paymentAttemptId ?? null,
        createdByUserId: input.createdByUserId ?? null,
        lines: [
          {
            ledgerAccountId: providerClearingId,
            direction: LedgerDirection.DEBIT,
            amountSantim: input.amountSantim,
          },
          {
            ledgerAccountId: cashierTipAcc.id,
            direction: LedgerDirection.CREDIT,
            amountSantim: input.amountSantim,
          },
        ],
      },
      tx
    );
  });
}

/**
 * Recognizes Efoy Pay platform commission charged to customer (never deducted from merchant proceeds).
 */
export async function postPlatformFeeRecognition(
  input: {
    idempotencyKey: string;
    merchantId: string;
    providerCode: ProviderCode;
    amountSantim: bigint;
    orderId?: string | null;
    paymentAttemptId?: string | null;
    createdByUserId?: string | null;
    description?: string;
  },
  externalTx?: LedgerTx
): Promise<PostedJournalResult> {
  assertDigitalProvider(input.providerCode);
  assertPositiveSantim(input.amountSantim, "amountSantim");

  return runInTx(externalTx, async (tx) => {
    const [providerClearingId, platformRevenueAcc] = await Promise.all([
      resolveProviderAccountId(LedgerAccountType.PROVIDER_CLEARING, input.providerCode, tx),
      getOrCreateLedgerAccount(
        {
          scopeKey: scopeKeys.global(LedgerAccountType.PLATFORM_FEE_REVENUE),
          accountType: LedgerAccountType.PLATFORM_FEE_REVENUE,
        },
        tx
      ),
    ]);

    return postBalancedJournal(
      {
        journalType: LedgerJournalType.PAYMENT_CONFIRMED,
        idempotencyKey: input.idempotencyKey,
        description: input.description ?? `Platform commission recognition (${input.providerCode})`,
        merchantId: input.merchantId,
        orderId: input.orderId ?? null,
        paymentAttemptId: input.paymentAttemptId ?? null,
        createdByUserId: input.createdByUserId ?? null,
        lines: [
          {
            ledgerAccountId: providerClearingId,
            direction: LedgerDirection.DEBIT,
            amountSantim: input.amountSantim,
          },
          {
            ledgerAccountId: platformRevenueAcc.id,
            direction: LedgerDirection.CREDIT,
            amountSantim: input.amountSantim,
          },
        ],
      },
      tx
    );
  });
}

/**
 * Recognizes upstream provider processing fee payable/allocated.
 */
export async function postProviderFeeRecognition(
  input: {
    idempotencyKey: string;
    merchantId: string;
    providerCode: ProviderCode;
    amountSantim: bigint;
    orderId?: string | null;
    paymentAttemptId?: string | null;
    createdByUserId?: string | null;
    description?: string;
  },
  externalTx?: LedgerTx
): Promise<PostedJournalResult> {
  assertDigitalProvider(input.providerCode);
  assertPositiveSantim(input.amountSantim, "amountSantim");

  return runInTx(externalTx, async (tx) => {
    const [providerClearingId, providerFeePayableId] = await Promise.all([
      resolveProviderAccountId(LedgerAccountType.PROVIDER_CLEARING, input.providerCode, tx),
      resolveProviderAccountId(LedgerAccountType.PROVIDER_FEE_PAYABLE, input.providerCode, tx),
    ]);

    return postBalancedJournal(
      {
        journalType: LedgerJournalType.PAYMENT_CONFIRMED,
        idempotencyKey: input.idempotencyKey,
        description: input.description ?? `Provider fee allocation (${input.providerCode})`,
        merchantId: input.merchantId,
        orderId: input.orderId ?? null,
        paymentAttemptId: input.paymentAttemptId ?? null,
        createdByUserId: input.createdByUserId ?? null,
        lines: [
          {
            ledgerAccountId: providerClearingId,
            direction: LedgerDirection.DEBIT,
            amountSantim: input.amountSantim,
          },
          {
            ledgerAccountId: providerFeePayableId,
            direction: LedgerDirection.CREDIT,
            amountSantim: input.amountSantim,
          },
        ],
      },
      tx
    );
  });
}

/**
 * Composite atomic posting for a confirmed digital payment:
 * DEBIT  PROVIDER_CLEARING       = base + tip + platformFee + providerFee
 * CREDIT MERCHANT_PROCEEDS       = base (100% preserved)
 * CREDIT CASHIER_TIPS            = tip (if > 0)
 * CREDIT PLATFORM_FEE_REVENUE    = platformFee (if > 0)
 * CREDIT PROVIDER_FEE_PAYABLE    = providerFee (if > 0)
 */
export async function postConfirmedDigitalSaleJournal(
  input: ConfirmedDigitalSaleInput,
  externalTx?: LedgerTx
): Promise<PostedJournalResult> {
  assertDigitalProvider(input.providerCode);
  assertPositiveSantim(input.baseAmountSantim, "baseAmountSantim");
  assertNonNegativeSantim(input.tipAmountSantim, "tipAmountSantim");
  assertNonNegativeSantim(input.platformFeeSantim, "platformFeeSantim");
  assertNonNegativeSantim(input.providerFeeSantim, "providerFeeSantim");

  const totalCollected =
    input.baseAmountSantim +
    input.tipAmountSantim +
    input.platformFeeSantim +
    input.providerFeeSantim;

  return runInTx(externalTx, async (tx) => {
    const cashier = await tx.user.findUnique({
      where: { id: input.cashierUserId },
      select: { id: true, merchantId: true },
    });
    if (!cashier || cashier.merchantId !== input.merchantId) {
      throw new AppError("Cashier does not belong to merchant", 403, "TENANT_MISMATCH");
    }

    const providerClearingId = await resolveProviderAccountId(
      LedgerAccountType.PROVIDER_CLEARING,
      input.providerCode,
      tx
    );
    const merchantProceedsAcc = await getOrCreateLedgerAccount(
      {
        scopeKey: scopeKeys.merchantProceeds(input.merchantId),
        accountType: LedgerAccountType.MERCHANT_PROCEEDS,
        merchantId: input.merchantId,
      },
      tx
    );

    const lines: LedgerLineInput[] = [
      {
        ledgerAccountId: providerClearingId,
        direction: LedgerDirection.DEBIT,
        amountSantim: totalCollected,
      },
      {
        ledgerAccountId: merchantProceedsAcc.id,
        direction: LedgerDirection.CREDIT,
        amountSantim: input.baseAmountSantim,
      },
    ];

    if (input.tipAmountSantim > 0n) {
      const cashierTipAcc = await getOrCreateLedgerAccount(
        {
          scopeKey: scopeKeys.cashierTips(input.merchantId, input.cashierUserId),
          accountType: LedgerAccountType.CASHIER_TIPS,
          merchantId: input.merchantId,
          userId: input.cashierUserId,
        },
        tx
      );
      lines.push({
        ledgerAccountId: cashierTipAcc.id,
        direction: LedgerDirection.CREDIT,
        amountSantim: input.tipAmountSantim,
      });
    }

    if (input.platformFeeSantim > 0n) {
      const platformFeeAcc = await getOrCreateLedgerAccount(
        {
          scopeKey: scopeKeys.global(LedgerAccountType.PLATFORM_FEE_REVENUE),
          accountType: LedgerAccountType.PLATFORM_FEE_REVENUE,
        },
        tx
      );
      lines.push({
        ledgerAccountId: platformFeeAcc.id,
        direction: LedgerDirection.CREDIT,
        amountSantim: input.platformFeeSantim,
      });
    }

    if (input.providerFeeSantim > 0n) {
      const providerFeeId = await resolveProviderAccountId(
        LedgerAccountType.PROVIDER_FEE_PAYABLE,
        input.providerCode,
        tx
      );
      lines.push({
        ledgerAccountId: providerFeeId,
        direction: LedgerDirection.CREDIT,
        amountSantim: input.providerFeeSantim,
      });
    }

    return postBalancedJournal(
      {
        journalType: LedgerJournalType.PAYMENT_CONFIRMED,
        idempotencyKey: input.idempotencyKey,
        description: input.description ?? `Confirmed digital sale (${input.providerCode})`,
        merchantId: input.merchantId,
        orderId: input.orderId ?? null,
        paymentAttemptId: input.paymentAttemptId ?? null,
        createdByUserId: input.createdByUserId ?? input.cashierUserId,
        lines,
      },
      tx
    );
  });
}

/**
 * Atomically locks source LedgerAccount (MERCHANT_PROCEEDS or CASHIER_TIPS),
 * verifies available balance >= amountSantim, and transfers funds to PAYOUT_HOLD_CLEARING.
 */
export async function postWithdrawalHold(
  input: {
    idempotencyKey: string;
    merchantId: string;
    walletType: WalletType;
    ownerUserId?: string | null;
    amountSantim: bigint;
    withdrawalId?: string | null;
    createdByUserId?: string | null;
    description?: string;
  },
  externalTx?: LedgerTx
): Promise<PostedJournalResult> {
  assertPositiveSantim(input.amountSantim, "amountSantim");

  if (input.walletType === WalletType.CASHIER_TIP && !input.ownerUserId) {
    throw new AppError("ownerUserId is required for CASHIER_TIP withdrawal holds", 400, "VALIDATION_ERROR");
  }

  const sourceScopeKey =
    input.walletType === WalletType.MERCHANT_BUSINESS
      ? scopeKeys.merchantProceeds(input.merchantId)
      : scopeKeys.cashierTips(input.merchantId, input.ownerUserId!);

  return runInTx(
    externalTx,
    async (tx) => {
      const sourceAccount = await tx.ledgerAccount.findUnique({
      where: { scopeKey: sourceScopeKey },
      select: { id: true, merchantId: true },
    });
    if (!sourceAccount || sourceAccount.merchantId !== input.merchantId) {
      throw new AppError("Source withdrawable ledger account not found", 404, "NOT_FOUND");
    }

    // Lock source account row for update to prevent concurrent overdraft / double-spend
    await lockLedgerAccountForUpdate(tx, sourceAccount.id);
    const current = await getAccountBalance(sourceAccount.id, tx);
    const availableSantim = BigInt(current.balanceSantim);

    if (availableSantim < input.amountSantim) {
      throw new AppError(
        `Insufficient withdrawable balance: available ${availableSantim} santim, requested ${input.amountSantim} santim`,
        409,
        "INSUFFICIENT_BALANCE"
      );
    }

    const holdAccount = await getOrCreateLedgerAccount(
      {
        scopeKey: scopeKeys.global(LedgerAccountType.PAYOUT_HOLD_CLEARING),
        accountType: LedgerAccountType.PAYOUT_HOLD_CLEARING,
      },
      tx
    );

    const journal = await postBalancedJournal(
      {
        journalType: LedgerJournalType.WITHDRAWAL_HOLD,
        idempotencyKey: input.idempotencyKey,
        description: input.description ?? `Withdrawal hold (${input.walletType})`,
        merchantId: input.merchantId,
        withdrawalId: input.withdrawalId ?? null,
        createdByUserId: input.createdByUserId ?? input.ownerUserId ?? null,
        lines: [
          {
            ledgerAccountId: sourceAccount.id,
            direction: LedgerDirection.DEBIT,
            amountSantim: input.amountSantim,
          },
          {
            ledgerAccountId: holdAccount.id,
            direction: LedgerDirection.CREDIT,
            amountSantim: input.amountSantim,
          },
        ],
      },
      tx
    );

    await writeAuditLog(tx, {
      merchantId: input.merchantId,
      actorUserId: input.createdByUserId ?? input.ownerUserId ?? null,
      action: "LEDGER_WITHDRAWAL_HOLD_POSTED",
      entityType: "LedgerJournal",
      entityId: journal.id,
      metadata: {
        walletType: input.walletType,
        amountSantim: input.amountSantim.toString(),
      },
    });

    return journal;
  },
  Prisma.TransactionIsolationLevel.ReadCommitted
  );
}

/**
 * Completes a previously held withdrawal:
 * DEBIT PAYOUT_HOLD_CLEARING, CREDIT DISBURSEMENT_CLEARING.
 * Prevents completing the same hold twice or completing an already-reversed hold.
 */
export async function postWithdrawalCompletion(
  input: {
    holdJournalId: string;
    idempotencyKey: string;
    createdByUserId?: string | null;
    description?: string;
  },
  externalTx?: LedgerTx
): Promise<PostedJournalResult> {
  return runInTx(
    externalTx,
    async (tx) => {
    const locked = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM LedgerJournal WHERE id = ${input.holdJournalId} FOR UPDATE
    `;
    if (!locked || locked.length === 0) {
      throw new AppError("Withdrawal hold journal not found", 404, "NOT_FOUND");
    }

    const holdJournal = await tx.ledgerJournal.findUnique({
      where: { id: input.holdJournalId },
      include: {
        entries: true,
        reversingJournal: { select: { id: true } },
      },
    });

    if (!holdJournal || holdJournal.journalType !== LedgerJournalType.WITHDRAWAL_HOLD) {
      throw new AppError("Referenced journal is not a WITHDRAWAL_HOLD", 400, "VALIDATION_ERROR");
    }
    if (holdJournal.reversingJournal) {
      throw new AppError("Cannot complete a withdrawal hold that was already reversed", 409, "CONFLICT");
    }

    const holdMarker = `[HOLD:${holdJournal.id}]`;
    const existingCompletion = await tx.ledgerJournal.findFirst({
      where: {
        journalType: LedgerJournalType.WITHDRAWAL_COMPLETED,
        OR: [
          ...(holdJournal.withdrawalId ? [{ withdrawalId: holdJournal.withdrawalId }] : []),
          { description: { contains: holdMarker } },
        ],
      },
      select: { id: true },
    });
    if (existingCompletion) {
      throw new AppError("Withdrawal hold has already been completed", 409, "CONFLICT");
    }

    const holdAccount = await getOrCreateLedgerAccount(
      {
        scopeKey: scopeKeys.global(LedgerAccountType.PAYOUT_HOLD_CLEARING),
        accountType: LedgerAccountType.PAYOUT_HOLD_CLEARING,
      },
      tx
    );
    const holdEntry = holdJournal.entries.find((e) => e.ledgerAccountId === holdAccount.id);
    if (!holdEntry) {
      throw new AppError("Hold journal is missing PAYOUT_HOLD_CLEARING entry", 500, "LEDGER_CORRUPTION");
    }

    const disbursementAccount = await getOrCreateLedgerAccount(
      {
        scopeKey: scopeKeys.global(LedgerAccountType.DISBURSEMENT_CLEARING),
        accountType: LedgerAccountType.DISBURSEMENT_CLEARING,
      },
      tx
    );

    return postBalancedJournal(
      {
        journalType: LedgerJournalType.WITHDRAWAL_COMPLETED,
        idempotencyKey: input.idempotencyKey,
        description: `${input.description ?? "Withdrawal payout completed"} ${holdMarker}`,
        merchantId: holdJournal.merchantId,
        withdrawalId: holdJournal.withdrawalId,
        createdByUserId: input.createdByUserId ?? null,
        lines: [
          {
            ledgerAccountId: holdAccount.id,
            direction: LedgerDirection.DEBIT,
            amountSantim: holdEntry.amountSantim,
          },
          {
            ledgerAccountId: disbursementAccount.id,
            direction: LedgerDirection.CREDIT,
            amountSantim: holdEntry.amountSantim,
          },
        ],
      },
      tx
    );
  },
  Prisma.TransactionIsolationLevel.ReadCommitted
  );
}

/**
 * Reverses a failed withdrawal hold back to the original source account:
 * DEBIT PAYOUT_HOLD_CLEARING, CREDIT source (MERCHANT_PROCEEDS or CASHIER_TIPS).
 * Blocks double-release (via reversedJournalId @unique) and blocks reversing a completed withdrawal.
 */
export async function postWithdrawalFailureReversal(
  input: {
    holdJournalId: string;
    idempotencyKey: string;
    reason: string;
    createdByUserId?: string | null;
  },
  externalTx?: LedgerTx
): Promise<PostedJournalResult> {
  return runInTx(
    externalTx,
    async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM LedgerJournal WHERE id = ${input.holdJournalId} FOR UPDATE
      `;
      if (!locked || locked.length === 0) {
        throw new AppError("Withdrawal hold journal not found", 404, "NOT_FOUND");
      }

      const holdJournal = await tx.ledgerJournal.findUnique({
        where: { id: input.holdJournalId },
        select: { id: true, journalType: true, withdrawalId: true },
      });
      if (!holdJournal || holdJournal.journalType !== LedgerJournalType.WITHDRAWAL_HOLD) {
        throw new AppError("Referenced journal is not a WITHDRAWAL_HOLD", 400, "VALIDATION_ERROR");
      }

      const holdMarker = `[HOLD:${holdJournal.id}]`;
      const existingCompletion = await tx.ledgerJournal.findFirst({
        where: {
          journalType: LedgerJournalType.WITHDRAWAL_COMPLETED,
          OR: [
            ...(holdJournal.withdrawalId ? [{ withdrawalId: holdJournal.withdrawalId }] : []),
            { description: { contains: holdMarker } },
          ],
        },
        select: { id: true },
      });
      if (existingCompletion) {
        throw new AppError(
          "Cannot release withdrawal hold because payout was already completed",
          409,
          "CONFLICT"
        );
      }

      return reverseJournal(
        {
          originalJournalId: holdJournal.id,
          idempotencyKey: input.idempotencyKey,
          reason: input.reason,
          journalType: LedgerJournalType.WITHDRAWAL_REVERSED,
          createdByUserId: input.createdByUserId ?? null,
        },
        tx
      );
    },
    Prisma.TransactionIsolationLevel.ReadCommitted
  );
}
