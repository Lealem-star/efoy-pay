import { Router } from "express";
import {
  LedgerAccountType,
  LedgerDirection,
  MerchantStatus,
  OrderStatus,
  PaymentAttemptStatus,
  PaymentChannel,
  ProviderCode,
  RecordStatus,
  RoleCode,
  SettlementStatus,
  TipStatus,
  UserStatus,
} from "../../generated/prisma/enums.js";
import { getPrismaClient } from "../../config/prisma.js";
import { requirePermission } from "../../middleware/auth.js";
import { AppError } from "../../utils/appError.js";
import {
  computeNormalBalanceSantim,
  getNormalBalance,
} from "../ledger/chartOfAccounts.js";

export const adminDashboardRouter = Router();

function requirePrisma() {
  const prisma = getPrismaClient();
  if (!prisma) {
    throw new AppError("Database is not configured", 503, "DATABASE_UNAVAILABLE");
  }
  return prisma;
}

function parseDateParam(value: unknown, endOfDay = false): Date | undefined {
  if (typeof value !== "string" || !value.trim()) return undefined;
  const trimmed = value.trim();
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    throw new AppError(`Invalid date parameter: ${trimmed}`, 400, "VALIDATION_ERROR");
  }
  // If user passed YYYY-MM-DD for `to`, include full UTC day
  if (endOfDay && /^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    parsed.setUTCHours(23, 59, 59, 999);
  }
  return parsed;
}

function parseDateRange(query: Record<string, unknown>): {
  from?: Date;
  to?: Date;
} {
  const from = parseDateParam(query.from, false);
  const to = parseDateParam(query.to, true);
  if (from && to && from > to) {
    throw new AppError("`from` date must be before `to` date", 400, "VALIDATION_ERROR");
  }
  return { from, to };
}

function parsePagination(query: Record<string, unknown>, defaultPageSize = 20) {
  const page = Math.max(1, Number.parseInt(String(query.page ?? "1"), 10) || 1);
  const pageSize = Math.min(
    100,
    Math.max(1, Number.parseInt(String(query.pageSize ?? String(defaultPageSize)), 10) || defaultPageSize)
  );
  return { page, pageSize };
}

function toDayKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

adminDashboardRouter.get(
  "/overview",
  requirePermission("admin:ledger:read"),
  async (req, res, next) => {
    try {
      const prisma = requirePrisma();
      const { from, to } = parseDateRange(req.query as Record<string, unknown>);
      const createdAtFilter = from || to ? { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } : undefined;
      const postedAtFilter = from || to ? { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } : undefined;

      const attemptWhere = createdAtFilter ? { createdAt: createdAtFilter } : {};

      const [
        successfulAttemptsAgg,
        attemptsByStatus,
        merchantStatusGroups,
        activeBranchesCount,
        pendingSettlementsAgg,
        platformFeeAccounts,
        recentTransactions,
        recentMerchantRegistrations,
        pendingMerchantApprovals,
        recentSettlements,
        successfulAttemptsForSeries,
      ] = await Promise.all([
        prisma.paymentAttempt.aggregate({
          where: { ...attemptWhere, status: PaymentAttemptStatus.SUCCESSFUL },
          _sum: { amountRequestedSantim: true },
          _count: true,
        }),
        prisma.paymentAttempt.groupBy({
          by: ["status"],
          where: attemptWhere,
          _count: true,
          _sum: { amountRequestedSantim: true },
        }),
        prisma.merchant.groupBy({
          by: ["status"],
          _count: true,
        }),
        prisma.branch.count({ where: { status: RecordStatus.ACTIVE } }),
        prisma.settlement.aggregate({
          where: {
            status: {
              in: [
                SettlementStatus.OPEN,
                SettlementStatus.PROCESSING,
                SettlementStatus.DISCREPANCY,
              ],
            },
          },
          _count: true,
          _sum: { netSettledSantim: true },
        }),
        prisma.ledgerAccount.findMany({
          where: { accountType: LedgerAccountType.PLATFORM_FEE_REVENUE },
          select: { id: true },
        }),
        prisma.paymentAttempt.findMany({
          where: attemptWhere,
          take: 8,
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            orderId: true,
            channel: true,
            status: true,
            amountRequestedSantim: true,
            providerTxRef: true,
            confirmedAt: true,
            createdAt: true,
            order: { select: { referenceCode: true, orderNumber: true } },
            merchant: { select: { id: true, displayName: true } },
            branch: { select: { id: true, name: true } },
            provider: { select: { code: true, name: true } },
          },
        }),
        prisma.merchant.findMany({
          take: 6,
          orderBy: { createdAt: "desc" },
          include: {
            industry: { select: { code: true, name: true } },
            _count: { select: { branches: true, users: true } },
          },
        }),
        prisma.merchant.findMany({
          where: { status: MerchantStatus.PENDING_REVIEW },
          take: 8,
          orderBy: { createdAt: "asc" },
          include: {
            industry: { select: { code: true, name: true } },
            _count: { select: { branches: true, users: true } },
          },
        }),
        prisma.settlement.findMany({
          take: 6,
          orderBy: { createdAt: "desc" },
          include: {
            merchant: { select: { id: true, displayName: true } },
            provider: { select: { code: true, name: true } },
          },
        }),
        prisma.paymentAttempt.findMany({
          where: { ...attemptWhere, status: PaymentAttemptStatus.SUCCESSFUL },
          select: { createdAt: true, amountRequestedSantim: true },
          orderBy: { createdAt: "asc" },
          take: 5000,
        }),
      ]);

      const platformFeeAccountIds = platformFeeAccounts.map((a) => a.id);
      const feeEntries =
        platformFeeAccountIds.length > 0
          ? await prisma.ledgerEntry.findMany({
              where: {
                ledgerAccountId: { in: platformFeeAccountIds },
                ...(postedAtFilter ? { journal: { postedAt: postedAtFilter } } : {}),
              },
              select: {
                direction: true,
                amountSantim: true,
                journal: { select: { postedAt: true } },
              },
            })
          : [];

      let commissionRevenueSantim = 0n;
      const dailyMap = new Map<
        string,
        { volumeSantim: bigint; txCount: number; revenueSantim: bigint }
      >();

      for (const att of successfulAttemptsForSeries) {
        const key = toDayKey(att.createdAt);
        const cur = dailyMap.get(key) ?? { volumeSantim: 0n, txCount: 0, revenueSantim: 0n };
        cur.volumeSantim += att.amountRequestedSantim;
        cur.txCount += 1;
        dailyMap.set(key, cur);
      }

      for (const entry of feeEntries) {
        const delta =
          entry.direction === LedgerDirection.CREDIT
            ? entry.amountSantim
            : -entry.amountSantim;
        commissionRevenueSantim += delta;
        const key = toDayKey(entry.journal.postedAt);
        const cur = dailyMap.get(key) ?? { volumeSantim: 0n, txCount: 0, revenueSantim: 0n };
        cur.revenueSantim += delta;
        dailyMap.set(key, cur);
      }

      const activeMerchantsCount =
        merchantStatusGroups.find((g) => g.status === MerchantStatus.ACTIVE)?._count ?? 0;
      const pendingApprovalsCount =
        merchantStatusGroups.find((g) => g.status === MerchantStatus.PENDING_REVIEW)?._count ?? 0;
      const totalMerchantsCount = merchantStatusGroups.reduce((acc, g) => acc + g._count, 0);
      const totalTransactionsCount = attemptsByStatus.reduce((acc, g) => acc + g._count, 0);

      const trends = Array.from(dailyMap.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, vals]) => ({
          date,
          volumeSantim: vals.volumeSantim.toString(),
          transactionCount: vals.txCount,
          revenueSantim: vals.revenueSantim.toString(),
        }));

      res.status(200).json({
        success: true,
        data: {
          stats: {
            totalTransactionVolumeSantim: (
              successfulAttemptsAgg._sum.amountRequestedSantim ?? 0n
            ).toString(),
            successfulTransactionsCount: successfulAttemptsAgg._count,
            totalTransactionsCount,
            commissionRevenueSantim: commissionRevenueSantim.toString(),
            pendingSettlementsCount: pendingSettlementsAgg._count,
            pendingSettlementsSantim: (
              pendingSettlementsAgg._sum.netSettledSantim ?? 0n
            ).toString(),
            activeMerchantsCount,
            pendingApprovalsCount,
            totalMerchantsCount,
            activeBranchesCount,
          },
          trends,
          paymentStatusDistribution: attemptsByStatus.map((row) => ({
            status: row.status,
            count: row._count,
            volumeSantim: (row._sum.amountRequestedSantim ?? 0n).toString(),
          })),
          recentTransactions: recentTransactions.map((t) => ({
            ...t,
            amountRequestedSantim: t.amountRequestedSantim.toString(),
          })),
          recentMerchantRegistrations,
          pendingMerchantApprovals,
          recentSettlements: recentSettlements.map((s) => ({
            ...s,
            grossSantim: s.grossSantim.toString(),
            providerFeeSantim: s.providerFeeSantim.toString(),
            netSettledSantim: s.netSettledSantim.toString(),
          })),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

adminDashboardRouter.get(
  "/transactions",
  requirePermission("admin:merchants:read"),
  async (req, res, next) => {
    try {
      const prisma = requirePrisma();
      const { from, to } = parseDateRange(req.query as Record<string, unknown>);
      const { page, pageSize } = parsePagination(req.query as Record<string, unknown>);

      const status = typeof req.query.status === "string" ? req.query.status : undefined;
      const channel = typeof req.query.channel === "string" ? req.query.channel : undefined;
      const providerCode =
        typeof req.query.providerCode === "string" ? req.query.providerCode : undefined;
      const merchantId =
        typeof req.query.merchantId === "string" && req.query.merchantId.trim()
          ? req.query.merchantId.trim()
          : undefined;
      const q = typeof req.query.q === "string" ? req.query.q.trim() : undefined;

      const where = {
        ...(status && Object.values(PaymentAttemptStatus).includes(status as PaymentAttemptStatus)
          ? { status: status as PaymentAttemptStatus }
          : {}),
        ...(channel && Object.values(PaymentChannel).includes(channel as PaymentChannel)
          ? { channel: channel as PaymentChannel }
          : {}),
        ...(providerCode && Object.values(ProviderCode).includes(providerCode as ProviderCode)
          ? { provider: { code: providerCode as ProviderCode } }
          : {}),
        ...(merchantId ? { merchantId } : {}),
        ...(from || to
          ? { createdAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } }
          : {}),
        ...(q
          ? {
              OR: [
                { providerTxRef: { contains: q } },
                { idempotencyKey: { contains: q } },
                { order: { referenceCode: { contains: q } } },
                { merchant: { displayName: { contains: q } } },
              ],
            }
          : {}),
      };

      const [items, total] = await Promise.all([
        prisma.paymentAttempt.findMany({
          where,
          select: {
            id: true,
            orderId: true,
            merchantId: true,
            branchId: true,
            channel: true,
            idempotencyKey: true,
            customerPhoneMasked: true,
            amountRequestedSantim: true,
            status: true,
            providerTxRef: true,
            failureCode: true,
            failureReason: true,
            expiresAt: true,
            confirmedAt: true,
            createdAt: true,
            order: { select: { referenceCode: true, orderNumber: true, status: true } },
            merchant: { select: { id: true, displayName: true } },
            branch: { select: { id: true, name: true, code: true } },
            provider: { select: { code: true, name: true } },
          },
          orderBy: { createdAt: "desc" },
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        prisma.paymentAttempt.count({ where }),
      ]);

      res.status(200).json({
        success: true,
        data: items.map((t) => ({
          ...t,
          amountRequestedSantim: t.amountRequestedSantim.toString(),
        })),
        meta: { page, pageSize, total },
      });
    } catch (err) {
      next(err);
    }
  }
);

adminDashboardRouter.get(
  "/orders",
  requirePermission("admin:merchants:read"),
  async (req, res, next) => {
    try {
      const prisma = requirePrisma();
      const { from, to } = parseDateRange(req.query as Record<string, unknown>);
      const { page, pageSize } = parsePagination(req.query as Record<string, unknown>);

      const status = typeof req.query.status === "string" ? req.query.status : undefined;
      const settledProviderCode =
        typeof req.query.settledProviderCode === "string"
          ? req.query.settledProviderCode
          : undefined;
      const merchantId =
        typeof req.query.merchantId === "string" && req.query.merchantId.trim()
          ? req.query.merchantId.trim()
          : undefined;
      const q = typeof req.query.q === "string" ? req.query.q.trim() : undefined;

      const where = {
        ...(status && Object.values(OrderStatus).includes(status as OrderStatus)
          ? { status: status as OrderStatus }
          : {}),
        ...(settledProviderCode &&
        Object.values(ProviderCode).includes(settledProviderCode as ProviderCode)
          ? { settledProviderCode: settledProviderCode as ProviderCode }
          : {}),
        ...(merchantId ? { merchantId } : {}),
        ...(from || to
          ? { createdAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } }
          : {}),
        ...(q
          ? {
              OR: [
                { referenceCode: { contains: q } },
                { merchant: { displayName: { contains: q } } },
              ],
            }
          : {}),
      };

      const [items, total] = await Promise.all([
        prisma.order.findMany({
          where,
          include: {
            merchant: { select: { id: true, displayName: true } },
            branch: { select: { id: true, name: true, code: true } },
            cashier: { select: { id: true, fullName: true } },
            _count: { select: { items: true } },
          },
          orderBy: { createdAt: "desc" },
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        prisma.order.count({ where }),
      ]);

      res.status(200).json({
        success: true,
        data: items.map((o) => ({
          ...o,
          subtotalSantim: o.subtotalSantim.toString(),
          discountSantim: o.discountSantim.toString(),
          taxSantim: o.taxSantim.toString(),
          baseAmountSantim: o.baseAmountSantim.toString(),
          feeAmountSantim: o.feeAmountSantim.toString(),
          tipAmountSantim: o.tipAmountSantim.toString(),
          totalPayableSantim: o.totalPayableSantim.toString(),
        })),
        meta: { page, pageSize, total },
      });
    } catch (err) {
      next(err);
    }
  }
);

adminDashboardRouter.get(
  "/orders/:orderId",
  requirePermission("admin:merchants:read"),
  async (req, res, next) => {
    try {
      const prisma = requirePrisma();
      const order = await prisma.order.findUnique({
        where: { id: String(req.params.orderId) },
        include: {
          merchant: { select: { id: true, businessName: true, displayName: true } },
          branch: { select: { id: true, name: true, code: true } },
          cashier: { select: { id: true, fullName: true } },
          items: true,
          commissionSnapshot: true,
          paymentAttempts: {
            select: {
              id: true,
              channel: true,
              status: true,
              amountRequestedSantim: true,
              providerTxRef: true,
              confirmedAt: true,
              createdAt: true,
              provider: { select: { code: true, name: true } },
            },
            orderBy: { createdAt: "desc" },
          },
        },
      });
      if (!order) {
        throw new AppError("Order not found", 404, "NOT_FOUND");
      }

      res.status(200).json({
        success: true,
        data: {
          ...order,
          subtotalSantim: order.subtotalSantim.toString(),
          discountSantim: order.discountSantim.toString(),
          taxSantim: order.taxSantim.toString(),
          baseAmountSantim: order.baseAmountSantim.toString(),
          feeAmountSantim: order.feeAmountSantim.toString(),
          tipAmountSantim: order.tipAmountSantim.toString(),
          totalPayableSantim: order.totalPayableSantim.toString(),
          items: order.items.map((item) => ({
            ...item,
            unitPriceSantim: item.unitPriceSantim.toString(),
            lineTotalSantim: item.lineTotalSantim.toString(),
          })),
          commissionSnapshot: order.commissionSnapshot
            ? {
                ...order.commissionSnapshot,
                baseAmountSantim: order.commissionSnapshot.baseAmountSantim.toString(),
                platformFeeSantim: order.commissionSnapshot.platformFeeSantim.toString(),
                providerFeeSantim: order.commissionSnapshot.providerFeeSantim.toString(),
                totalFeeSantim: order.commissionSnapshot.totalFeeSantim.toString(),
              }
            : null,
          paymentAttempts: order.paymentAttempts.map((a) => ({
            ...a,
            amountRequestedSantim: a.amountRequestedSantim.toString(),
          })),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

adminDashboardRouter.get(
  "/settlements",
  requirePermission("admin:ledger:read"),
  async (req, res, next) => {
    try {
      const prisma = requirePrisma();
      const { from, to } = parseDateRange(req.query as Record<string, unknown>);
      const { page, pageSize } = parsePagination(req.query as Record<string, unknown>);

      const status = typeof req.query.status === "string" ? req.query.status : undefined;
      const providerCode =
        typeof req.query.providerCode === "string" ? req.query.providerCode : undefined;
      const merchantId =
        typeof req.query.merchantId === "string" && req.query.merchantId.trim()
          ? req.query.merchantId.trim()
          : undefined;

      const where = {
        ...(status && Object.values(SettlementStatus).includes(status as SettlementStatus)
          ? { status: status as SettlementStatus }
          : {}),
        ...(providerCode && Object.values(ProviderCode).includes(providerCode as ProviderCode)
          ? { provider: { code: providerCode as ProviderCode } }
          : {}),
        ...(merchantId ? { merchantId } : {}),
        ...(from || to
          ? { createdAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } }
          : {}),
      };

      const [items, total, summaryGroups] = await Promise.all([
        prisma.settlement.findMany({
          where,
          include: {
            merchant: { select: { id: true, displayName: true } },
            provider: { select: { code: true, name: true } },
            _count: { select: { items: true } },
          },
          orderBy: { createdAt: "desc" },
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        prisma.settlement.count({ where }),
        prisma.settlement.groupBy({
          by: ["status"],
          _count: true,
          _sum: { grossSantim: true, providerFeeSantim: true, netSettledSantim: true },
        }),
      ]);

      res.status(200).json({
        success: true,
        data: items.map((s) => ({
          ...s,
          grossSantim: s.grossSantim.toString(),
          providerFeeSantim: s.providerFeeSantim.toString(),
          netSettledSantim: s.netSettledSantim.toString(),
        })),
        summary: summaryGroups.map((g) => ({
          status: g.status,
          count: g._count,
          grossSantim: (g._sum.grossSantim ?? 0n).toString(),
          providerFeeSantim: (g._sum.providerFeeSantim ?? 0n).toString(),
          netSettledSantim: (g._sum.netSettledSantim ?? 0n).toString(),
        })),
        meta: { page, pageSize, total },
      });
    } catch (err) {
      next(err);
    }
  }
);

adminDashboardRouter.get(
  "/tips",
  requirePermission("admin:ledger:read"),
  async (req, res, next) => {
    try {
      const prisma = requirePrisma();
      const { from, to } = parseDateRange(req.query as Record<string, unknown>);
      const { page, pageSize } = parsePagination(req.query as Record<string, unknown>);
      const status = typeof req.query.status === "string" ? req.query.status : undefined;

      const where = {
        ...(status && Object.values(TipStatus).includes(status as TipStatus)
          ? { status: status as TipStatus }
          : {}),
        ...(from || to
          ? { createdAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } }
          : {}),
      };

      const [items, total, tipAccounts] = await Promise.all([
        prisma.tip.findMany({
          where,
          include: {
            order: { select: { id: true, referenceCode: true } },
            merchant: { select: { id: true, displayName: true } },
            branch: { select: { id: true, name: true } },
            cashier: { select: { id: true, fullName: true } },
          },
          orderBy: { createdAt: "desc" },
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        prisma.tip.count({ where }),
        prisma.ledgerAccount.findMany({
          where: { accountType: LedgerAccountType.CASHIER_TIPS },
          include: {
            merchant: { select: { displayName: true } },
            user: { select: { id: true, fullName: true } },
          },
          take: 50,
        }),
      ]);

      const tipAccountIds = tipAccounts.map((a) => a.id);
      const entrySums =
        tipAccountIds.length > 0
          ? await prisma.ledgerEntry.groupBy({
              by: ["ledgerAccountId", "direction"],
              where: { ledgerAccountId: { in: tipAccountIds } },
              _sum: { amountSantim: true },
            })
          : [];

      const sumMap = new Map<string, { debit: bigint; credit: bigint }>();
      for (const row of entrySums) {
        const cur = sumMap.get(row.ledgerAccountId) ?? { debit: 0n, credit: 0n };
        if (row.direction === LedgerDirection.DEBIT) cur.debit = row._sum.amountSantim ?? 0n;
        else cur.credit = row._sum.amountSantim ?? 0n;
        sumMap.set(row.ledgerAccountId, cur);
      }

      const cashierWallets = tipAccounts.map((acc) => {
        const sums = sumMap.get(acc.id) ?? { debit: 0n, credit: 0n };
        const balance = computeNormalBalanceSantim(
          acc.accountType,
          sums.debit,
          sums.credit
        );
        return {
          ledgerAccountId: acc.id,
          cashierName: acc.user?.fullName ?? "Unknown",
          merchantName: acc.merchant?.displayName ?? "—",
          availableSantim: balance.toString(),
          totalEarnedSantim: sums.credit.toString(),
        };
      });

      res.status(200).json({
        success: true,
        data: items.map((t) => ({
          ...t,
          amountSantim: t.amountSantim.toString(),
        })),
        cashierWallets,
        meta: { page, pageSize, total },
      });
    } catch (err) {
      next(err);
    }
  }
);

adminDashboardRouter.get(
  "/payment-providers",
  requirePermission("admin:pricing:read"),
  async (_req, res, next) => {
    try {
      const prisma = requirePrisma();
      const [providers, attemptStats] = await Promise.all([
        prisma.paymentProvider.findMany({ orderBy: { code: "asc" } }),
        prisma.paymentAttempt.groupBy({
          by: ["providerId", "status"],
          _count: true,
          _sum: { amountRequestedSantim: true },
        }),
      ]);

      const formatted = providers.map((p) => {
        const rows = attemptStats.filter((s) => s.providerId === p.id);
        const totalAttempts = rows.reduce((sum, r) => sum + r._count, 0);
        const successfulRow = rows.find((r) => r.status === PaymentAttemptStatus.SUCCESSFUL);
        return {
          ...p,
          totalAttempts,
          successfulAttempts: successfulRow?._count ?? 0,
          successfulVolumeSantim: (
            successfulRow?._sum.amountRequestedSantim ?? 0n
          ).toString(),
        };
      });

      res.status(200).json({ success: true, data: formatted });
    } catch (err) {
      next(err);
    }
  }
);

adminDashboardRouter.get(
  "/staff",
  requirePermission("admin:merchants:read"),
  async (req, res, next) => {
    try {
      const prisma = requirePrisma();
      const { page, pageSize } = parsePagination(req.query as Record<string, unknown>);
      const role = typeof req.query.role === "string" ? req.query.role : undefined;
      const status = typeof req.query.status === "string" ? req.query.status : undefined;
      const q = typeof req.query.q === "string" ? req.query.q.trim() : undefined;

      const where = {
        ...(role && Object.values(RoleCode).includes(role as RoleCode)
          ? { role: role as RoleCode }
          : {}),
        ...(status && Object.values(UserStatus).includes(status as UserStatus)
          ? { status: status as UserStatus }
          : {}),
        ...(q
          ? {
              OR: [
                { fullName: { contains: q } },
                { email: { contains: q } },
                { phone: { contains: q } },
              ],
            }
          : {}),
      };

      const [users, total, rolePermissionsRows] = await Promise.all([
        prisma.user.findMany({
          where,
          select: {
            id: true,
            merchantId: true,
            role: true,
            fullName: true,
            phone: true,
            email: true,
            status: true,
            preferredLanguage: true,
            lastLoginAt: true,
            lockedUntil: true,
            createdAt: true,
            merchant: { select: { id: true, displayName: true } },
            _count: {
              select: {
                branchAssignments: { where: { isActive: true } },
                sessions: { where: { revokedAt: null } },
              },
            },
          },
          orderBy: { createdAt: "desc" },
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        prisma.user.count({ where }),
        prisma.rolePermission.findMany({
          include: { permission: { select: { code: true } } },
          orderBy: { role: "asc" },
        }),
      ]);

      const rolePermissions: Record<string, string[]> = {};
      for (const rp of rolePermissionsRows) {
        if (!rolePermissions[rp.role]) rolePermissions[rp.role] = [];
        rolePermissions[rp.role].push(rp.permission.code);
      }

      res.status(200).json({
        success: true,
        data: users,
        rolePermissions,
        meta: { page, pageSize, total },
      });
    } catch (err) {
      next(err);
    }
  }
);

adminDashboardRouter.get(
  "/reports",
  requirePermission("admin:ledger:read"),
  async (req, res, next) => {
    try {
      const prisma = requirePrisma();
      const { from, to } = parseDateRange(req.query as Record<string, unknown>);
      const dateWhere =
        from || to
          ? { createdAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } }
          : {};

      const [merchants, orderAggs, providers, attemptAggs, ledgerAccounts] = await Promise.all([
        prisma.merchant.findMany({
          select: {
            id: true,
            displayName: true,
            status: true,
            industry: { select: { name: true } },
          },
        }),
        prisma.order.groupBy({
          by: ["merchantId", "status"],
          where: dateWhere,
          _count: true,
          _sum: {
            baseAmountSantim: true,
            taxSantim: true,
            feeAmountSantim: true,
            tipAmountSantim: true,
            totalPayableSantim: true,
          },
        }),
        prisma.paymentProvider.findMany({ select: { id: true, code: true, name: true } }),
        prisma.paymentAttempt.groupBy({
          by: ["providerId", "status"],
          where: dateWhere,
          _count: true,
          _sum: { amountRequestedSantim: true },
        }),
        prisma.ledgerAccount.findMany({
          where: {
            accountType: {
              in: [
                LedgerAccountType.PROVIDER_CLEARING,
                LedgerAccountType.MERCHANT_PROCEEDS,
                LedgerAccountType.CASHIER_TIPS,
                LedgerAccountType.PLATFORM_FEE_REVENUE,
                LedgerAccountType.PROVIDER_FEE_PAYABLE,
                LedgerAccountType.PAYOUT_HOLD_CLEARING,
                LedgerAccountType.CASH_CLEARING,
              ],
            },
          },
          select: { id: true, accountType: true },
        }),
      ]);

      const accIds = ledgerAccounts.map((a) => a.id);
      const entryAggs =
        accIds.length > 0
          ? await prisma.ledgerEntry.groupBy({
              by: ["ledgerAccountId", "direction"],
              where: { ledgerAccountId: { in: accIds } },
              _sum: { amountSantim: true },
            })
          : [];

      const entryByAcc = new Map<string, { debit: bigint; credit: bigint }>();
      for (const e of entryAggs) {
        const cur = entryByAcc.get(e.ledgerAccountId) ?? { debit: 0n, credit: 0n };
        if (e.direction === LedgerDirection.DEBIT) cur.debit = e._sum.amountSantim ?? 0n;
        else cur.credit = e._sum.amountSantim ?? 0n;
        entryByAcc.set(e.ledgerAccountId, cur);
      }

      const ledgerByCategory = new Map<
        LedgerAccountType,
        { normalBalance: string; totalSantim: bigint }
      >();
      for (const acc of ledgerAccounts) {
        const sums = entryByAcc.get(acc.id) ?? { debit: 0n, credit: 0n };
        const bal = computeNormalBalanceSantim(acc.accountType, sums.debit, sums.credit);
        const cur = ledgerByCategory.get(acc.accountType) ?? {
          normalBalance: getNormalBalance(acc.accountType),
          totalSantim: 0n,
        };
        cur.totalSantim += bal;
        ledgerByCategory.set(acc.accountType, cur);
      }

      const byMerchant = merchants.map((m) => {
        const rows = orderAggs.filter((r) => r.merchantId === m.id);
        const paidRow = rows.find((r) => r.status === OrderStatus.PAID);
        const orderCount = rows.reduce((acc, r) => acc + r._count, 0);
        return {
          merchantId: m.id,
          displayName: m.displayName,
          industryName: m.industry.name,
          status: m.status,
          orderCount,
          paidOrderCount: paidRow?._count ?? 0,
          grossSalesSantim: (paidRow?._sum.baseAmountSantim ?? 0n).toString(),
          taxSantim: (paidRow?._sum.taxSantim ?? 0n).toString(),
          feeSantim: (paidRow?._sum.feeAmountSantim ?? 0n).toString(),
          tipSantim: (paidRow?._sum.tipAmountSantim ?? 0n).toString(),
        };
      });

      const byProvider = providers.map((p) => {
        const rows = attemptAggs.filter((a) => a.providerId === p.id);
        const okRow = rows.find((a) => a.status === PaymentAttemptStatus.SUCCESSFUL);
        return {
          providerCode: p.code,
          providerName: p.name,
          attemptCount: rows.reduce((acc, r) => acc + r._count, 0),
          successfulCount: okRow?._count ?? 0,
          successfulVolumeSantim: (okRow?._sum.amountRequestedSantim ?? 0n).toString(),
        };
      });

      res.status(200).json({
        success: true,
        data: {
          byMerchant,
          byProvider,
          ledgerSummary: Array.from(ledgerByCategory.entries()).map(([accountType, v]) => ({
            accountType,
            normalBalance: v.normalBalance,
            totalSantim: v.totalSantim.toString(),
          })),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

adminDashboardRouter.get(
  "/notifications",
  requirePermission("admin:merchants:read"),
  async (_req, res, next) => {
    try {
      const prisma = requirePrisma();
      const [
        pendingMerchantsCount,
        unknownAttemptsCount,
        discrepancySettlementsCount,
        recentNotifications,
      ] = await Promise.all([
        prisma.merchant.count({ where: { status: MerchantStatus.PENDING_REVIEW } }),
        prisma.paymentAttempt.count({
          where: { status: PaymentAttemptStatus.UNKNOWN_RECONCILIATION_REQUIRED },
        }),
        prisma.settlement.count({ where: { status: SettlementStatus.DISCREPANCY } }),
        prisma.notification.findMany({
          take: 15,
          orderBy: { createdAt: "desc" },
          include: { merchant: { select: { displayName: true } } },
        }),
      ]);

      const alerts: Array<{
        id: string;
        severity: "warning" | "info" | "danger";
        title: string;
        route: string;
      }> = [];
      if (pendingMerchantsCount > 0) {
        alerts.push({
          id: "pending-merchants",
          severity: "warning",
          title: `${pendingMerchantsCount} merchant registration(s) awaiting approval`,
          route: "/admin/merchants?status=PENDING_REVIEW",
        });
      }
      if (unknownAttemptsCount > 0) {
        alerts.push({
          id: "unknown-attempts",
          severity: "danger",
          title: `${unknownAttemptsCount} payment attempt(s) require reconciliation`,
          route: "/admin/transactions?status=UNKNOWN_RECONCILIATION_REQUIRED",
        });
      }
      if (discrepancySettlementsCount > 0) {
        alerts.push({
          id: "settlement-discrepancy",
          severity: "danger",
          title: `${discrepancySettlementsCount} settlement batch(es) flagged with discrepancy`,
          route: "/admin/settlements?status=DISCREPANCY",
        });
      }

      res.status(200).json({
        success: true,
        data: {
          alertCount: alerts.length,
          alerts,
          smsLogs: recentNotifications,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

adminDashboardRouter.get(
  "/search",
  requirePermission("admin:merchants:read"),
  async (req, res, next) => {
    try {
      const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
      if (q.length < 2) {
        res.status(200).json({
          success: true,
          data: { merchants: [], orders: [], transactions: [] },
        });
        return;
      }

      const prisma = requirePrisma();
      const [merchants, orders, transactions] = await Promise.all([
        prisma.merchant.findMany({
          where: {
            OR: [{ businessName: { contains: q } }, { displayName: { contains: q } }],
          },
          select: { id: true, displayName: true, status: true },
          take: 5,
        }),
        prisma.order.findMany({
          where: { referenceCode: { contains: q } },
          select: { id: true, referenceCode: true, status: true, totalPayableSantim: true },
          take: 5,
        }),
        prisma.paymentAttempt.findMany({
          where: {
            OR: [{ providerTxRef: { contains: q } }, { idempotencyKey: { contains: q } }],
          },
          select: {
            id: true,
            status: true,
            amountRequestedSantim: true,
            order: { select: { referenceCode: true } },
          },
          take: 5,
        }),
      ]);

      res.status(200).json({
        success: true,
        data: {
          merchants,
          orders: orders.map((o) => ({
            ...o,
            totalPayableSantim: o.totalPayableSantim.toString(),
          })),
          transactions: transactions.map((t) => ({
            ...t,
            amountRequestedSantim: t.amountRequestedSantim.toString(),
          })),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);
