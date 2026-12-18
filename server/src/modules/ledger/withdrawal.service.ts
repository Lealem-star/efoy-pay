import { getPrismaClient } from "../../config/prisma.js";
import {
  WalletType,
  WithdrawalDestinationType,
  WithdrawalStatus,
} from "../../generated/prisma/client.js";
import { AppError } from "../../utils/appError.js";
import { writeAuditLog } from "../../utils/audit.js";
import {
  formatAddisPayPhone,
  getAddisPayGatewayAdapter,
  isAddisPayConfigured,
} from "../providers/addispay.adapter.js";
import type { PayoutGatewayAdapter } from "../providers/provider.interfaces.js";
import { scopeKeys } from "./chartOfAccounts.js";
import { getAccountBalance } from "./ledger.service.js";
import {
  postWithdrawalCompletion,
  postWithdrawalFailureReversal,
  postWithdrawalHold,
} from "./posting.primitives.js";

function requirePrisma() {
  const prisma = getPrismaClient();
  if (!prisma) {
    throw new AppError("Database is not configured", 503, "DATABASE_UNAVAILABLE");
  }
  return prisma;
}

export interface SerializedTipWithdrawal {
  id: string;
  merchantId: string;
  walletId: string;
  destinationType: WithdrawalDestinationType;
  destinationAccount: string;
  amountSantim: string;
  status: WithdrawalStatus;
  providerPayoutRef: string | null;
  failureReason: string | null;
  requestedAt: string;
  completedAt: string | null;
}

function serializeWithdrawal(row: {
  id: string;
  merchantId: string;
  walletId: string;
  destinationType: WithdrawalDestinationType;
  destinationAccount: string;
  amountSantim: bigint;
  status: WithdrawalStatus;
  providerPayoutRef: string | null;
  failureReason: string | null;
  requestedAt: Date;
  completedAt: Date | null;
}): SerializedTipWithdrawal {
  return {
    id: row.id,
    merchantId: row.merchantId,
    walletId: row.walletId,
    destinationType: row.destinationType,
    destinationAccount: row.destinationAccount,
    amountSantim: row.amountSantim.toString(),
    status: row.status,
    providerPayoutRef: row.providerPayoutRef,
    failureReason: row.failureReason,
    requestedAt: row.requestedAt.toISOString(),
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
  };
}

/**
 * Lists recent tip withdrawal records belonging strictly to the authenticated cashier.
 */
export async function listCashierTipWithdrawals(input: {
  merchantId: string;
  userId: string;
  limit?: number;
}): Promise<SerializedTipWithdrawal[]> {
  const prisma = requirePrisma();
  const take = Math.min(50, Math.max(1, input.limit ?? 20));
  const rows = await prisma.withdrawal.findMany({
    where: {
      merchantId: input.merchantId,
      requestedByUserId: input.userId,
      wallet: { walletType: WalletType.CASHIER_TIP },
    },
    orderBy: { requestedAt: "desc" },
    take,
  });
  return rows.map(serializeWithdrawal);
}

/**
 * Atomically holds cashier tip funds in the double-entry ledger, invokes AddisPay B2C payout
 * (POST /checkout-api/v1/payment/direct-b2c), and either completes the payout or reverses the hold on failure.
 */
export async function withdrawCashierTips(input: {
  merchantId: string;
  userId: string;
  destinationType: WithdrawalDestinationType;
  destinationAccount: string;
  amountSantim: bigint;
  idempotencyKey: string;
  payoutGateway?: PayoutGatewayAdapter;
}): Promise<{
  withdrawal: SerializedTipWithdrawal;
  walletAvailableSantim: string;
}> {
  if (input.amountSantim <= 0n) {
    throw new AppError("Withdrawal amount must be greater than 0 ETB", 400, "VALIDATION_ERROR");
  }

  if (
    input.destinationType !== WithdrawalDestinationType.TELEBIRR &&
    input.destinationType !== WithdrawalDestinationType.CBE_BIRR
  ) {
    throw new AppError(
      "Cashier tip withdrawals currently support Telebirr or CBE Birr wallets via AddisPay Direct B2C.",
      400,
      "UNSUPPORTED_PAYOUT_DESTINATION"
    );
  }

  const normalizedPhone = formatAddisPayPhone(input.destinationAccount);
  if (!normalizedPhone) {
    throw new AppError(
      "Enter a valid Ethiopian phone number (09... / 07... / +251...) for tip withdrawal.",
      400,
      "VALIDATION_ERROR"
    );
  }

  const prisma = requirePrisma();
  const gateway = input.payoutGateway ?? getAddisPayGatewayAdapter();

  // Fail closed cleanly before creating any withdrawal/hold if gateway is unconfigured.
  if (!input.payoutGateway && !isAddisPayConfigured()) {
    await gateway.initiatePayout({
      withdrawalId: "unconfigured",
      destinationType: input.destinationType,
      destinationAccount: normalizedPhone,
      amountSantim: input.amountSantim,
      idempotencyKey: input.idempotencyKey,
    });
  }

  const existing = await prisma.withdrawal.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
  });
  if (existing) {
    if (existing.merchantId !== input.merchantId || existing.requestedByUserId !== input.userId) {
      throw new AppError("Idempotency key belongs to another withdrawal", 409, "IDEMPOTENCY_CONFLICT");
    }
    const account = await prisma.ledgerAccount.findUnique({
      where: { scopeKey: scopeKeys.cashierTips(input.merchantId, input.userId) },
      select: { id: true },
    });
    const bal = account ? await getAccountBalance(account.id) : null;
    return {
      withdrawal: serializeWithdrawal(existing),
      walletAvailableSantim: bal?.balanceSantim ?? "0",
    };
  }

  const tipScopeKey = scopeKeys.cashierTips(input.merchantId, input.userId);
  const [cashierUser, tipAccount] = await Promise.all([
    prisma.user.findUnique({
      where: { id: input.userId },
      select: { id: true, fullName: true, merchantId: true },
    }),
    prisma.ledgerAccount.findUnique({
      where: { scopeKey: tipScopeKey },
      select: { id: true, merchantId: true },
    }),
  ]);

  if (!cashierUser || cashierUser.merchantId !== input.merchantId) {
    throw new AppError("Cashier account not found for merchant", 404, "NOT_FOUND");
  }
  if (!tipAccount || tipAccount.merchantId !== input.merchantId) {
    throw new AppError("Available tip balance is 0.00 ETB", 409, "INSUFFICIENT_BALANCE");
  }

  // Phase 1: Create Wallet/Withdrawal and atomically hold funds (FOR UPDATE balance guard).
  const { withdrawalId, holdJournalId } = await prisma.$transaction(async (tx) => {
    const wallet = await tx.wallet.upsert({
      where: { scopeKey: tipScopeKey },
      update: {},
      create: {
        scopeKey: tipScopeKey,
        merchantId: input.merchantId,
        ownerUserId: input.userId,
        walletType: WalletType.CASHIER_TIP,
        ledgerAccountId: tipAccount.id,
        currency: "ETB",
      },
      select: { id: true },
    });

    const withdrawal = await tx.withdrawal.create({
      data: {
        merchantId: input.merchantId,
        walletId: wallet.id,
        requestedByUserId: input.userId,
        destinationType: input.destinationType,
        destinationAccount: normalizedPhone,
        amountSantim: input.amountSantim,
        status: WithdrawalStatus.PROCESSING,
        idempotencyKey: input.idempotencyKey,
      },
      select: { id: true },
    });

    const holdJournal = await postWithdrawalHold(
      {
        idempotencyKey: `hold:${input.idempotencyKey}`,
        merchantId: input.merchantId,
        walletType: WalletType.CASHIER_TIP,
        ownerUserId: input.userId,
        amountSantim: input.amountSantim,
        withdrawalId: withdrawal.id,
        createdByUserId: input.userId,
        description: `Cashier tip withdrawal hold (${input.destinationType})`,
      },
      tx
    );

    return { withdrawalId: withdrawal.id, holdJournalId: holdJournal.id };
  });

  // Phase 2: Dispatch AddisPay B2C payout outside the DB lock transaction.
  try {
    const payoutResult = await gateway.initiatePayout({
      withdrawalId,
      destinationType: input.destinationType,
      destinationAccount: normalizedPhone,
      amountSantim: input.amountSantim,
      idempotencyKey: input.idempotencyKey,
      customerName: cashierUser.fullName,
      orderReason: "Efoy Pay cashier tip withdrawal",
    });

    const completed = await prisma.$transaction(async (tx) => {
      await postWithdrawalCompletion(
        {
          holdJournalId,
          idempotencyKey: `comp:${input.idempotencyKey}`,
          createdByUserId: input.userId,
          description: `Cashier tip B2C payout (${payoutResult.providerPayoutRef})`,
        },
        tx
      );

      const updated = await tx.withdrawal.update({
        where: { id: withdrawalId },
        data: {
          status: WithdrawalStatus.COMPLETED,
          providerPayoutRef: payoutResult.providerPayoutRef,
          completedAt: new Date(),
        },
      });

      await writeAuditLog(tx, {
        merchantId: input.merchantId,
        actorUserId: input.userId,
        action: "TIP_WITHDRAWAL_COMPLETED",
        entityType: "Withdrawal",
        entityId: withdrawalId,
        metadata: {
          destinationType: input.destinationType,
          amountSantim: input.amountSantim.toString(),
          providerPayoutRef: payoutResult.providerPayoutRef,
        },
      });

      return updated;
    });

    const bal = await getAccountBalance(tipAccount.id);
    return {
      withdrawal: serializeWithdrawal(completed),
      walletAvailableSantim: bal.balanceSantim,
    };
  } catch (err) {
    // Do not auto-reverse on ambiguous timeout (504) so an in-flight transfer cannot be double-withdrawn.
    if (err instanceof AppError && err.code === "GATEWAY_TIMEOUT") {
      const pendingRow = await prisma.withdrawal.findUniqueOrThrow({
        where: { id: withdrawalId },
      });
      const bal = await getAccountBalance(tipAccount.id);
      return {
        withdrawal: serializeWithdrawal(pendingRow),
        walletAvailableSantim: bal.balanceSantim,
      };
    }

    const reason = err instanceof Error ? err.message.slice(0, 250) : "AddisPay payout failed";
    await prisma.$transaction(async (tx) => {
      await postWithdrawalFailureReversal(
        {
          holdJournalId,
          idempotencyKey: `rev:${input.idempotencyKey}`,
          reason,
          createdByUserId: input.userId,
        },
        tx
      );

      await tx.withdrawal.update({
        where: { id: withdrawalId },
        data: {
          status: WithdrawalStatus.FAILED,
          failureReason: reason,
        },
      });

      await writeAuditLog(tx, {
        merchantId: input.merchantId,
        actorUserId: input.userId,
        action: "TIP_WITHDRAWAL_FAILED",
        entityType: "Withdrawal",
        entityId: withdrawalId,
        metadata: {
          destinationType: input.destinationType,
          amountSantim: input.amountSantim.toString(),
          reason,
        },
      });
    });

    throw err;
  }
}
