import { Router } from "express";
import { z } from "zod";
import { getPrismaClient } from "../../config/prisma.js";
import {
  LedgerAccountType,
  LedgerDirection,
  LedgerJournalType,
  RoleCode,
  WithdrawalDestinationType,
} from "../../generated/prisma/enums.js";
import {
  authenticate,
  requireMerchantScope,
  requirePermission,
  requireRole,
} from "../../middleware/auth.js";
import { AppError } from "../../utils/appError.js";
import {
  computeNormalBalanceSantim,
  getNormalBalance,
  scopeKeys,
} from "./chartOfAccounts.js";
import { getAccountBalance } from "./ledger.service.js";
import {
  listCashierTipWithdrawals,
  withdrawCashierTips,
} from "./withdrawal.service.js";

export const ledgerRouter = Router();

function requirePrisma() {
  const prisma = getPrismaClient();
  if (!prisma) {
    throw new AppError("Database is not configured", 503, "DATABASE_UNAVAILABLE");
  }
  return prisma;
}

ledgerRouter.get(
  "/wallets/business",
  authenticate,
  requireRole(RoleCode.OWNER),
  requirePermission("wallet:business:read"),
  async (req, res, next) => {
    try {
      const merchantId = requireMerchantScope(req);
      const prisma = requirePrisma();
      const account = await prisma.ledgerAccount.findUnique({
        where: { scopeKey: scopeKeys.merchantProceeds(merchantId) },
        select: { id: true },
      });

      if (!account) {
        res.status(200).json({
          success: true,
          data: {
            walletType: "MERCHANT_BUSINESS",
            currency: "ETB",
            availableSantim: "0",
          },
        });
        return;
      }

      const balance = await getAccountBalance(account.id);
      res.status(200).json({
        success: true,
        data: {
          walletType: "MERCHANT_BUSINESS",
          ledgerAccountId: balance.ledgerAccountId,
          currency: balance.currency,
          availableSantim: balance.balanceSantim,
          totalCreditedSantim: balance.totalCreditSantim,
          totalDebitedSantim: balance.totalDebitSantim,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

ledgerRouter.get(
  "/wallets/tips",
  authenticate,
  requireRole(RoleCode.CASHIER),
  requirePermission("wallet:tips:read"),
  async (req, res, next) => {
    try {
      const merchantId = requireMerchantScope(req);
      const prisma = requirePrisma();
      const account = await prisma.ledgerAccount.findUnique({
        where: { scopeKey: scopeKeys.cashierTips(merchantId, req.auth!.userId) },
        select: { id: true },
      });

      if (!account) {
        res.status(200).json({
          success: true,
          data: {
            walletType: "CASHIER_TIP",
            currency: "ETB",
            availableSantim: "0",
          },
        });
        return;
      }

      const balance = await getAccountBalance(account.id);
      res.status(200).json({
        success: true,
        data: {
          walletType: "CASHIER_TIP",
          ledgerAccountId: balance.ledgerAccountId,
          currency: balance.currency,
          availableSantim: balance.balanceSantim,
          totalCreditedSantim: balance.totalCreditSantim,
          totalDebitedSantim: balance.totalDebitSantim,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

const tipWithdrawBodySchema = z
  .object({
    destinationType: z.nativeEnum(WithdrawalDestinationType),
    destinationAccount: z.string().trim().min(9).max(32),
    amountSantim: z
      .union([z.string().regex(/^\d+$/), z.number().int().positive()])
      .transform((v) => BigInt(v)),
  })
  .strict();

ledgerRouter.get(
  "/wallets/tips/withdrawals",
  authenticate,
  requireRole(RoleCode.CASHIER),
  requirePermission("wallet:tips:read"),
  async (req, res, next) => {
    try {
      const merchantId = requireMerchantScope(req);
      const rows = await listCashierTipWithdrawals({
        merchantId,
        userId: req.auth!.userId,
      });
      res.status(200).json({ success: true, data: rows });
    } catch (err) {
      next(err);
    }
  }
);

ledgerRouter.post(
  "/wallets/tips/withdraw",
  authenticate,
  requireRole(RoleCode.CASHIER),
  requirePermission("wallet:tips:read"),
  async (req, res, next) => {
    try {
      const merchantId = requireMerchantScope(req);
      const parsed = tipWithdrawBodySchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(
          parsed.error.issues[0]?.message ?? "Invalid tip withdrawal payload",
          400,
          "VALIDATION_ERROR"
        );
      }

      const rawIdem = req.header("Idempotency-Key")?.trim();
      if (!rawIdem || rawIdem.length < 6 || rawIdem.length > 64) {
        throw new AppError(
          "Idempotency-Key header (6-64 chars) is required for tip withdrawals",
          400,
          "VALIDATION_ERROR"
        );
      }

      const result = await withdrawCashierTips({
        merchantId,
        userId: req.auth!.userId,
        destinationType: parsed.data.destinationType,
        destinationAccount: parsed.data.destinationAccount,
        amountSantim: parsed.data.amountSantim,
        idempotencyKey: rawIdem,
      });

      const statusCode = result.withdrawal.status === "PROCESSING" ? 202 : 200;
      res.status(statusCode).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

ledgerRouter.get(
  "/wallets/tips/team",
  authenticate,
  requireRole(RoleCode.OWNER),
  requirePermission("wallet:tips:team_read"),
  async (req, res, next) => {
    try {
      const merchantId = requireMerchantScope(req);
      const prisma = requirePrisma();

      const tipAccounts = await prisma.ledgerAccount.findMany({
        where: {
          merchantId,
          accountType: LedgerAccountType.CASHIER_TIPS,
        },
        include: {
          user: { select: { id: true, fullName: true, status: true } },
        },
      });

      const summaries = await Promise.all(
        tipAccounts.map(async (acc) => {
          const bal = await getAccountBalance(acc.id);
          return {
            cashierId: acc.userId,
            fullName: acc.user?.fullName ?? null,
            availableTipSantim: bal.balanceSantim,
            totalTipsEarnedSantim: bal.totalCreditSantim,
          };
        })
      );

      res.status(200).json({ success: true, data: summaries });
    } catch (err) {
      next(err);
    }
  }
);

ledgerRouter.get(
  "/admin/ledger/accounts",
  authenticate,
  requireRole(RoleCode.SUPER_ADMIN),
  requirePermission("admin:ledger:read"),
  async (req, res, next) => {
    try {
      const prisma = requirePrisma();
      const merchantId =
        typeof req.query.merchantId === "string" && req.query.merchantId.trim()
          ? req.query.merchantId.trim()
          : undefined;
      const accountType =
        typeof req.query.accountType === "string" &&
        Object.values(LedgerAccountType).includes(req.query.accountType as LedgerAccountType)
          ? (req.query.accountType as LedgerAccountType)
          : undefined;

      const accounts = await prisma.ledgerAccount.findMany({
        where: {
          ...(merchantId ? { merchantId } : {}),
          ...(accountType ? { accountType } : {}),
        },
        include: {
          merchant: { select: { displayName: true } },
          user: { select: { fullName: true } },
          paymentProvider: { select: { code: true, name: true } },
        },
        orderBy: [{ accountType: "asc" }, { createdAt: "desc" }],
        take: 100,
      });

      const accountIds = accounts.map((a) => a.id);
      const sums =
        accountIds.length > 0
          ? await prisma.ledgerEntry.groupBy({
              by: ["ledgerAccountId", "direction"],
              where: { ledgerAccountId: { in: accountIds } },
              _sum: { amountSantim: true },
            })
          : [];

      const map = new Map<string, { debit: bigint; credit: bigint }>();
      for (const row of sums) {
        const cur = map.get(row.ledgerAccountId) ?? { debit: 0n, credit: 0n };
        if (row.direction === LedgerDirection.DEBIT) cur.debit = row._sum.amountSantim ?? 0n;
        else cur.credit = row._sum.amountSantim ?? 0n;
        map.set(row.ledgerAccountId, cur);
      }

      const withBalances = accounts.map((acc) => {
        const totals = map.get(acc.id) ?? { debit: 0n, credit: 0n };
        const balance = computeNormalBalanceSantim(
          acc.accountType,
          totals.debit,
          totals.credit
        );
        return {
          ledgerAccountId: acc.id,
          scopeKey: acc.scopeKey,
          accountType: acc.accountType,
          normalBalance: getNormalBalance(acc.accountType),
          currency: acc.currency,
          merchantId: acc.merchantId,
          merchantName: acc.merchant?.displayName ?? null,
          userName: acc.user?.fullName ?? null,
          providerCode: acc.paymentProvider?.code ?? null,
          totalDebitSantim: totals.debit.toString(),
          totalCreditSantim: totals.credit.toString(),
          balanceSantim: balance.toString(),
        };
      });
      res.status(200).json({ success: true, data: withBalances });
    } catch (err) {
      next(err);
    }
  }
);

ledgerRouter.get(
  "/admin/ledger/journals",
  authenticate,
  requireRole(RoleCode.SUPER_ADMIN),
  requirePermission("admin:ledger:read"),
  async (req, res, next) => {
    try {
      const prisma = requirePrisma();
      const merchantId =
        typeof req.query.merchantId === "string" && req.query.merchantId.trim()
          ? req.query.merchantId.trim()
          : undefined;
      const journalType =
        typeof req.query.journalType === "string" &&
        Object.values(LedgerJournalType).includes(req.query.journalType as LedgerJournalType)
          ? (req.query.journalType as LedgerJournalType)
          : undefined;
      const fromRaw =
        typeof req.query.from === "string" && req.query.from.trim()
          ? new Date(req.query.from.trim())
          : undefined;
      const toRaw =
        typeof req.query.to === "string" && req.query.to.trim()
          ? new Date(req.query.to.trim())
          : undefined;
      if (
        toRaw &&
        typeof req.query.to === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(req.query.to.trim())
      ) {
        toRaw.setUTCHours(23, 59, 59, 999);
      }

      const page = Math.max(1, Number.parseInt(String(req.query.page ?? "1"), 10) || 1);
      const pageSize = Math.min(
        100,
        Math.max(1, Number.parseInt(String(req.query.pageSize ?? "20"), 10) || 20)
      );

      const where = {
        ...(merchantId ? { merchantId } : {}),
        ...(journalType ? { journalType } : {}),
        ...(fromRaw || toRaw
          ? {
              postedAt: {
                ...(fromRaw && !Number.isNaN(fromRaw.getTime()) ? { gte: fromRaw } : {}),
                ...(toRaw && !Number.isNaN(toRaw.getTime()) ? { lte: toRaw } : {}),
              },
            }
          : {}),
      };
      const [journals, total] = await Promise.all([
        prisma.ledgerJournal.findMany({
          where,
          include: {
            merchant: { select: { displayName: true } },
            entries: {
              include: {
                ledgerAccount: { select: { scopeKey: true, accountType: true } },
              },
            },
          },
          orderBy: { postedAt: "desc" },
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        prisma.ledgerJournal.count({ where }),
      ]);

      res.status(200).json({
        success: true,
        data: journals.map((j) => ({
          ...j,
          entries: j.entries.map((e) => ({
            ...e,
            amountSantim: e.amountSantim.toString(),
          })),
        })),
        meta: { page, pageSize, total },
      });
    } catch (err) {
      next(err);
    }
  }
);
