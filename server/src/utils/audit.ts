import type { Prisma, PrismaClient, RoleCode } from "../generated/prisma/client.js";

export type DbClient = PrismaClient | Prisma.TransactionClient;

export interface AuditInput {
  merchantId?: string | null;
  actorUserId?: string | null;
  actorRole?: RoleCode | null;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Prisma.InputJsonValue;
  ipAddress?: string | null;
}

export async function writeAuditLog(db: DbClient, input: AuditInput): Promise<void> {
  await db.auditLog.create({
    data: {
      merchantId: input.merchantId ?? null,
      actorUserId: input.actorUserId ?? null,
      actorRole: input.actorRole ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      ...(input.metadata !== undefined ? { metadata: input.metadata } : {}),
      ipAddress: input.ipAddress ?? null,
    },
  });
}
