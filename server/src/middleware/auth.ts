import type { NextFunction, Request, Response } from "express";
import { getPrismaClient } from "../config/prisma.js";
import { MerchantStatus, RecordStatus, RoleCode, UserStatus } from "../generated/prisma/enums.js";
import { AppError } from "../utils/appError.js";
import { verifyAccessToken } from "../utils/jwt.js";

export interface AuthContext {
  userId: string;
  sessionId: string;
  role: RoleCode;
  merchantId: string | null;
  assignedBranchIds: string[];
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

function getRequiredPrisma() {
  const prisma = getPrismaClient();
  if (!prisma) {
    throw new AppError("Database is not configured", 503, "DATABASE_UNAVAILABLE");
  }
  return prisma;
}

export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    next(new AppError("Missing Bearer authorization token", 401, "UNAUTHORIZED"));
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    next(new AppError("Missing Bearer authorization token", 401, "UNAUTHORIZED"));
    return;
  }

  try {
    const claims = verifyAccessToken(token);
    const prisma = getRequiredPrisma();

    const session = await prisma.userSession.findUnique({
      where: { id: claims.sessionId },
      select: {
        id: true,
        revokedAt: true,
        expiresAt: true,
        user: {
          select: {
            id: true,
            role: true,
            merchantId: true,
            status: true,
            merchant: { select: { status: true } },
            branchAssignments: {
              where: { isActive: true, branch: { status: RecordStatus.ACTIVE } },
              select: { branchId: true },
            },
          },
        },
      },
    });

    if (
      !session ||
      session.revokedAt !== null ||
      session.expiresAt <= new Date() ||
      session.user.id !== claims.sub ||
      session.user.status !== UserStatus.ACTIVE
    ) {
      next(new AppError("Session is invalid, expired, or revoked", 401, "UNAUTHORIZED"));
      return;
    }

    if (
      session.user.merchant &&
      (session.user.merchant.status === MerchantStatus.SUSPENDED ||
        session.user.merchant.status === MerchantStatus.REJECTED)
    ) {
      next(new AppError("Merchant account is suspended or rejected", 403, "MERCHANT_SUSPENDED"));
      return;
    }

    req.auth = {
      userId: session.user.id,
      sessionId: session.id,
      role: session.user.role,
      merchantId: session.user.merchantId,
      assignedBranchIds: session.user.branchAssignments.map((a) => a.branchId),
    };
    next();
  } catch (error) {
    next(error);
  }
}

export function requireRole(...allowedRoles: RoleCode[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(new AppError("Authentication required", 401, "UNAUTHORIZED"));
      return;
    }
    if (!allowedRoles.includes(req.auth.role)) {
      next(new AppError("Insufficient role privileges", 403, "FORBIDDEN"));
      return;
    }
    next();
  };
}

export function requirePermission(permissionCode: string) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    if (!req.auth) {
      next(new AppError("Authentication required", 401, "UNAUTHORIZED"));
      return;
    }
    try {
      const prisma = getRequiredPrisma();
      const mapping = await prisma.rolePermission.findFirst({
        where: {
          role: req.auth.role,
          permission: { code: permissionCode },
        },
        select: { role: true },
      });

      if (!mapping) {
        next(new AppError(`Missing permission: ${permissionCode}`, 403, "FORBIDDEN"));
        return;
      }
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function requireMerchantScope(req: Request): string {
  if (!req.auth) {
    throw new AppError("Authentication required", 401, "UNAUTHORIZED");
  }
  if (!req.auth.merchantId) {
    throw new AppError("Merchant tenant context is required", 403, "FORBIDDEN");
  }
  return req.auth.merchantId;
}

export async function requireActiveMerchant(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const merchantId = requireMerchantScope(req);
    const prisma = getRequiredPrisma();
    const merchant = await prisma.merchant.findUnique({
      where: { id: merchantId },
      select: { status: true },
    });

    if (!merchant || merchant.status !== MerchantStatus.ACTIVE) {
      next(
        new AppError(
          "Merchant account is not active for this operation",
          403,
          "MERCHANT_NOT_ACTIVE"
        )
      );
      return;
    }
    next();
  } catch (error) {
    next(error);
  }
}

export async function assertBranchAccess(
  auth: AuthContext,
  branchId: string
): Promise<{ id: string; merchantId: string }> {
  const prisma = getRequiredPrisma();
  if (!auth.merchantId) {
    throw new AppError("Merchant context required", 403, "FORBIDDEN");
  }

  const branch = await prisma.branch.findUnique({
    where: { id: branchId },
    select: { id: true, merchantId: true, status: true },
  });

  if (!branch || branch.merchantId !== auth.merchantId) {
    throw new AppError("Branch not found in your merchant scope", 403, "TENANT_MISMATCH");
  }

  if (branch.status !== RecordStatus.ACTIVE) {
    throw new AppError("Branch is inactive", 403, "BRANCH_INACTIVE");
  }

  if (auth.role === RoleCode.CASHIER && !auth.assignedBranchIds.includes(branch.id)) {
    throw new AppError("Cashier is not assigned to this branch", 403, "BRANCH_ACCESS_DENIED");
  }

  return branch;
}
