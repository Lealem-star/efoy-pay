import { Router } from "express";
import { getPrismaClient } from "../../config/prisma.js";
import { ProviderCode, RoleCode } from "../../generated/prisma/enums.js";
import { authenticate, requirePermission, requireRole } from "../../middleware/auth.js";
import { AppError } from "../../utils/appError.js";
import { isAddisPayConfigured } from "./addispay.adapter.js";

export const providersRouter = Router();

function requirePrisma() {
  const prisma = getPrismaClient();
  if (!prisma) {
    throw new AppError("Database is not configured", 503, "DATABASE_UNAVAILABLE");
  }
  return prisma;
}

providersRouter.get(
  "/payment-providers",
  authenticate,
  requireRole(RoleCode.OWNER, RoleCode.CASHIER),
  requirePermission("order:read"),
  async (_req, res, next) => {
    try {
      const prisma = requirePrisma();
      const providers = await prisma.paymentProvider.findMany({
        where: { isActive: true },
        orderBy: { code: "asc" },
        select: {
          id: true,
          code: true,
          name: true,
          supportsQr: true,
          supportsUssdPush: true,
          supportsPayout: true,
          supportsRefund: true,
          defaultExpirySeconds: true,
          isActive: true,
        },
      });

      const addisPayConfigured = isAddisPayConfigured();

      res.status(200).json({
        success: true,
        data: {
          gatewayConfigured: addisPayConfigured,
          providers: providers.map((p) => ({
            ...p,
            operational: p.code === ProviderCode.CASH ? true : addisPayConfigured,
            availabilityReason:
              p.code === ProviderCode.CASH
                ? "Active for in-person cash recording"
                : addisPayConfigured
                  ? "Active via AddisPay Hosted Checkout v2"
                  : "Pending AddisPay live API configuration",
          })),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);
