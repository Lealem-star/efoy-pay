import { env, requireAuthSecrets } from "../../config/env.js";
import { getPrismaClient } from "../../config/prisma.js";
import {
  MerchantStatus,
  NotificationStatus,
  RoleCode,
  UserStatus,
} from "../../generated/prisma/enums.js";
import { AppError } from "../../utils/appError.js";
import { writeAuditLog } from "../../utils/audit.js";
import {
  generateNumericOtp,
  generateRandomToken,
  hashSecret,
  hashToken,
  verifySecret,
} from "../../utils/crypto.js";
import { signAccessToken } from "../../utils/jwt.js";
import {
  type EmailRecoverySender,
  isEmailConfigured,
  sendRecoveryCodeEmail,
} from "../../utils/mailer.js";
import { maskPhone, normalizeEthiopianPhone } from "../../utils/phone.js";
import { assertStrongPassword, assertValidPinFormat } from "../../utils/validate.js";

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;
const OTP_TTL_MINUTES = 5;
const MAX_OTP_ATTEMPTS = 5;
const MAX_OTP_REQUESTS_PER_15M = 3;

// Precomputed dummy Argon2id hash (non-secret constant) to equalize login timing when user is missing
let dummyHashPromise: Promise<string> | null = null;
function getDummyHash(): Promise<string> {
  if (!dummyHashPromise) {
    dummyHashPromise = hashSecret("DummyTimingEqualizer#2026");
  }
  return dummyHashPromise;
}

function requirePrisma() {
  const prisma = getPrismaClient();
  if (!prisma) {
    throw new AppError("Database is not configured", 503, "DATABASE_UNAVAILABLE");
  }
  return prisma;
}

export interface LoginInput {
  identifier: string;
  secret: string;
  platform: "MOBILE" | "WEB";
  deviceId?: string;
  ipAddress?: string;
}

export async function loginUser(input: LoginInput) {
  const prisma = requirePrisma();
  const { otpPepper } = requireAuthSecrets();
  const rawIdentifier = input.identifier.trim();

  const userInclude = {
    merchant: { select: { status: true } },
    branchAssignments: {
      where: { isActive: true, branch: { status: "ACTIVE" as const } },
      select: { branchId: true },
    },
  };

  let user = null;
  if (rawIdentifier.includes("@")) {
    user = await prisma.user.findUnique({
      where: { email: rawIdentifier.toLowerCase() },
      include: userInclude,
    });
  } else {
    let normalizedPhone: string | null = null;
    try {
      normalizedPhone = normalizeEthiopianPhone(rawIdentifier);
    } catch {
      normalizedPhone = null;
    }
    if (normalizedPhone) {
      user = await prisma.user.findUnique({
        where: { phone: normalizedPhone },
        include: userInclude,
      });
    }
  }

  if (!user) {
    await verifySecret(input.secret, await getDummyHash());
    throw new AppError("Invalid credentials", 401, "UNAUTHORIZED");
  }

  if (user.status === UserStatus.INACTIVE || user.status === UserStatus.INVITED) {
    throw new AppError(
      user.status === UserStatus.INVITED
        ? "Account not activated. Complete PIN setup via SMS OTP."
        : "Account is inactive",
      403,
      "ACCOUNT_INACTIVE"
    );
  }

  if (user.lockedUntil && user.lockedUntil > new Date()) {
    throw new AppError(
      "Account temporarily locked due to failed login attempts. Try again later.",
      423,
      "ACCOUNT_LOCKED"
    );
  }

  if (
    user.merchant &&
    (user.merchant.status === MerchantStatus.SUSPENDED ||
      user.merchant.status === MerchantStatus.REJECTED)
  ) {
    throw new AppError("Merchant account is suspended or rejected", 403, "MERCHANT_SUSPENDED");
  }

  if (user.role === RoleCode.SUPER_ADMIN && input.platform === "MOBILE") {
    throw new AppError("Super Admin cannot sign in to mobile POS", 403, "FORBIDDEN");
  }
  if (user.role === RoleCode.CASHIER && input.platform === "WEB") {
    throw new AppError("Cashier accounts cannot access the web admin portal", 403, "FORBIDDEN");
  }

  const storedHash =
    input.platform === "MOBILE"
      ? user.pinHash ?? (user.role === RoleCode.OWNER ? user.passwordHash : null)
      : user.passwordHash;

  if (!storedHash) {
    await verifySecret(input.secret, await getDummyHash());
    throw new AppError("Invalid credentials", 401, "UNAUTHORIZED");
  }

  const valid = await verifySecret(input.secret, storedHash);
  if (!valid) {
    const nextFailed = user.failedAttempts + 1;
    const shouldLock = nextFailed >= MAX_FAILED_ATTEMPTS;

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: {
          failedAttempts: nextFailed,
          ...(shouldLock
            ? {
                lockedUntil: new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000),
                status: UserStatus.LOCKED,
              }
            : {}),
        },
      });

      await writeAuditLog(tx, {
        merchantId: user.merchantId,
        actorUserId: user.id,
        actorRole: user.role,
        action: shouldLock ? "USER_ACCOUNT_LOCKED" : "USER_LOGIN_FAILED",
        entityType: "User",
        entityId: user.id,
        metadata: { platform: input.platform, failedAttempts: nextFailed },
        ipAddress: input.ipAddress ?? null,
      });
    });

    throw new AppError("Invalid credentials", 401, "UNAUTHORIZED");
  }

  const rawRefreshToken = generateRandomToken(32);
  const refreshTokenHash = hashToken(rawRefreshToken, otpPepper);
  const tokenFamily = generateRandomToken(16);
  const expiresAt = new Date(Date.now() + env.refreshTokenTtlDays * 86400 * 1000);

  const session = await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: {
        failedAttempts: 0,
        lockedUntil: null,
        status: UserStatus.ACTIVE,
        lastLoginAt: new Date(),
      },
    });

    const createdSession = await tx.userSession.create({
      data: {
        userId: user.id,
        refreshTokenHash,
        tokenFamily,
        deviceId: input.deviceId ?? null,
        platform: input.platform,
        expiresAt,
      },
    });

    await writeAuditLog(tx, {
      merchantId: user.merchantId,
      actorUserId: user.id,
      actorRole: user.role,
      action: "USER_LOGIN",
      entityType: "UserSession",
      entityId: createdSession.id,
      metadata: { platform: input.platform },
      ipAddress: input.ipAddress ?? null,
    });

    return createdSession;
  });

  const accessToken = signAccessToken({
    sub: user.id,
    sessionId: session.id,
    role: user.role,
    merchantId: user.merchantId,
  });

  return {
    accessToken,
    refreshToken: rawRefreshToken,
    expiresInSeconds: env.accessTokenTtlMin * 60,
    user: {
      id: user.id,
      fullName: user.fullName,
      role: user.role,
      merchantId: user.merchantId,
      assignedBranchIds: user.branchAssignments.map((b) => b.branchId),
      preferredLanguage: user.preferredLanguage,
    },
  };
}

export async function refreshUserSession(rawRefreshToken: string, ipAddress?: string) {
  const prisma = requirePrisma();
  const { otpPepper } = requireAuthSecrets();
  const presentedHash = hashToken(rawRefreshToken, otpPepper);

  const session = await prisma.userSession.findUnique({
    where: { refreshTokenHash: presentedHash },
    include: {
      user: {
        select: {
          id: true,
          role: true,
          merchantId: true,
          status: true,
          merchant: { select: { status: true } },
        },
      },
    },
  });

  if (!session) {
    throw new AppError("Invalid refresh token", 401, "UNAUTHORIZED");
  }

  // Reuse detection: if a previously rotated/revoked token is replayed, revoke entire family
  if (session.revokedAt !== null) {
    await prisma.$transaction(async (tx) => {
      await tx.userSession.updateMany({
        where: { tokenFamily: session.tokenFamily, revokedAt: null },
        data: { revokedAt: new Date() },
      });

      await writeAuditLog(tx, {
        merchantId: session.user.merchantId,
        actorUserId: session.user.id,
        actorRole: session.user.role,
        action: "REFRESH_TOKEN_REUSE_DETECTED",
        entityType: "UserSession",
        entityId: session.id,
        metadata: { tokenFamily: session.tokenFamily },
        ipAddress: ipAddress ?? null,
      });
    });
    throw new AppError("Refresh token reuse detected. Session family revoked.", 401, "UNAUTHORIZED");
  }

  if (session.expiresAt <= new Date() || session.user.status !== UserStatus.ACTIVE) {
    throw new AppError("Refresh token expired or user inactive", 401, "UNAUTHORIZED");
  }

  if (
    session.user.merchant &&
    (session.user.merchant.status === MerchantStatus.SUSPENDED ||
      session.user.merchant.status === MerchantStatus.REJECTED)
  ) {
    throw new AppError("Merchant account is suspended or rejected", 403, "MERCHANT_SUSPENDED");
  }

  const nextRawRefresh = generateRandomToken(32);
  const nextRefreshHash = hashToken(nextRawRefresh, otpPepper);
  const nextExpiresAt = new Date(Date.now() + env.refreshTokenTtlDays * 86400 * 1000);

  const rotated = await prisma.$transaction(async (tx) => {
    await tx.userSession.update({
      where: { id: session.id },
      data: { revokedAt: new Date() },
    });

    return tx.userSession.create({
      data: {
        userId: session.user.id,
        refreshTokenHash: nextRefreshHash,
        tokenFamily: session.tokenFamily,
        deviceId: session.deviceId,
        platform: session.platform,
        expiresAt: nextExpiresAt,
      },
    });
  });

  const accessToken = signAccessToken({
    sub: session.user.id,
    sessionId: rotated.id,
    role: session.user.role,
    merchantId: session.user.merchantId,
  });

  return {
    accessToken,
    refreshToken: nextRawRefresh,
    expiresInSeconds: env.accessTokenTtlMin * 60,
  };
}

export async function logoutSession(input: {
  sessionId: string;
  userId: string;
  role: RoleCode;
  merchantId: string | null;
  ipAddress?: string;
}): Promise<void> {
  const prisma = requirePrisma();
  await prisma.$transaction(async (tx) => {
    await tx.userSession.updateMany({
      where: { id: input.sessionId, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    await writeAuditLog(tx, {
      merchantId: input.merchantId,
      actorUserId: input.userId,
      actorRole: input.role,
      action: "USER_LOGOUT",
      entityType: "UserSession",
      entityId: input.sessionId,
      ipAddress: input.ipAddress ?? null,
    });
  });
}

export async function requestPinResetOtp(rawPhone: string): Promise<void> {
  const prisma = requirePrisma();
  const { otpPepper } = requireAuthSecrets();
  const phone = normalizeEthiopianPhone(rawPhone);

  const user = await prisma.user.findUnique({
    where: { phone },
    select: {
      id: true,
      merchantId: true,
      role: true,
      status: true,
      merchant: { select: { status: true } },
    },
  });

  // Never allow SUPER_ADMIN PIN reset via SMS OTP and never enumerate missing/inactive accounts
  if (!user || user.role === RoleCode.SUPER_ADMIN || user.status === UserStatus.INACTIVE) {
    return;
  }

  if (
    user.merchant &&
    (user.merchant.status === MerchantStatus.SUSPENDED ||
      user.merchant.status === MerchantStatus.REJECTED)
  ) {
    return;
  }

  // Per-phone OTP send throttle (prevents SMS bombing across rotating IPs)
  const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000);
  const recentCount = await prisma.otpChallenge.count({
    where: {
      userId: user.id,
      purpose: "RESET_PIN",
      createdAt: { gte: fifteenMinutesAgo },
    },
  });
  if (recentCount >= MAX_OTP_REQUESTS_PER_15M) {
    throw new AppError("Too many OTP requests for this phone number. Try again later.", 429, "RATE_LIMITED");
  }

  const otp = generateNumericOtp(6);
  const codeHash = hashToken(otp, otpPepper);
  const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);

  await prisma.$transaction(async (tx) => {
    await tx.otpChallenge.updateMany({
      where: { userId: user.id, purpose: "RESET_PIN", consumedAt: null },
      data: { consumedAt: new Date() },
    });

    await tx.otpChallenge.create({
      data: {
        userId: user.id,
        purpose: "RESET_PIN",
        codeHash,
        expiresAt,
      },
    });

    await tx.notification.create({
      data: {
        merchantId: user.merchantId,
        recipientPhone: phone,
        templateKey: "PIN_RESET_OTP",
        payloadSanitized: { phoneMasked: maskPhone(phone), expiresInMinutes: OTP_TTL_MINUTES },
        status: NotificationStatus.QUEUED,
      },
    });
  });
}

function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return "***";
  const visible = local.length <= 2 ? local.slice(0, 1) : local.slice(0, 2);
  return `${visible}***@${domain}`;
}

export async function requestRecoveryCodeByEmail(
  rawEmail: string,
  emailSender?: EmailRecoverySender
): Promise<void> {
  if (!emailSender && !isEmailConfigured()) {
    throw new AppError(
      "Email recovery is not configured yet (SMTP_HOST, SMTP_USER, SMTP_PASS required).",
      501,
      "EMAIL_NOT_CONFIGURED"
    );
  }

  const prisma = requirePrisma();
  const { otpPepper } = requireAuthSecrets();
  const email = rawEmail.trim().toLowerCase();

  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      fullName: true,
      merchantId: true,
      role: true,
      status: true,
      merchant: { select: { status: true } },
    },
  });

  // Email self-recovery is strictly for Business Owners (Cashiers recover via Owner PIN regeneration)
  if (!user || user.role !== RoleCode.OWNER || user.status === UserStatus.INACTIVE) {
    return;
  }

  if (
    user.merchant &&
    (user.merchant.status === MerchantStatus.SUSPENDED ||
      user.merchant.status === MerchantStatus.REJECTED)
  ) {
    return;
  }

  const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000);
  const recentCount = await prisma.otpChallenge.count({
    where: {
      userId: user.id,
      purpose: "RESET_PIN",
      createdAt: { gte: fifteenMinutesAgo },
    },
  });
  if (recentCount >= MAX_OTP_REQUESTS_PER_15M) {
    throw new AppError(
      "Too many recovery email requests for this account. Try again later.",
      429,
      "RATE_LIMITED"
    );
  }

  const otp = generateNumericOtp(6);
  const codeHash = hashToken(otp, otpPepper);
  const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);

  await prisma.$transaction(async (tx) => {
    await tx.otpChallenge.updateMany({
      where: { userId: user.id, purpose: "RESET_PIN", consumedAt: null },
      data: { consumedAt: new Date() },
    });

    await tx.otpChallenge.create({
      data: {
        userId: user.id,
        purpose: "RESET_PIN",
        codeHash,
        expiresAt,
      },
    });
  });

  const sender = emailSender ?? sendRecoveryCodeEmail;
  await sender({
    to: email,
    fullName: user.fullName,
    code: otp,
    expiresInMinutes: OTP_TTL_MINUTES,
  });

  await writeAuditLog(prisma, {
    merchantId: user.merchantId,
    actorUserId: user.id,
    actorRole: user.role,
    action: "USER_RECOVERY_EMAIL_SENT",
    entityType: "User",
    entityId: user.id,
    metadata: { emailMasked: maskEmail(email) },
  });
}

export async function confirmPinResetWithOtp(input: {
  phone?: string;
  email?: string;
  otpCode: string;
  newPin?: string;
  newPassword?: string;
}): Promise<void> {
  const prisma = requirePrisma();
  const { otpPepper } = requireAuthSecrets();

  if (!input.newPin && !input.newPassword) {
    throw new AppError(
      "Provide a new PIN or a new password to complete recovery",
      400,
      "VALIDATION_ERROR"
    );
  }
  if (input.newPin) {
    assertValidPinFormat(input.newPin);
  }
  if (input.newPassword) {
    assertStrongPassword(input.newPassword);
  }

  const normalizedEmail = input.email?.trim().toLowerCase();
  const normalizedPhone = input.phone ? normalizeEthiopianPhone(input.phone) : undefined;
  if (!normalizedEmail && !normalizedPhone) {
    throw new AppError("Email or phone number is required", 400, "VALIDATION_ERROR");
  }

  const user = await prisma.user.findUnique({
    where: normalizedEmail ? { email: normalizedEmail } : { phone: normalizedPhone! },
    select: {
      id: true,
      merchantId: true,
      role: true,
      status: true,
      merchant: { select: { status: true } },
    },
  });

  if (!user || user.role === RoleCode.SUPER_ADMIN || user.status === UserStatus.INACTIVE) {
    throw new AppError("Invalid verification code or account", 400, "INVALID_OTP");
  }
  if (normalizedEmail && user.role !== RoleCode.OWNER) {
    throw new AppError(
      "Email password recovery is available for Business Owners only. Cashiers must request a new PIN from their Owner.",
      403,
      "FORBIDDEN"
    );
  }

  if (
    user.merchant &&
    (user.merchant.status === MerchantStatus.SUSPENDED ||
      user.merchant.status === MerchantStatus.REJECTED)
  ) {
    throw new AppError("Merchant account is suspended or rejected", 403, "MERCHANT_SUSPENDED");
  }

  const challenge = await prisma.otpChallenge.findFirst({
    where: {
      userId: user.id,
      purpose: { in: ["RESET_PIN", "INVITE_SET_PIN"] },
      consumedAt: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: "desc" },
  });

  if (!challenge) {
    throw new AppError("Verification code expired or not found", 400, "INVALID_OTP");
  }

  if (challenge.attempts >= MAX_OTP_ATTEMPTS) {
    throw new AppError("Maximum verification attempts exceeded", 429, "RATE_LIMITED");
  }

  const presentedHash = hashToken(input.otpCode, otpPepper);
  if (presentedHash !== challenge.codeHash) {
    await prisma.otpChallenge.update({
      where: { id: challenge.id },
      data: { attempts: { increment: 1 } },
    });
    throw new AppError("Invalid verification code", 400, "INVALID_OTP");
  }

  const [pinHash, passwordHash] = await Promise.all([
    input.newPin ? hashSecret(input.newPin) : Promise.resolve(undefined),
    input.newPassword ? hashSecret(input.newPassword) : Promise.resolve(undefined),
  ]);

  await prisma.$transaction(async (tx) => {
    await tx.otpChallenge.update({
      where: { id: challenge.id },
      data: { consumedAt: new Date() },
    });

    await tx.user.update({
      where: { id: user.id },
      data: {
        ...(pinHash ? { pinHash } : {}),
        ...(passwordHash ? { passwordHash } : {}),
        status: UserStatus.ACTIVE,
        failedAttempts: 0,
        lockedUntil: null,
      },
    });

    await tx.userSession.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    await writeAuditLog(tx, {
      merchantId: user.merchantId,
      actorUserId: user.id,
      actorRole: user.role,
      action: normalizedEmail ? "USER_EMAIL_CREDENTIALS_RESET" : "USER_PIN_RESET",
      entityType: "User",
      entityId: user.id,
      metadata: {
        channel: normalizedEmail ? "EMAIL" : "SMS",
        updatedPin: Boolean(pinHash),
        updatedPassword: Boolean(passwordHash),
      },
    });
  });
}

export async function changeOwnPin(input: {
  userId: string;
  currentPin: string;
  newPin: string;
}): Promise<void> {
  const prisma = requirePrisma();
  assertValidPinFormat(input.newPin);

  const user = await prisma.user.findUnique({
    where: { id: input.userId },
    select: { id: true, merchantId: true, role: true, pinHash: true },
  });

  if (!user || !user.pinHash) {
    throw new AppError("PIN authentication is not enabled for this account", 400, "VALIDATION_ERROR");
  }

  const valid = await verifySecret(input.currentPin, user.pinHash);
  if (!valid) {
    throw new AppError("Current PIN is incorrect", 401, "UNAUTHORIZED");
  }

  const nextHash = await hashSecret(input.newPin);
  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: { pinHash: nextHash },
    });

    await writeAuditLog(tx, {
      merchantId: user.merchantId,
      actorUserId: user.id,
      actorRole: user.role,
      action: "USER_PIN_CHANGED",
      entityType: "User",
      entityId: user.id,
    });
  });
}
