import { Router } from "express";
import { z } from "zod";
import { getPrismaClient } from "../../config/prisma.js";
import {
  IndustryCode,
  LedgerAccountType,
  MerchantStatus,
  RoleCode,
  WalletType,
} from "../../generated/prisma/enums.js";
import { authenticate, requirePermission, requireRole } from "../../middleware/auth.js";
import { AppError } from "../../utils/appError.js";
import { writeAuditLog } from "../../utils/audit.js";
import { parseSchema } from "../../utils/validate.js";
import { adminDashboardRouter } from "./admin.dashboard.routes.js";

export const adminRouter = Router();

adminRouter.use(authenticate, requireRole(RoleCode.SUPER_ADMIN));
adminRouter.use(adminDashboardRouter);

function requirePrisma() {
  const prisma = getPrismaClient();
  if (!prisma) {
    throw new AppError("Database is not configured", 503, "DATABASE_UNAVAILABLE");
  }
  return prisma;
}

const updateIndustrySchema = z
  .object({
    defaultTippingEnabled: z.boolean().optional(),
    isActive: z.boolean().optional(),
    allowedMetadataKeys: z.array(z.string().min(1).max(40)).optional(),
  })
  .strict();

const updateMerchantStatusSchema = z
  .object({
    status: z.enum([MerchantStatus.ACTIVE, MerchantStatus.SUSPENDED, MerchantStatus.REJECTED]),
    reason: z.string().max(255).optional(),
  })
  .strict();

adminRouter.get(
  "/industries",
  requirePermission("admin:industries:read"),
  async (_req, res, next) => {
    try {
      const prisma = requirePrisma();
      const industries = await prisma.merchantIndustry.findMany({
        orderBy: { code: "asc" },
      });
      res.status(200).json({ success: true, data: industries });
    } catch (err) {
      next(err);
    }
  }
);

adminRouter.patch(
  "/industries/:code",
  requirePermission("admin:industries:write"),
  async (req, res, next) => {
    try {
      const code = req.params.code as IndustryCode;
      if (!Object.values(IndustryCode).includes(code)) {
        throw new AppError("Invalid industry code", 400, "VALIDATION_ERROR");
      }
      const body = parseSchema(updateIndustrySchema, req.body);
      const prisma = requirePrisma();

      const updated = await prisma.$transaction(async (tx) => {
        const ind = await tx.merchantIndustry.update({
          where: { code },
          data: {
            ...(body.defaultTippingEnabled !== undefined
              ? { defaultTippingEnabled: body.defaultTippingEnabled }
              : {}),
            ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
            ...(body.allowedMetadataKeys !== undefined
              ? { allowedMetadataKeys: body.allowedMetadataKeys }
              : {}),
          },
        });

        await writeAuditLog(tx, {
          actorUserId: req.auth!.userId,
          actorRole: req.auth!.role,
          action: "INDUSTRY_UPDATED",
          entityType: "MerchantIndustry",
          entityId: ind.id,
          metadata: body,
          ipAddress: req.ip ?? null,
        });

        return ind;
      });

      res.status(200).json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

adminRouter.get(
  "/merchants",
  requirePermission("admin:merchants:read"),
  async (req, res, next) => {
    try {
      const prisma = requirePrisma();
      const status = typeof req.query.status === "string" ? req.query.status : undefined;
      const q = typeof req.query.q === "string" ? req.query.q.trim() : undefined;
      const page = Math.max(1, Number.parseInt(String(req.query.page ?? "1"), 10) || 1);
      const pageSize = Math.min(
        100,
        Math.max(1, Number.parseInt(String(req.query.pageSize ?? "20"), 10) || 20)
      );

      const where = {
        ...(status && Object.values(MerchantStatus).includes(status as MerchantStatus)
          ? { status: status as MerchantStatus }
          : {}),
        ...(q
          ? {
              OR: [{ businessName: { contains: q } }, { displayName: { contains: q } }],
            }
          : {}),
      };

      const [items, total] = await Promise.all([
        prisma.merchant.findMany({
          where,
          include: {
            industry: { select: { code: true, name: true } },
            _count: { select: { branches: true, users: true } },
          },
          orderBy: { createdAt: "desc" },
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        prisma.merchant.count({ where }),
      ]);

      res.status(200).json({
        success: true,
        data: items,
        meta: { page, pageSize, total },
      });
    } catch (err) {
      next(err);
    }
  }
);

adminRouter.get(
  "/merchants/:merchantId",
  requirePermission("admin:merchants:read"),
  async (req, res, next) => {
    try {
      const prisma = requirePrisma();
      const merchant = await prisma.merchant.findUnique({
        where: { id: String(req.params.merchantId) },
        include: {
          industry: true,
          branches: true,
          wallets: { select: { id: true, walletType: true, currency: true } },
        },
      });
      if (!merchant) {
        throw new AppError("Merchant not found", 404, "NOT_FOUND");
      }
      res.status(200).json({ success: true, data: merchant });
    } catch (err) {
      next(err);
    }
  }
);

adminRouter.patch(
  "/merchants/:merchantId/status",
  requirePermission("admin:merchants:approve"),
  async (req, res, next) => {
    try {
      const merchantId = String(req.params.merchantId);
      const body = parseSchema(updateMerchantStatusSchema, req.body);
      const prisma = requirePrisma();

      const existing = await prisma.merchant.findUnique({
        where: { id: merchantId },
        select: { id: true, status: true },
      });
      if (!existing) {
        throw new AppError("Merchant not found", 404, "NOT_FOUND");
      }

      const updated = await prisma.$transaction(async (tx) => {
        const merchant = await tx.merchant.update({
          where: { id: merchantId },
          data: {
            status: body.status,
            ...(body.status === MerchantStatus.ACTIVE
              ? { approvedById: req.auth!.userId, approvedAt: new Date() }
              : {}),
          },
        });

        // Provision Merchant Business LedgerAccount + Wallet idempotently on approval
        if (body.status === MerchantStatus.ACTIVE) {
          const accountScopeKey = `MERCHANT_PROCEEDS:${merchantId}:ETB`;
          const ledgerAccount = await tx.ledgerAccount.upsert({
            where: { scopeKey: accountScopeKey },
            update: {},
            create: {
              scopeKey: accountScopeKey,
              accountType: LedgerAccountType.MERCHANT_PROCEEDS,
              merchantId,
              currency: "ETB",
            },
          });

          const walletScopeKey = `MERCHANT_BUSINESS:${merchantId}:ETB`;
          await tx.wallet.upsert({
            where: { scopeKey: walletScopeKey },
            update: {},
            create: {
              scopeKey: walletScopeKey,
              merchantId,
              walletType: WalletType.MERCHANT_BUSINESS,
              ledgerAccountId: ledgerAccount.id,
              currency: "ETB",
            },
          });
        }

        // Revoke all active user sessions immediately when merchant is suspended or rejected
        if (
          body.status === MerchantStatus.SUSPENDED ||
          body.status === MerchantStatus.REJECTED
        ) {
          await tx.userSession.updateMany({
            where: {
              revokedAt: null,
              user: { merchantId },
            },
            data: { revokedAt: new Date() },
          });
        }

        await writeAuditLog(tx, {
          merchantId,
          actorUserId: req.auth!.userId,
          actorRole: req.auth!.role,
          action: "MERCHANT_STATUS_CHANGED",
          entityType: "Merchant",
          entityId: merchantId,
          metadata: {
            fromStatus: existing.status,
            toStatus: body.status,
            ...(body.reason ? { reason: body.reason } : {}),
          },
          ipAddress: req.ip ?? null,
        });

        return merchant;
      });

      res.status(200).json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

adminRouter.get(
  "/audit-logs",
  requirePermission("admin:audit:read"),
  async (req, res, next) => {
    try {
      const prisma = requirePrisma();
      const merchantId =
        typeof req.query.merchantId === "string" && req.query.merchantId.trim()
          ? req.query.merchantId.trim()
          : undefined;
      const action =
        typeof req.query.action === "string" && req.query.action.trim()
          ? req.query.action.trim()
          : undefined;
      const entityType =
        typeof req.query.entityType === "string" && req.query.entityType.trim()
          ? req.query.entityType.trim()
          : undefined;
      const q =
        typeof req.query.q === "string" && req.query.q.trim()
          ? req.query.q.trim()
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
        Math.max(1, Number.parseInt(String(req.query.pageSize ?? "25"), 10) || 25)
      );

      const where = {
        ...(merchantId ? { merchantId } : {}),
        ...(action ? { action: { contains: action } } : {}),
        ...(entityType ? { entityType } : {}),
        ...(q
          ? {
              OR: [
                { action: { contains: q } },
                { entityId: { contains: q } },
                { entityType: { contains: q } },
              ],
            }
          : {}),
        ...(fromRaw || toRaw
          ? {
              createdAt: {
                ...(fromRaw && !Number.isNaN(fromRaw.getTime()) ? { gte: fromRaw } : {}),
                ...(toRaw && !Number.isNaN(toRaw.getTime()) ? { lte: toRaw } : {}),
              },
            }
          : {}),
      };

      const [items, total] = await Promise.all([
        prisma.auditLog.findMany({
          where,
          include: {
            actorUser: { select: { fullName: true, email: true } },
            merchant: { select: { displayName: true } },
          },
          orderBy: { createdAt: "desc" },
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        prisma.auditLog.count({ where }),
      ]);

      res.status(200).json({
        success: true,
        data: items,
        meta: { page, pageSize, total },
      });
    } catch (err) {
      next(err);
    }
  }
);
