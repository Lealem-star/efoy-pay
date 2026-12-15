import { Router } from "express";
import { z } from "zod";
import { getPrismaClient } from "../../config/prisma.js";
import { RecordStatus, RoleCode } from "../../generated/prisma/enums.js";
import {
  assertBranchAccess,
  authenticate,
  requireMerchantScope,
  requirePermission,
  requireRole,
} from "../../middleware/auth.js";
import { AppError } from "../../utils/appError.js";
import { writeAuditLog } from "../../utils/audit.js";
import { parseSchema } from "../../utils/validate.js";

export const catalogRouter = Router();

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

const createCategorySchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    sortOrder: z.number().int().min(0).max(10000).optional(),
  })
  .strict();

const updateCategorySchema = z
  .object({
    name: z.string().trim().min(1).max(100).optional(),
    sortOrder: z.number().int().min(0).max(10000).optional(),
    status: z.enum([RecordStatus.ACTIVE, RecordStatus.INACTIVE]).optional(),
  })
  .strict();

const createItemSchema = z
  .object({
    categoryId: z.string().min(1).max(32),
    name: z.string().trim().min(1).max(150),
    sku: z.string().trim().max(64).optional(),
    unitLabel: z.string().trim().max(32).optional(),
    priceSantim: santimSchema.refine((v) => v > 0n, "Price must be greater than 0 santim"),
    isAvailable: z.boolean().optional(),
  })
  .strict();

const updateItemSchema = z
  .object({
    categoryId: z.string().min(1).max(32).optional(),
    name: z.string().trim().min(1).max(150).optional(),
    sku: z.string().trim().max(64).nullable().optional(),
    unitLabel: z.string().trim().max(32).nullable().optional(),
    priceSantim: santimSchema
      .refine((v) => v > 0n, "Price must be greater than 0 santim")
      .optional(),
    isAvailable: z.boolean().optional(),
    status: z.enum([RecordStatus.ACTIVE, RecordStatus.INACTIVE]).optional(),
  })
  .strict();

const branchOverrideSchema = z
  .object({
    priceOverrideSantim: santimSchema
      .refine((v) => v > 0n, "Override price must be greater than 0 santim")
      .nullable()
      .optional(),
    isAvailable: z.boolean(),
  })
  .strict();

catalogRouter.get("/catalog", authenticate, requirePermission("catalog:read"), async (req, res, next) => {
  try {
    const merchantId = requireMerchantScope(req);
    const prisma = requirePrisma();

    let branchId = typeof req.query.branchId === "string" ? req.query.branchId : undefined;
    if (!branchId) {
      if (req.auth!.role === RoleCode.CASHIER) {
        branchId = req.auth!.assignedBranchIds[0];
        if (!branchId) {
          throw new AppError("Cashier has no active branch assignment", 403, "BRANCH_ACCESS_DENIED");
        }
      } else {
        const defaultBranch = await prisma.branch.findFirst({
          where: { merchantId, status: RecordStatus.ACTIVE },
          orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
          select: { id: true },
        });
        branchId = defaultBranch?.id;
      }
    }

    if (branchId) {
      await assertBranchAccess(req.auth!, branchId);
    }

    const categories = await prisma.catalogCategory.findMany({
      where: { merchantId, status: RecordStatus.ACTIVE },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: {
        items: {
          where: { status: RecordStatus.ACTIVE },
          orderBy: { name: "asc" },
          include: branchId
            ? { branchOverrides: { where: { branchId } } }
            : undefined,
        },
      },
    });

    const data = categories.map((cat) => ({
      id: cat.id,
      name: cat.name,
      sortOrder: cat.sortOrder,
      items: cat.items.map((item) => {
        const override =
          "branchOverrides" in item && Array.isArray(item.branchOverrides)
            ? item.branchOverrides[0]
            : undefined;
        const effectivePrice = override?.priceOverrideSantim ?? item.priceSantim;
        const effectiveAvailable = override ? override.isAvailable : item.isAvailable;

        return {
          id: item.id,
          categoryId: item.categoryId,
          name: item.name,
          sku: item.sku,
          unitLabel: item.unitLabel,
          basePriceSantim: item.priceSantim.toString(),
          effectivePriceSantim: effectivePrice.toString(),
          isAvailable: effectiveAvailable,
        };
      }),
    }));

    res.status(200).json({ success: true, data: { branchId: branchId ?? null, categories: data } });
  } catch (err) {
    next(err);
  }
});

catalogRouter.post(
  "/catalog/categories",
  authenticate,
  requireRole(RoleCode.OWNER),
  requirePermission("catalog:write"),
  async (req, res, next) => {
    try {
      const merchantId = requireMerchantScope(req);
      const body = parseSchema(createCategorySchema, req.body);
      const prisma = requirePrisma();

      const existing = await prisma.catalogCategory.findUnique({
        where: { merchantId_name: { merchantId, name: body.name } },
        select: { id: true },
      });
      if (existing) {
        throw new AppError(`Category "${body.name}" already exists`, 409, "CONFLICT");
      }

      const category = await prisma.$transaction(async (tx) => {
        const created = await tx.catalogCategory.create({
          data: {
            merchantId,
            name: body.name,
            sortOrder: body.sortOrder ?? 0,
          },
        });

        await writeAuditLog(tx, {
          merchantId,
          actorUserId: req.auth!.userId,
          actorRole: req.auth!.role,
          action: "CATALOG_CATEGORY_CREATED",
          entityType: "CatalogCategory",
          entityId: created.id,
          metadata: { name: created.name },
          ipAddress: req.ip ?? null,
        });

        return created;
      });

      res.status(201).json({ success: true, data: category });
    } catch (err) {
      next(err);
    }
  }
);

catalogRouter.patch(
  "/catalog/categories/:categoryId",
  authenticate,
  requireRole(RoleCode.OWNER),
  requirePermission("catalog:write"),
  async (req, res, next) => {
    try {
      const merchantId = requireMerchantScope(req);
      const categoryId = String(req.params.categoryId);
      const body = parseSchema(updateCategorySchema, req.body);
      const prisma = requirePrisma();

      const existing = await prisma.catalogCategory.findUnique({
        where: { id: categoryId },
        select: { id: true, merchantId: true },
      });
      if (!existing || existing.merchantId !== merchantId) {
        throw new AppError("Category not found in your merchant scope", 404, "NOT_FOUND");
      }

      const updated = await prisma.$transaction(async (tx) => {
        const cat = await tx.catalogCategory.update({
          where: { id: categoryId },
          data: {
            ...(body.name !== undefined ? { name: body.name } : {}),
            ...(body.sortOrder !== undefined ? { sortOrder: body.sortOrder } : {}),
            ...(body.status !== undefined ? { status: body.status } : {}),
          },
        });

        await writeAuditLog(tx, {
          merchantId,
          actorUserId: req.auth!.userId,
          actorRole: req.auth!.role,
          action: "CATALOG_CATEGORY_UPDATED",
          entityType: "CatalogCategory",
          entityId: categoryId,
          metadata: body,
          ipAddress: req.ip ?? null,
        });

        return cat;
      });

      res.status(200).json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

catalogRouter.post(
  "/catalog/items",
  authenticate,
  requireRole(RoleCode.OWNER),
  requirePermission("catalog:write"),
  async (req, res, next) => {
    try {
      const merchantId = requireMerchantScope(req);
      const body = parseSchema(createItemSchema, req.body);
      const prisma = requirePrisma();

      const category = await prisma.catalogCategory.findUnique({
        where: { id: body.categoryId },
        select: { id: true, merchantId: true, status: true },
      });
      if (!category || category.merchantId !== merchantId || category.status !== RecordStatus.ACTIVE) {
        throw new AppError("Active category not found in your merchant scope", 404, "NOT_FOUND");
      }

      const item = await prisma.$transaction(async (tx) => {
        const created = await tx.catalogItem.create({
          data: {
            merchantId,
            categoryId: category.id,
            name: body.name,
            sku: body.sku ?? null,
            unitLabel: body.unitLabel ?? null,
            priceSantim: body.priceSantim,
            isAvailable: body.isAvailable ?? true,
          },
        });

        await writeAuditLog(tx, {
          merchantId,
          actorUserId: req.auth!.userId,
          actorRole: req.auth!.role,
          action: "CATALOG_ITEM_CREATED",
          entityType: "CatalogItem",
          entityId: created.id,
          metadata: { name: created.name, priceSantim: created.priceSantim.toString() },
          ipAddress: req.ip ?? null,
        });

        return created;
      });

      res.status(201).json({
        success: true,
        data: { ...item, priceSantim: item.priceSantim.toString() },
      });
    } catch (err) {
      next(err);
    }
  }
);

catalogRouter.patch(
  "/catalog/items/:itemId",
  authenticate,
  requireRole(RoleCode.OWNER),
  requirePermission("catalog:write"),
  async (req, res, next) => {
    try {
      const merchantId = requireMerchantScope(req);
      const itemId = String(req.params.itemId);
      const body = parseSchema(updateItemSchema, req.body);
      const prisma = requirePrisma();

      const existing = await prisma.catalogItem.findUnique({
        where: { id: itemId },
        select: { id: true, merchantId: true },
      });
      if (!existing || existing.merchantId !== merchantId) {
        throw new AppError("Catalog item not found in your merchant scope", 404, "NOT_FOUND");
      }

      if (body.categoryId) {
        const cat = await prisma.catalogCategory.findUnique({
          where: { id: body.categoryId },
          select: { id: true, merchantId: true, status: true },
        });
        if (!cat || cat.merchantId !== merchantId || cat.status !== RecordStatus.ACTIVE) {
          throw new AppError("Active category not found in your merchant scope", 404, "NOT_FOUND");
        }
      }

      const updated = await prisma.$transaction(async (tx) => {
        const item = await tx.catalogItem.update({
          where: { id: itemId },
          data: {
            ...(body.categoryId !== undefined ? { categoryId: body.categoryId } : {}),
            ...(body.name !== undefined ? { name: body.name } : {}),
            ...(body.sku !== undefined ? { sku: body.sku } : {}),
            ...(body.unitLabel !== undefined ? { unitLabel: body.unitLabel } : {}),
            ...(body.priceSantim !== undefined ? { priceSantim: body.priceSantim } : {}),
            ...(body.isAvailable !== undefined ? { isAvailable: body.isAvailable } : {}),
            ...(body.status !== undefined ? { status: body.status } : {}),
          },
        });

        await writeAuditLog(tx, {
          merchantId,
          actorUserId: req.auth!.userId,
          actorRole: req.auth!.role,
          action: "CATALOG_ITEM_UPDATED",
          entityType: "CatalogItem",
          entityId: itemId,
          metadata: {
            ...(body.name !== undefined ? { name: body.name } : {}),
            ...(body.priceSantim !== undefined ? { priceSantim: body.priceSantim.toString() } : {}),
            ...(body.status !== undefined ? { status: body.status } : {}),
          },
          ipAddress: req.ip ?? null,
        });

        return item;
      });

      res.status(200).json({
        success: true,
        data: { ...updated, priceSantim: updated.priceSantim.toString() },
      });
    } catch (err) {
      next(err);
    }
  }
);

catalogRouter.delete(
  "/catalog/items/:itemId",
  authenticate,
  requireRole(RoleCode.OWNER),
  requirePermission("catalog:write"),
  async (req, res, next) => {
    try {
      const merchantId = requireMerchantScope(req);
      const itemId = String(req.params.itemId);
      const prisma = requirePrisma();

      const existing = await prisma.catalogItem.findUnique({
        where: { id: itemId },
        select: { id: true, merchantId: true },
      });
      if (!existing || existing.merchantId !== merchantId) {
        throw new AppError("Catalog item not found in your merchant scope", 404, "NOT_FOUND");
      }

      await prisma.$transaction(async (tx) => {
        await tx.catalogItem.update({
          where: { id: itemId },
          data: { status: RecordStatus.INACTIVE, isAvailable: false },
        });

        await writeAuditLog(tx, {
          merchantId,
          actorUserId: req.auth!.userId,
          actorRole: req.auth!.role,
          action: "CATALOG_ITEM_ARCHIVED",
          entityType: "CatalogItem",
          entityId: itemId,
          ipAddress: req.ip ?? null,
        });
      });

      res.status(200).json({ success: true, data: { archived: true } });
    } catch (err) {
      next(err);
    }
  }
);

catalogRouter.put(
  "/branches/:branchId/catalog/:itemId",
  authenticate,
  requireRole(RoleCode.OWNER),
  requirePermission("catalog:write"),
  async (req, res, next) => {
    try {
      const merchantId = requireMerchantScope(req);
      const branchId = String(req.params.branchId);
      const itemId = String(req.params.itemId);
      const body = parseSchema(branchOverrideSchema, req.body);
      const prisma = requirePrisma();

      const [branch, item] = await Promise.all([
        prisma.branch.findUnique({ where: { id: branchId }, select: { id: true, merchantId: true } }),
        prisma.catalogItem.findUnique({
          where: { id: itemId },
          select: { id: true, merchantId: true },
        }),
      ]);

      if (!branch || branch.merchantId !== merchantId) {
        throw new AppError("Branch not found in your merchant scope", 404, "NOT_FOUND");
      }
      if (!item || item.merchantId !== merchantId) {
        throw new AppError("Catalog item not found in your merchant scope", 404, "NOT_FOUND");
      }

      const override = await prisma.$transaction(async (tx) => {
        const row = await tx.branchCatalogItem.upsert({
          where: { branchId_catalogItemId: { branchId, catalogItemId: itemId } },
          update: {
            ...(body.priceOverrideSantim !== undefined
              ? { priceOverrideSantim: body.priceOverrideSantim }
              : {}),
            isAvailable: body.isAvailable,
          },
          create: {
            branchId,
            catalogItemId: itemId,
            priceOverrideSantim: body.priceOverrideSantim ?? null,
            isAvailable: body.isAvailable,
          },
        });

        await writeAuditLog(tx, {
          merchantId,
          actorUserId: req.auth!.userId,
          actorRole: req.auth!.role,
          action: "BRANCH_CATALOG_OVERRIDE_UPDATED",
          entityType: "BranchCatalogItem",
          entityId: row.id,
          metadata: {
            branchId,
            catalogItemId: itemId,
            isAvailable: body.isAvailable,
          },
          ipAddress: req.ip ?? null,
        });

        return row;
      });

      res.status(200).json({
        success: true,
        data: {
          ...override,
          priceOverrideSantim: override.priceOverrideSantim?.toString() ?? null,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);
