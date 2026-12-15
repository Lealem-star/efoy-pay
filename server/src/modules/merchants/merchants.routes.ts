import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { env } from "../../config/env.js";
import { getPrismaClient } from "../../config/prisma.js";
import {
  IndustryCode,
  MerchantStatus,
  RecordStatus,
  RoleCode,
  UserStatus,
} from "../../generated/prisma/enums.js";
import {
  authenticate,
  requireMerchantScope,
  requirePermission,
  requireRole,
} from "../../middleware/auth.js";
import { AppError } from "../../utils/appError.js";
import { writeAuditLog } from "../../utils/audit.js";
import { hashSecret } from "../../utils/crypto.js";
import { normalizeEthiopianPhone } from "../../utils/phone.js";
import { assertStrongPassword, assertValidPinFormat, parseSchema } from "../../utils/validate.js";

export const merchantsRouter = Router();

const registerLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.nodeEnv === "test" ? 1000 : 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: { code: "RATE_LIMITED", message: "Too many registration attempts. Try again later." },
  },
});

function requirePrisma() {
  const prisma = getPrismaClient();
  if (!prisma) {
    throw new AppError("Database is not configured", 503, "DATABASE_UNAVAILABLE");
  }
  return prisma;
}

const registerMerchantSchema = z
  .object({
    businessName: z.string().trim().min(2).max(150),
    displayName: z.string().trim().min(2).max(150),
    industryCode: z.nativeEnum(IndustryCode),
    primaryPhone: z.string().min(9).max(20),
    primaryEmail: z.string().trim().email().max(150).optional(),
    tinNumber: z.string().trim().max(40).optional(),
    tradeLicenseNo: z.string().trim().max(60).optional(),
    defaultBranchName: z.string().trim().min(2).max(120).optional(),
    defaultBranchAddress: z.string().trim().max(255).optional(),
    ownerFullName: z.string().trim().min(2).max(120),
    ownerPassword: z.string().min(10).max(128),
    ownerPin: z.string().regex(/^\d{4,10}$/).optional(),
  })
  .strict();

const updateProfileSchema = z
  .object({
    displayName: z.string().trim().min(2).max(150).optional(),
    tippingEnabled: z.boolean().optional(),
    taxRateBps: z.number().int().min(0).max(5000).optional(),
    maxDiscountBps: z.number().int().min(0).max(10000).optional(),
    receiptFooter: z.string().trim().max(255).nullable().optional(),
  })
  .strict();

merchantsRouter.get("/industries", async (_req, res, next) => {
  try {
    const prisma = requirePrisma();
    const industries = await prisma.merchantIndustry.findMany({
      where: { isActive: true },
      orderBy: { code: "asc" },
      select: {
        code: true,
        name: true,
        defaultTippingEnabled: true,
        allowedMetadataKeys: true,
      },
    });
    res.status(200).json({ success: true, data: industries });
  } catch (err) {
    next(err);
  }
});

merchantsRouter.get(
  "/merchant/settlements",
  authenticate,
  requireRole(RoleCode.OWNER),
  requirePermission("wallet:business:read"),
  async (req, res, next) => {
    try {
      const merchantId = requireMerchantScope(req);
      const prisma = requirePrisma();

      const settlements = await prisma.settlement.findMany({
        where: { merchantId },
        include: {
          provider: { select: { code: true, name: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 50,
      });

      res.status(200).json({
        success: true,
        data: settlements.map((s) => ({
          id: s.id,
          batchRef: s.batchRef,
          providerCode: s.provider.code,
          providerName: s.provider.name,
          periodStart: s.periodStart,
          periodEnd: s.periodEnd,
          grossSantim: s.grossSantim.toString(),
          providerFeeSantim: s.providerFeeSantim.toString(),
          netSettledSantim: s.netSettledSantim.toString(),
          status: s.status,
          settledAt: s.settledAt,
          createdAt: s.createdAt,
        })),
      });
    } catch (err) {
      next(err);
    }
  }
);

merchantsRouter.post("/merchants/register", registerLimiter, async (req, res, next) => {
  try {
    const body = parseSchema(registerMerchantSchema, req.body);
    assertStrongPassword(body.ownerPassword);
    if (body.ownerPin) {
      assertValidPinFormat(body.ownerPin);
    }

    const normalizedPhone = normalizeEthiopianPhone(body.primaryPhone);
    const normalizedEmail = body.primaryEmail?.toLowerCase();
    const prisma = requirePrisma();

    const industry = await prisma.merchantIndustry.findUnique({
      where: { code: body.industryCode },
    });
    if (!industry || !industry.isActive) {
      throw new AppError("Selected industry is not available", 400, "VALIDATION_ERROR");
    }

    const conflict = await prisma.user.findFirst({
      where: {
        OR: [
          { phone: normalizedPhone },
          ...(normalizedEmail ? [{ email: normalizedEmail }] : []),
        ],
      },
      select: { id: true },
    });
    if (conflict) {
      throw new AppError("A user with this phone or email already exists", 409, "CONFLICT");
    }

    const passwordHash = await hashSecret(body.ownerPassword);
    const pinHash = body.ownerPin ? await hashSecret(body.ownerPin) : null;

    const result = await prisma.$transaction(async (tx) => {
      const merchant = await tx.merchant.create({
        data: {
          industryId: industry.id,
          businessName: body.businessName,
          displayName: body.displayName,
          tinNumber: body.tinNumber ?? null,
          tradeLicenseNo: body.tradeLicenseNo ?? null,
          primaryPhone: normalizedPhone,
          primaryEmail: normalizedEmail ?? null,
          status: MerchantStatus.PENDING_REVIEW,
          tippingEnabled: industry.defaultTippingEnabled,
        },
      });

      const branch = await tx.branch.create({
        data: {
          merchantId: merchant.id,
          name: body.defaultBranchName ?? "Main Branch",
          code: "MAIN",
          address: body.defaultBranchAddress ?? null,
          phone: normalizedPhone,
          isDefault: true,
          status: RecordStatus.ACTIVE,
        },
      });

      const owner = await tx.user.create({
        data: {
          merchantId: merchant.id,
          role: RoleCode.OWNER,
          fullName: body.ownerFullName,
          phone: normalizedPhone,
          email: normalizedEmail ?? null,
          passwordHash,
          pinHash,
          status: UserStatus.ACTIVE,
        },
        select: { id: true, fullName: true, phone: true, email: true, role: true },
      });

      await tx.userBranchAssignment.create({
        data: {
          merchantId: merchant.id,
          userId: owner.id,
          branchId: branch.id,
          isPrimary: true,
          isActive: true,
        },
      });

      await writeAuditLog(tx, {
        merchantId: merchant.id,
        actorUserId: owner.id,
        actorRole: RoleCode.OWNER,
        action: "MERCHANT_REGISTERED",
        entityType: "Merchant",
        entityId: merchant.id,
        metadata: { industryCode: industry.code },
        ipAddress: req.ip ?? null,
      });

      return { merchant, branch, owner };
    });

    res.status(201).json({
      success: true,
      data: {
        merchant: result.merchant,
        defaultBranch: result.branch,
        owner: result.owner,
      },
    });
  } catch (err) {
    next(err);
  }
});

merchantsRouter.get(
  "/merchant/profile",
  authenticate,
  requirePermission("merchant:profile:read"),
  async (req, res, next) => {
    try {
      const merchantId = requireMerchantScope(req);
      const prisma = requirePrisma();

      const merchant = await prisma.merchant.findUnique({
        where: { id: merchantId },
        include: {
          industry: {
            select: { code: true, name: true, defaultTippingEnabled: true, allowedMetadataKeys: true },
          },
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

merchantsRouter.patch(
  "/merchant/profile",
  authenticate,
  requireRole(RoleCode.OWNER),
  requirePermission("merchant:profile:write"),
  async (req, res, next) => {
    try {
      const merchantId = requireMerchantScope(req);
      const body = parseSchema(updateProfileSchema, req.body);
      const prisma = requirePrisma();

      const updated = await prisma.$transaction(async (tx) => {
        const merchant = await tx.merchant.update({
          where: { id: merchantId },
          data: {
            ...(body.displayName !== undefined ? { displayName: body.displayName } : {}),
            ...(body.tippingEnabled !== undefined ? { tippingEnabled: body.tippingEnabled } : {}),
            ...(body.taxRateBps !== undefined ? { taxRateBps: body.taxRateBps } : {}),
            ...(body.maxDiscountBps !== undefined ? { maxDiscountBps: body.maxDiscountBps } : {}),
            ...(body.receiptFooter !== undefined ? { receiptFooter: body.receiptFooter } : {}),
          },
        });

        await writeAuditLog(tx, {
          merchantId,
          actorUserId: req.auth!.userId,
          actorRole: req.auth!.role,
          action: "MERCHANT_PROFILE_UPDATED",
          entityType: "Merchant",
          entityId: merchantId,
          metadata: body,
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
