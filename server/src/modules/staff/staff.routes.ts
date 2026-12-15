import { Router } from "express";
import { z } from "zod";
import { requireAuthSecrets } from "../../config/env.js";
import { getPrismaClient } from "../../config/prisma.js";
import {
  LedgerAccountType,
  NotificationStatus,
  RecordStatus,
  RoleCode,
  UserStatus,
  WalletType,
} from "../../generated/prisma/enums.js";
import {
  authenticate,
  requireMerchantScope,
  requirePermission,
  requireRole,
} from "../../middleware/auth.js";
import { AppError } from "../../utils/appError.js";
import { writeAuditLog } from "../../utils/audit.js";
import { generateNumericOtp, hashToken } from "../../utils/crypto.js";
import { maskPhone, normalizeEthiopianPhone } from "../../utils/phone.js";
import { parseSchema } from "../../utils/validate.js";

export const staffRouter = Router();

function requirePrisma() {
  const prisma = getPrismaClient();
  if (!prisma) {
    throw new AppError("Database is not configured", 503, "DATABASE_UNAVAILABLE");
  }
  return prisma;
}

const createStaffSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120),
    phone: z.string().min(9).max(20),
    branchId: z.string().min(1).max(32),
  })
  .strict();

const updateStaffSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120).optional(),
    status: z.enum([UserStatus.ACTIVE, UserStatus.INACTIVE]).optional(),
    branchId: z.string().min(1).max(32).optional(),
  })
  .strict();

staffRouter.get("/staff", authenticate, requireRole(RoleCode.OWNER), requirePermission("staff:read"), async (req, res, next) => {
  try {
    const merchantId = requireMerchantScope(req);
    const branchId = typeof req.query.branchId === "string" ? req.query.branchId : undefined;
    const prisma = requirePrisma();

    const staff = await prisma.user.findMany({
      where: {
        merchantId,
        role: RoleCode.CASHIER,
        ...(branchId
          ? { branchAssignments: { some: { branchId, isActive: true } } }
          : {}),
      },
      select: {
        id: true,
        fullName: true,
        phone: true,
        role: true,
        status: true,
        createdAt: true,
        branchAssignments: {
          where: { isActive: true },
          select: {
            branch: { select: { id: true, name: true, code: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    res.status(200).json({
      success: true,
      data: staff.map((s) => ({
        ...s,
        branches: s.branchAssignments.map((b) => b.branch),
        branchAssignments: undefined,
      })),
    });
  } catch (err) {
    next(err);
  }
});

staffRouter.post("/staff", authenticate, requireRole(RoleCode.OWNER), requirePermission("staff:write"), async (req, res, next) => {
  try {
    const merchantId = requireMerchantScope(req);
    const body = parseSchema(createStaffSchema, req.body);
    const phone = normalizeEthiopianPhone(body.phone);
    const { otpPepper } = requireAuthSecrets();
    const prisma = requirePrisma();

    const branch = await prisma.branch.findUnique({
      where: { id: body.branchId },
      select: { id: true, merchantId: true, status: true },
    });
    if (!branch || branch.merchantId !== merchantId) {
      throw new AppError("Branch not found in your merchant scope", 404, "NOT_FOUND");
    }
    if (branch.status !== RecordStatus.ACTIVE) {
      throw new AppError("Cannot assign cashier to an inactive branch", 400, "VALIDATION_ERROR");
    }

    const existingPhone = await prisma.user.findUnique({
      where: { phone },
      select: { id: true },
    });
    if (existingPhone) {
      throw new AppError("A user with this phone number already exists", 409, "CONFLICT");
    }

    const inviteOtp = generateNumericOtp(6);
    const codeHash = hashToken(inviteOtp, otpPepper);
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const cashier = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          merchantId,
          role: RoleCode.CASHIER,
          fullName: body.fullName,
          phone,
          status: UserStatus.INVITED,
        },
        select: { id: true, fullName: true, phone: true, role: true, status: true },
      });

      await tx.userBranchAssignment.create({
        data: {
          merchantId,
          userId: user.id,
          branchId: branch.id,
          isPrimary: true,
          isActive: true,
        },
      });

      // Provision dedicated Cashier Tip LedgerAccount + Wallet (separate from Merchant Proceeds)
      const ledgerScopeKey = `CASHIER_TIPS:${merchantId}:${user.id}:ETB`;
      const tipAccount = await tx.ledgerAccount.create({
        data: {
          scopeKey: ledgerScopeKey,
          accountType: LedgerAccountType.CASHIER_TIPS,
          merchantId,
          userId: user.id,
          currency: "ETB",
        },
      });

      await tx.wallet.create({
        data: {
          scopeKey: `CASHIER_TIP:${merchantId}:${user.id}:ETB`,
          merchantId,
          ownerUserId: user.id,
          walletType: WalletType.CASHIER_TIP,
          ledgerAccountId: tipAccount.id,
          currency: "ETB",
        },
      });

      await tx.otpChallenge.create({
        data: {
          userId: user.id,
          purpose: "INVITE_SET_PIN",
          codeHash,
          expiresAt,
        },
      });

      await tx.notification.create({
        data: {
          merchantId,
          recipientPhone: phone,
          templateKey: "CASHIER_INVITE_PIN",
          payloadSanitized: { phoneMasked: maskPhone(phone), expiresInHours: 24 },
          status: NotificationStatus.QUEUED,
        },
      });

      await writeAuditLog(tx, {
        merchantId,
        actorUserId: req.auth!.userId,
        actorRole: req.auth!.role,
        action: "CASHIER_CREATED",
        entityType: "User",
        entityId: user.id,
        metadata: { branchId: branch.id },
        ipAddress: req.ip ?? null,
      });

      return user;
    });

    res.status(201).json({
      success: true,
      data: {
        ...cashier,
        branchId: branch.id,
        inviteQueued: true,
      },
    });
  } catch (err) {
    next(err);
  }
});

staffRouter.patch("/staff/:userId", authenticate, requireRole(RoleCode.OWNER), requirePermission("staff:write"), async (req, res, next) => {
  try {
    const merchantId = requireMerchantScope(req);
    const targetUserId = String(req.params.userId);
    const body = parseSchema(updateStaffSchema, req.body);
    const prisma = requirePrisma();

    const target = await prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, merchantId: true, role: true, status: true },
    });
    if (!target || target.merchantId !== merchantId || target.role !== RoleCode.CASHIER) {
      throw new AppError("Cashier not found in your merchant scope", 404, "NOT_FOUND");
    }

    if (body.branchId) {
      const branch = await prisma.branch.findUnique({
        where: { id: body.branchId },
        select: { id: true, merchantId: true, status: true },
      });
      if (!branch || branch.merchantId !== merchantId) {
        throw new AppError("Target branch not found in your merchant scope", 404, "NOT_FOUND");
      }
      if (branch.status !== RecordStatus.ACTIVE) {
        throw new AppError("Cannot assign cashier to an inactive branch", 400, "VALIDATION_ERROR");
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: targetUserId },
        data: {
          ...(body.fullName !== undefined ? { fullName: body.fullName } : {}),
          ...(body.status !== undefined ? { status: body.status } : {}),
        },
        select: { id: true, fullName: true, phone: true, role: true, status: true },
      });

      if (body.status === UserStatus.INACTIVE) {
        await tx.userSession.updateMany({
          where: { userId: targetUserId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }

      if (body.branchId) {
        await tx.userBranchAssignment.updateMany({
          where: { userId: targetUserId, isActive: true },
          data: { isActive: false, isPrimary: false, revokedAt: new Date() },
        });

        await tx.userBranchAssignment.upsert({
          where: { userId_branchId: { userId: targetUserId, branchId: body.branchId } },
          update: { isActive: true, isPrimary: true, revokedAt: null, assignedAt: new Date() },
          create: {
            merchantId,
            userId: targetUserId,
            branchId: body.branchId,
            isPrimary: true,
            isActive: true,
          },
        });
      }

      await writeAuditLog(tx, {
        merchantId,
        actorUserId: req.auth!.userId,
        actorRole: req.auth!.role,
        action: "CASHIER_UPDATED",
        entityType: "User",
        entityId: targetUserId,
        metadata: body,
        ipAddress: req.ip ?? null,
      });

      return user;
    });

    res.status(200).json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

staffRouter.post(
  "/staff/:userId/reset-pin-sms",
  authenticate,
  requireRole(RoleCode.OWNER),
  requirePermission("staff:write"),
  async (req, res, next) => {
    try {
      const merchantId = requireMerchantScope(req);
      const targetUserId = String(req.params.userId);
      const { otpPepper } = requireAuthSecrets();
      const prisma = requirePrisma();

      const target = await prisma.user.findUnique({
        where: { id: targetUserId },
        select: { id: true, merchantId: true, role: true, phone: true },
      });
      if (!target || target.merchantId !== merchantId || target.role !== RoleCode.CASHIER) {
        throw new AppError("Cashier not found in your merchant scope", 404, "NOT_FOUND");
      }

      const otp = generateNumericOtp(6);
      const codeHash = hashToken(otp, otpPepper);
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

      await prisma.$transaction(async (tx) => {
        await tx.otpChallenge.updateMany({
          where: { userId: target.id, purpose: "RESET_PIN", consumedAt: null },
          data: { consumedAt: new Date() },
        });

        await tx.otpChallenge.create({
          data: {
            userId: target.id,
            purpose: "RESET_PIN",
            codeHash,
            expiresAt,
          },
        });

        await tx.notification.create({
          data: {
            merchantId,
            recipientPhone: target.phone,
            templateKey: "PIN_RESET_OTP",
            payloadSanitized: { phoneMasked: maskPhone(target.phone), expiresInMinutes: 15 },
            status: NotificationStatus.QUEUED,
          },
        });

        await writeAuditLog(tx, {
          merchantId,
          actorUserId: req.auth!.userId,
          actorRole: req.auth!.role,
          action: "CASHIER_PIN_RESET_SENT",
          entityType: "User",
          entityId: target.id,
          ipAddress: req.ip ?? null,
        });
      });

      res.status(200).json({ success: true, data: { queued: true } });
    } catch (err) {
      next(err);
    }
  }
);
