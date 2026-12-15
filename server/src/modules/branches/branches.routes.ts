import { Router } from "express";
import { z } from "zod";
import { getPrismaClient } from "../../config/prisma.js";
import { RecordStatus, RoleCode } from "../../generated/prisma/enums.js";
import {
  authenticate,
  requireMerchantScope,
  requirePermission,
  requireRole,
} from "../../middleware/auth.js";
import { AppError } from "../../utils/appError.js";
import { writeAuditLog } from "../../utils/audit.js";
import { normalizeEthiopianPhone } from "../../utils/phone.js";
import { parseSchema } from "../../utils/validate.js";

export const branchesRouter = Router();

function requirePrisma() {
  const prisma = getPrismaClient();
  if (!prisma) {
    throw new AppError("Database is not configured", 503, "DATABASE_UNAVAILABLE");
  }
  return prisma;
}

const createBranchSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    code: z
      .string()
      .trim()
      .min(2)
      .max(32)
      .regex(/^[A-Za-z0-9_-]+$/, "Branch code must be alphanumeric with - or _"),
    address: z.string().trim().max(255).optional(),
    phone: z.string().min(9).max(20).optional(),
  })
  .strict();

const updateBranchSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    address: z.string().trim().max(255).nullable().optional(),
    phone: z.string().min(9).max(20).nullable().optional(),
    status: z.enum([RecordStatus.ACTIVE, RecordStatus.INACTIVE]).optional(),
  })
  .strict();

branchesRouter.get(
  "/branches",
  authenticate,
  requirePermission("branch:read"),
  async (req, res, next) => {
    try {
      const merchantId = requireMerchantScope(req);
      const prisma = requirePrisma();

      // Cashiers only see their actively assigned branches; Owners see all merchant branches
      const branches = await prisma.branch.findMany({
        where: {
          merchantId,
          ...(req.auth!.role === RoleCode.CASHIER
            ? { id: { in: req.auth!.assignedBranchIds }, status: RecordStatus.ACTIVE }
            : {}),
        },
        orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
      });

      res.status(200).json({ success: true, data: branches });
    } catch (err) {
      next(err);
    }
  }
);

branchesRouter.post(
  "/branches",
  authenticate,
  requireRole(RoleCode.OWNER),
  requirePermission("branch:write"),
  async (req, res, next) => {
    try {
      const merchantId = requireMerchantScope(req);
      const body = parseSchema(createBranchSchema, req.body);
      const phone = body.phone ? normalizeEthiopianPhone(body.phone) : null;
      const code = body.code.toUpperCase();
      const prisma = requirePrisma();

      const existing = await prisma.branch.findUnique({
        where: { merchantId_code: { merchantId, code } },
        select: { id: true },
      });
      if (existing) {
        throw new AppError(`Branch code "${code}" already exists`, 409, "CONFLICT");
      }

      const branch = await prisma.$transaction(async (tx) => {
        const created = await tx.branch.create({
          data: {
            merchantId,
            name: body.name,
            code,
            address: body.address ?? null,
            phone,
            isDefault: false,
            status: RecordStatus.ACTIVE,
          },
        });

        await writeAuditLog(tx, {
          merchantId,
          actorUserId: req.auth!.userId,
          actorRole: req.auth!.role,
          action: "BRANCH_CREATED",
          entityType: "Branch",
          entityId: created.id,
          metadata: { name: created.name, code: created.code },
          ipAddress: req.ip ?? null,
        });

        return created;
      });

      res.status(201).json({ success: true, data: branch });
    } catch (err) {
      next(err);
    }
  }
);

branchesRouter.patch(
  "/branches/:branchId",
  authenticate,
  requireRole(RoleCode.OWNER),
  requirePermission("branch:write"),
  async (req, res, next) => {
    try {
      const merchantId = requireMerchantScope(req);
      const branchId = String(req.params.branchId);
      const body = parseSchema(updateBranchSchema, req.body);
      const prisma = requirePrisma();

      const existing = await prisma.branch.findUnique({
        where: { id: branchId },
        select: { id: true, merchantId: true, isDefault: true },
      });
      if (!existing || existing.merchantId !== merchantId) {
        throw new AppError("Branch not found in your merchant scope", 404, "NOT_FOUND");
      }

      if (existing.isDefault && body.status === RecordStatus.INACTIVE) {
        throw new AppError("Default branch cannot be deactivated", 400, "VALIDATION_ERROR");
      }

      const phone =
        body.phone === undefined
          ? undefined
          : body.phone === null
            ? null
            : normalizeEthiopianPhone(body.phone);

      const updated = await prisma.$transaction(async (tx) => {
        const branch = await tx.branch.update({
          where: { id: branchId },
          data: {
            ...(body.name !== undefined ? { name: body.name } : {}),
            ...(body.address !== undefined ? { address: body.address } : {}),
            ...(phone !== undefined ? { phone } : {}),
            ...(body.status !== undefined ? { status: body.status } : {}),
          },
        });

        await writeAuditLog(tx, {
          merchantId,
          actorUserId: req.auth!.userId,
          actorRole: req.auth!.role,
          action: "BRANCH_UPDATED",
          entityType: "Branch",
          entityId: branchId,
          metadata: body,
          ipAddress: req.ip ?? null,
        });

        return branch;
      });

      res.status(200).json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);
