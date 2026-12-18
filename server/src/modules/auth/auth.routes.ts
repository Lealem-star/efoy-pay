import { Router, type NextFunction, type Request, type Response } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { env } from "../../config/env.js";
import { getPrismaClient } from "../../config/prisma.js";
import { RoleCode } from "../../generated/prisma/enums.js";
import { authenticate, requireRole } from "../../middleware/auth.js";
import { AppError } from "../../utils/appError.js";
import { parseSchema } from "../../utils/validate.js";
import {
  changeOwnPin,
  confirmPinResetWithOtp,
  loginUser,
  logoutSession,
  refreshUserSession,
  requestPinResetOtp,
  requestRecoveryCodeByEmail,
} from "./auth.service.js";

export const authRouter = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.nodeEnv === "test" ? 1000 : 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: { code: "RATE_LIMITED", message: "Too many authentication attempts. Try again later." },
  },
});

const loginSchema = z
  .object({
    identifier: z.string().min(3),
    secret: z.string().min(4),
    platform: z.enum(["MOBILE", "WEB"]),
    deviceId: z.string().max(128).optional(),
  })
  .strict();

const refreshSchema = z
  .object({
    refreshToken: z.string().min(16),
  })
  .strict();

const forgotPinSchema = z
  .object({
    email: z.string().trim().email().max(150).optional(),
    phone: z.string().min(9).max(20).optional(),
  })
  .strict()
  .refine((v) => Boolean(v.email || v.phone), {
    message: "Email or phone is required",
  });

const resetPinSchema = z
  .object({
    email: z.string().trim().email().max(150).optional(),
    phone: z.string().min(9).max(20).optional(),
    otpCode: z.string().regex(/^\d{6}$/, "Verification code must be 6 digits"),
    newPin: z.string().regex(/^\d{4,10}$/, "PIN must be 4 to 10 digits").optional(),
    newPassword: z.string().min(10).max(128).optional(),
  })
  .strict()
  .refine((v) => Boolean(v.email || v.phone), {
    message: "Email or phone is required",
  })
  .refine((v) => Boolean(v.newPin || v.newPassword), {
    message: "Provide newPin or newPassword",
  });

const changePinSchema = z
  .object({
    currentPin: z.string().min(4).max(10),
    newPin: z.string().regex(/^\d{4,10}$/, "PIN must be 4 to 10 digits"),
  })
  .strict();

authRouter.post("/login", authLimiter, async (req, res, next) => {
  try {
    const body = parseSchema(loginSchema, req.body);
    const result = await loginUser({
      ...body,
      ...(req.ip ? { ipAddress: req.ip } : {}),
    });
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/refresh", async (req, res, next) => {
  try {
    const body = parseSchema(refreshSchema, req.body);
    const result = await refreshUserSession(body.refreshToken, req.ip);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/logout", authenticate, async (req, res, next) => {
  try {
    await logoutSession({
      sessionId: req.auth!.sessionId,
      userId: req.auth!.userId,
      role: req.auth!.role,
      merchantId: req.auth!.merchantId,
      ...(req.ip ? { ipAddress: req.ip } : {}),
    });
    res.status(200).json({ success: true, data: { loggedOut: true } });
  } catch (err) {
    next(err);
  }
});

async function handleRecoveryRequest(req: Request, res: Response, next: NextFunction) {
  try {
    const body = parseSchema(forgotPinSchema, req.body);
    if (body.email) {
      await requestRecoveryCodeByEmail(body.email);
    } else if (body.phone) {
      await requestPinResetOtp(body.phone);
    }
    res.status(200).json({
      success: true,
      data: { sent: true, expiresInSeconds: 300 },
    });
  } catch (err) {
    next(err);
  }
}

async function handleRecoveryConfirm(req: Request, res: Response, next: NextFunction) {
  try {
    const body = parseSchema(resetPinSchema, req.body);
    await confirmPinResetWithOtp(body);
    res.status(200).json({ success: true, data: { reset: true } });
  } catch (err) {
    next(err);
  }
}

authRouter.post("/pin/forgot", authLimiter, handleRecoveryRequest);
authRouter.post("/pin/reset", authLimiter, handleRecoveryConfirm);
authRouter.post("/recovery/request", authLimiter, handleRecoveryRequest);
authRouter.post("/recovery/confirm", authLimiter, handleRecoveryConfirm);

authRouter.post(
  "/pin/change",
  authenticate,
  requireRole(RoleCode.OWNER, RoleCode.CASHIER),
  async (req, res, next) => {
    try {
      const body = parseSchema(changePinSchema, req.body);
      await changeOwnPin({
        userId: req.auth!.userId,
        currentPin: body.currentPin,
        newPin: body.newPin,
      });
      res.status(200).json({ success: true, data: { changed: true } });
    } catch (err) {
      next(err);
    }
  }
);

authRouter.get("/me", authenticate, async (req, res, next) => {
  try {
    const prisma = getPrismaClient();
    if (!prisma) {
      throw new AppError("Database is not configured", 503, "DATABASE_UNAVAILABLE");
    }
    const user = await prisma.user.findUnique({
      where: { id: req.auth!.userId },
      select: {
        id: true,
        fullName: true,
        phone: true,
        email: true,
        role: true,
        merchantId: true,
        status: true,
        preferredLanguage: true,
        branchAssignments: {
          where: { isActive: true },
          select: {
            branch: { select: { id: true, name: true, code: true, status: true } },
          },
        },
      },
    });
    if (!user) {
      throw new AppError("User not found", 404, "NOT_FOUND");
    }
    res.status(200).json({
      success: true,
      data: {
        ...user,
        branches: user.branchAssignments.map((a) => a.branch),
        branchAssignments: undefined,
      },
    });
  } catch (err) {
    next(err);
  }
});
