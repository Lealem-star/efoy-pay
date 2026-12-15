import { Router } from "express";
import { z } from "zod";
import { getPrismaClient } from "../../config/prisma.js";
import {
  CommissionFeeType,
  CommissionTierScope,
  IndustryCode,
  ProviderCode,
  RoleCode,
} from "../../generated/prisma/enums.js";
import {
  assertBranchAccess,
  authenticate,
  requireActiveMerchant,
  requireMerchantScope,
  requirePermission,
  requireRole,
} from "../../middleware/auth.js";
import { AppError } from "../../utils/appError.js";
import { writeAuditLog } from "../../utils/audit.js";
import { parseSchema } from "../../utils/validate.js";
import { calculateOrderQuote } from "./pricing.service.js";

export const pricingRouter = Router();

function requirePrisma() {
  const prisma = getPrismaClient();
  if (!prisma) {
    throw new AppError("Database is not configured", 503, "DATABASE_UNAVAILABLE");
  }
  return prisma;
}

const santimSchema = z
  .union([z.string().regex(/^\d+$/), z.number().int().nonnegative()])
  .transform((v) => BigInt(v));

const createRuleSchema = z
  .object({
    scope: z.nativeEnum(CommissionTierScope),
    merchantId: z.string().min(1).max(32).optional(),
    branchId: z.string().min(1).max(32).optional(),
    industryCode: z.nativeEnum(IndustryCode).optional(),
    providerCode: z.nativeEnum(ProviderCode).optional(),
    feeType: z.nativeEnum(CommissionFeeType),
    platformPercentageBps: z.number().int().min(0).max(5000).default(0),
    platformFixedSantim: santimSchema.default(0n),
    providerPercentageBps: z.number().int().min(0).max(5000).default(0),
    providerFixedSantim: santimSchema.default(0n),
    minTotalFeeSantim: santimSchema.default(0n),
    maxTotalFeeSantim: santimSchema.nullable().optional(),
  })
  .strict();

const updateRuleSchema = z
  .object({
    isActive: z.boolean().optional(),
    effectiveTo: z.string().datetime().nullable().optional(),
  })
  .strict();

// Strict schema rejects any unexpected customer PIN fields
const quoteSchema = z
  .object({
    branchId: z.string().min(1).max(32),
    providerCode: z.nativeEnum(ProviderCode),
    baseAmountSantim: santimSchema.refine((v) => v > 0n, "baseAmountSantim must be > 0"),
    discountSantim: santimSchema.default(0n),
    tipAmountSantim: santimSchema.default(0n),
  })
  .strict();

function serializeRule(rule: {
  platformFixedSantim: bigint;
  providerFixedSantim: bigint;
  minTotalFeeSantim: bigint;
  maxTotalFeeSantim: bigint | null;
  [k: string]: unknown;
}) {
  return {
    ...rule,
    platformFixedSantim: rule.platformFixedSantim.toString(),
    providerFixedSantim: rule.providerFixedSantim.toString(),
    minTotalFeeSantim: rule.minTotalFeeSantim.toString(),
    maxTotalFeeSantim: rule.maxTotalFeeSantim?.toString() ?? null,
  };
}

pricingRouter.get(
  "/admin/commission-rules",
  authenticate,
  requireRole(RoleCode.SUPER_ADMIN),
  requirePermission("admin:pricing:read"),
  async (_req, res, next) => {
    try {
      const prisma = requirePrisma();
      const rules = await prisma.commissionRule.findMany({
        include: {
          industry: { select: { code: true, name: true } },
          provider: { select: { code: true, name: true } },
          merchant: { select: { id: true, displayName: true } },
          branch: { select: { id: true, name: true, code: true } },
        },
        orderBy: [{ scope: "asc" }, { createdAt: "desc" }],
      });
      res.status(200).json({ success: true, data: rules.map(serializeRule) });
    } catch (err) {
      next(err);
    }
  }
);

pricingRouter.post(
  "/admin/commission-rules",
  authenticate,
  requireRole(RoleCode.SUPER_ADMIN),
  requirePermission("admin:pricing:write"),
  async (req, res, next) => {
    try {
      const body = parseSchema(createRuleSchema, req.body);
      if (
        body.maxTotalFeeSantim !== null &&
        body.maxTotalFeeSantim !== undefined &&
        body.maxTotalFeeSantim < body.minTotalFeeSantim
      ) {
        throw new AppError(
          "maxTotalFeeSantim must be greater than or equal to minTotalFeeSantim",
          400,
          "VALIDATION_ERROR"
        );
      }
      const prisma = requirePrisma();

      if (body.scope === CommissionTierScope.BRANCH_OVERRIDE && (!body.merchantId || !body.branchId)) {
        throw new AppError(
          "BRANCH_OVERRIDE rules require both merchantId and branchId",
          400,
          "VALIDATION_ERROR"
        );
      }
      if (body.scope === CommissionTierScope.MERCHANT && (!body.merchantId || body.branchId)) {
        throw new AppError(
          "MERCHANT rules require merchantId and must not specify branchId",
          400,
          "VALIDATION_ERROR"
        );
      }
      if (
        body.scope === CommissionTierScope.INDUSTRY &&
        (!body.industryCode || body.merchantId || body.branchId)
      ) {
        throw new AppError(
          "INDUSTRY rules require industryCode without merchantId or branchId",
          400,
          "VALIDATION_ERROR"
        );
      }
      if (
        body.scope === CommissionTierScope.GLOBAL &&
        (body.merchantId || body.branchId || body.industryCode)
      ) {
        throw new AppError(
          "GLOBAL rules cannot specify merchantId, branchId, or industryCode",
          400,
          "VALIDATION_ERROR"
        );
      }

      let industryId: string | null = null;
      if (body.industryCode) {
        const ind = await prisma.merchantIndustry.findUnique({
          where: { code: body.industryCode },
          select: { id: true },
        });
        if (!ind) throw new AppError("Industry not found", 404, "NOT_FOUND");
        industryId = ind.id;
      }

      let providerId: string | null = null;
      if (body.providerCode) {
        if (body.providerCode === ProviderCode.CASH) {
          throw new AppError("Cash sales do not incur commission rules", 400, "VALIDATION_ERROR");
        }
        const prov = await prisma.paymentProvider.findUnique({
          where: { code: body.providerCode },
          select: { id: true },
        });
        if (!prov) throw new AppError("Payment provider not found", 404, "NOT_FOUND");
        providerId = prov.id;
      }

      if (body.branchId) {
        const branch = await prisma.branch.findUnique({
          where: { id: body.branchId },
          select: { merchantId: true },
        });
        if (!branch || branch.merchantId !== body.merchantId) {
          throw new AppError("Branch does not belong to specified merchant", 400, "VALIDATION_ERROR");
        }
      }

      const rule = await prisma.$transaction(async (tx) => {
        const created = await tx.commissionRule.create({
          data: {
            scope: body.scope,
            merchantId: body.merchantId ?? null,
            branchId: body.branchId ?? null,
            industryId,
            providerId,
            feeType: body.feeType,
            platformPercentageBps: body.platformPercentageBps,
            platformFixedSantim: body.platformFixedSantim,
            providerPercentageBps: body.providerPercentageBps,
            providerFixedSantim: body.providerFixedSantim,
            minTotalFeeSantim: body.minTotalFeeSantim,
            maxTotalFeeSantim: body.maxTotalFeeSantim ?? null,
            isActive: true,
            createdById: req.auth!.userId,
          },
        });

        await writeAuditLog(tx, {
          merchantId: body.merchantId ?? null,
          actorUserId: req.auth!.userId,
          actorRole: req.auth!.role,
          action: "COMMISSION_RULE_CREATED",
          entityType: "CommissionRule",
          entityId: created.id,
          metadata: { scope: created.scope, feeType: created.feeType },
          ipAddress: req.ip ?? null,
        });

        return created;
      });

      res.status(201).json({ success: true, data: serializeRule(rule) });
    } catch (err) {
      next(err);
    }
  }
);

pricingRouter.patch(
  "/admin/commission-rules/:ruleId",
  authenticate,
  requireRole(RoleCode.SUPER_ADMIN),
  requirePermission("admin:pricing:write"),
  async (req, res, next) => {
    try {
      const ruleId = String(req.params.ruleId);
      const body = parseSchema(updateRuleSchema, req.body);
      const prisma = requirePrisma();

      const existing = await prisma.commissionRule.findUnique({
        where: { id: ruleId },
        select: { id: true, merchantId: true },
      });
      if (!existing) {
        throw new AppError("Commission rule not found", 404, "NOT_FOUND");
      }

      const updated = await prisma.$transaction(async (tx) => {
        const rule = await tx.commissionRule.update({
          where: { id: ruleId },
          data: {
            ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
            ...(body.effectiveTo !== undefined
              ? { effectiveTo: body.effectiveTo ? new Date(body.effectiveTo) : null }
              : {}),
          },
        });

        await writeAuditLog(tx, {
          merchantId: existing.merchantId,
          actorUserId: req.auth!.userId,
          actorRole: req.auth!.role,
          action: "COMMISSION_RULE_UPDATED",
          entityType: "CommissionRule",
          entityId: ruleId,
          metadata: body,
          ipAddress: req.ip ?? null,
        });

        return rule;
      });

      res.status(200).json({ success: true, data: serializeRule(updated) });
    } catch (err) {
      next(err);
    }
  }
);

pricingRouter.get(
  "/merchant/commission-rules",
  authenticate,
  requireRole(RoleCode.OWNER),
  async (req, res, next) => {
    try {
      const merchantId = requireMerchantScope(req);
      const prisma = requirePrisma();
      const merchant = await prisma.merchant.findUnique({
        where: { id: merchantId },
        select: { industryId: true },
      });
      if (!merchant) throw new AppError("Merchant not found", 404, "NOT_FOUND");

      const rules = await prisma.commissionRule.findMany({
        where: {
          isActive: true,
          OR: [
            { merchantId },
            { scope: CommissionTierScope.INDUSTRY, industryId: merchant.industryId },
            { scope: CommissionTierScope.GLOBAL },
          ],
        },
        include: { provider: { select: { code: true, name: true } } },
        orderBy: { scope: "asc" },
      });

      res.status(200).json({ success: true, data: rules.map(serializeRule) });
    } catch (err) {
      next(err);
    }
  }
);

pricingRouter.post(
  "/pricing/quote",
  authenticate,
  requireRole(RoleCode.OWNER, RoleCode.CASHIER),
  requirePermission("pricing:quote"),
  requireActiveMerchant,
  async (req, res, next) => {
    try {
      const merchantId = requireMerchantScope(req);
      const body = parseSchema(quoteSchema, req.body);
      await assertBranchAccess(req.auth!, body.branchId);

      const quote = await calculateOrderQuote({
        merchantId,
        branchId: body.branchId,
        providerCode: body.providerCode,
        baseAmountSantim: body.baseAmountSantim,
        discountSantim: body.discountSantim,
        tipAmountSantim: body.tipAmountSantim,
      });

      res.status(200).json({ success: true, data: quote });
    } catch (err) {
      next(err);
    }
  }
);
