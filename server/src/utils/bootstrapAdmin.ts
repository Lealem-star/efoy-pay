import "dotenv/config";
import { disconnectPrisma, getPrismaClient } from "../config/prisma.js";
import { RoleCode, UserStatus } from "../generated/prisma/enums.js";
import { writeAuditLog } from "./audit.js";
import { hashSecret } from "./crypto.js";
import { normalizeEthiopianPhone } from "./phone.js";
import { assertStrongPassword } from "./validate.js";

/**
 * Securely bootstraps the initial SUPER_ADMIN user strictly from runtime
 * environment variables. Never uses hardcoded fallback credentials.
 */
async function bootstrapSuperAdmin(): Promise<void> {
  const email = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  const rawPhone = process.env.SUPER_ADMIN_PHONE?.trim();
  const fullName = process.env.SUPER_ADMIN_NAME?.trim();
  const password = process.env.SUPER_ADMIN_PASSWORD;

  if (!email || !rawPhone || !fullName || !password) {
    console.error(
      "Missing required environment variables: SUPER_ADMIN_EMAIL, SUPER_ADMIN_PHONE, SUPER_ADMIN_NAME, SUPER_ADMIN_PASSWORD."
    );
    process.exitCode = 1;
    return;
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.error("SUPER_ADMIN_EMAIL is not a valid email address.");
    process.exitCode = 1;
    return;
  }

  assertStrongPassword(password);
  const phone = normalizeEthiopianPhone(rawPhone);

  const prisma = getPrismaClient();
  if (!prisma) {
    console.error("DATABASE_URL is not configured.");
    process.exitCode = 1;
    return;
  }

  try {
    const existing = await prisma.user.findFirst({
      where: {
        OR: [{ email }, { phone }],
      },
      select: { id: true, role: true },
    });

    if (existing) {
      if (existing.role !== RoleCode.SUPER_ADMIN) {
        console.error("An account with this email or phone already exists with a non-admin role.");
        process.exitCode = 1;
        return;
      }
      console.info(`SUPER_ADMIN already exists (id: ${existing.id}). No changes applied.`);
      return;
    }

    const passwordHash = await hashSecret(password);

    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          role: RoleCode.SUPER_ADMIN,
          merchantId: null,
          fullName,
          phone,
          email,
          passwordHash,
          status: UserStatus.ACTIVE,
        },
        select: { id: true, role: true, status: true },
      });

      await writeAuditLog(tx, {
        actorUserId: user.id,
        actorRole: RoleCode.SUPER_ADMIN,
        action: "SUPER_ADMIN_BOOTSTRAPPED",
        entityType: "User",
        entityId: user.id,
        metadata: { email },
      });

      return user;
    });

    console.info(`SUPER_ADMIN bootstrapped successfully (id: ${created.id}).`);
  } finally {
    await disconnectPrisma();
  }
}

void bootstrapSuperAdmin();
