import jwt from "jsonwebtoken";
import { env, requireAuthSecrets } from "../config/env.js";
import type { RoleCode } from "../generated/prisma/enums.js";
import { AppError } from "./appError.js";

export interface AccessTokenPayload {
  sub: string;
  sessionId: string;
  role: RoleCode;
  merchantId: string | null;
}

export function signAccessToken(payload: AccessTokenPayload): string {
  const { jwtAccessSecret } = requireAuthSecrets();
  return jwt.sign(payload, jwtAccessSecret, {
    expiresIn: `${env.accessTokenTtlMin}m`,
    issuer: "efoy-pay-api",
    audience: "efoy-pay-clients",
  });
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const { jwtAccessSecret } = requireAuthSecrets();
  try {
    const decoded = jwt.verify(token, jwtAccessSecret, {
      issuer: "efoy-pay-api",
      audience: "efoy-pay-clients",
    });

    if (
      typeof decoded !== "object" ||
      decoded === null ||
      typeof decoded.sub !== "string" ||
      typeof decoded.sessionId !== "string" ||
      typeof decoded.role !== "string"
    ) {
      throw new AppError("Invalid access token payload", 401, "UNAUTHORIZED");
    }

    return {
      sub: decoded.sub,
      sessionId: decoded.sessionId,
      role: decoded.role as RoleCode,
      merchantId: typeof decoded.merchantId === "string" ? decoded.merchantId : null,
    };
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError("Invalid or expired access token", 401, "UNAUTHORIZED");
  }
}
