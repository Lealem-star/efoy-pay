import "dotenv/config";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  CommissionFeeType,
  CommissionTierScope,
  IndustryCode,
  LedgerAccountType,
  type PrismaClient,
  ProviderCode,
  RoleCode,
} from "../src/generated/prisma/client.js";
import { disconnectPrisma, getPrismaClient } from "../src/config/prisma.js";

export const PERMISSIONS = [
  { code: "admin:industries:read", description: "Read industry configurations" },
  { code: "admin:industries:write", description: "Update industry configurations" },
  { code: "admin:merchants:read", description: "Read platform merchants" },
  { code: "admin:merchants:approve", description: "Approve, reject, or suspend merchants" },
  { code: "admin:pricing:read", description: "Read commission rules" },
  { code: "admin:pricing:write", description: "Create and update commission rules" },
  { code: "admin:audit:read", description: "Read platform audit logs" },
  { code: "merchant:profile:read", description: "Read own merchant profile" },
  { code: "merchant:profile:write", description: "Update own merchant profile" },
  { code: "branch:read", description: "Read branches" },
  { code: "branch:write", description: "Create and update branches" },
  { code: "staff:read", description: "Read merchant staff" },
  { code: "staff:write", description: "Create, update, and deactivate cashiers" },
  { code: "catalog:read", description: "Read branch catalog" },
  { code: "catalog:write", description: "Manage catalog categories, items, and branch overrides" },
  { code: "pricing:quote", description: "Calculate order fee quote" },
  { code: "admin:ledger:read", description: "Inspect platform ledger accounts and journals" },
  { code: "wallet:business:read", description: "Read merchant business wallet balance" },
  { code: "wallet:tips:read", description: "Read cashier tip wallet balance" },
  { code: "wallet:tips:team_read", description: "Read team tip balances for transparency" },
  { code: "order:create", description: "Create draft orders" },
  { code: "order:read", description: "Read orders and transaction history" },
  { code: "order:update", description: "Modify draft orders and confirm orders" },
  { code: "order:cancel", description: "Cancel eligible unpaid orders" },
  { code: "order:pay_cash", description: "Record cash payments for confirmed orders" },
  { code: "receipt:read", description: "Retrieve formatted receipt data" },
] as const;

export const ROLE_PERMISSION_MAP: Record<RoleCode, string[]> = {
  SUPER_ADMIN: [
    "admin:industries:read",
    "admin:industries:write",
    "admin:merchants:read",
    "admin:merchants:approve",
    "admin:pricing:read",
    "admin:pricing:write",
    "admin:audit:read",
    "admin:ledger:read",
  ],
  OWNER: [
    "merchant:profile:read",
    "merchant:profile:write",
    "branch:read",
    "branch:write",
    "staff:read",
    "staff:write",
    "catalog:read",
    "catalog:write",
    "pricing:quote",
    "wallet:business:read",
    "wallet:tips:team_read",
    "order:create",
    "order:read",
    "order:update",
    "order:cancel",
    "order:pay_cash",
    "receipt:read",
  ],
  CASHIER: [
    "merchant:profile:read",
    "branch:read",
    "catalog:read",
    "pricing:quote",
    "wallet:tips:read",
    "order:create",
    "order:read",
    "order:update",
    "order:cancel",
    "order:pay_cash",
    "receipt:read",
  ],
};

export async function seedReferenceData(prisma: PrismaClient): Promise<void> {
  // 1. Industries (batch insert, idempotent)
  await prisma.merchantIndustry.createMany({
    skipDuplicates: true,
    data: [
      {
        code: IndustryCode.RESTAURANT_CAFE,
        name: "Restaurants & Cafés",
        defaultTippingEnabled: true,
        allowedMetadataKeys: ["tableNumber", "orderNote"],
        isActive: true,
      },
      {
        code: IndustryCode.HOSPITAL_CLINIC,
        name: "Hospitals & Clinics",
        defaultTippingEnabled: false,
        allowedMetadataKeys: ["patientRef", "visitRef", "department"],
        isActive: true,
      },
      {
        code: IndustryCode.PHARMACY,
        name: "Pharmacies",
        defaultTippingEnabled: false,
        allowedMetadataKeys: ["prescriptionRef", "dispensedUnit"],
        isActive: true,
      },
      {
        code: IndustryCode.SCHOOL_COLLEGE,
        name: "Schools & Colleges",
        defaultTippingEnabled: false,
        allowedMetadataKeys: ["studentId", "academicTerm", "feeCategory"],
        isActive: true,
      },
      {
        code: IndustryCode.RETAIL_MINIMARKET,
        name: "Retail Shops & Mini-Markets",
        defaultTippingEnabled: false,
        allowedMetadataKeys: ["invoiceRef"],
        isActive: true,
      },
    ],
  });

  // 2. Payment Providers (batch insert, idempotent)
  await prisma.paymentProvider.createMany({
    skipDuplicates: true,
    data: [
      {
        code: ProviderCode.TELEBIRR,
        name: "Telebirr",
        supportsQr: true,
        supportsUssdPush: true,
        supportsPayout: false,
        supportsRefund: false,
        defaultExpirySeconds: 90,
        isActive: true,
      },
      {
        code: ProviderCode.CBE_BIRR,
        name: "CBE Birr",
        supportsQr: true,
        supportsUssdPush: true,
        supportsPayout: false,
        supportsRefund: false,
        defaultExpirySeconds: 90,
        isActive: true,
      },
      {
        code: ProviderCode.MPESA,
        name: "M-Pesa",
        supportsQr: true,
        supportsUssdPush: true,
        supportsPayout: false,
        supportsRefund: false,
        defaultExpirySeconds: 90,
        isActive: true,
      },
      {
        code: ProviderCode.AWASH,
        name: "Awash",
        supportsQr: true,
        supportsUssdPush: true,
        supportsPayout: false,
        supportsRefund: false,
        defaultExpirySeconds: 90,
        isActive: true,
      },
      {
        code: ProviderCode.CASH,
        name: "Cash",
        supportsQr: false,
        supportsUssdPush: false,
        supportsPayout: false,
        supportsRefund: false,
        defaultExpirySeconds: 0,
        isActive: true,
      },
    ],
  });

  // 3. Permissions & Role-Permission Mappings (batch insert, idempotent)
  await prisma.permission.createMany({
    skipDuplicates: true,
    data: PERMISSIONS.map((p) => ({ code: p.code, description: p.description })),
  });

  const allPermissions = await prisma.permission.findMany({
    select: { id: true, code: true },
  });
  const permissionIdByCode = new Map(allPermissions.map((p) => [p.code, p.id]));

  const roleMappings: Array<{ role: RoleCode; permissionId: string }> = [];
  for (const [role, permCodes] of Object.entries(ROLE_PERMISSION_MAP) as Array<
    [RoleCode, string[]]
  >) {
    for (const permCode of permCodes) {
      const permissionId = permissionIdByCode.get(permCode);
      if (permissionId) {
        roleMappings.push({ role, permissionId });
      }
    }
  }
  await prisma.rolePermission.createMany({
    skipDuplicates: true,
    data: roleMappings,
  });

  // 4. Platform / Global Ledger Accounts (batch insert, idempotent via scopeKey)
  const providerRecords = await prisma.paymentProvider.findMany({
    where: { code: { not: ProviderCode.CASH } },
    select: { id: true, code: true },
  });

  const ledgerAccountsData: Array<{
    scopeKey: string;
    accountType: LedgerAccountType;
    paymentProviderId?: string;
    currency: string;
  }> = [
    {
      scopeKey: "PLATFORM_FEE_REVENUE:GLOBAL:ETB",
      accountType: LedgerAccountType.PLATFORM_FEE_REVENUE,
      currency: "ETB",
    },
    {
      scopeKey: "PAYOUT_HOLD_CLEARING:GLOBAL:ETB",
      accountType: LedgerAccountType.PAYOUT_HOLD_CLEARING,
      currency: "ETB",
    },
    {
      scopeKey: "DISBURSEMENT_CLEARING:GLOBAL:ETB",
      accountType: LedgerAccountType.DISBURSEMENT_CLEARING,
      currency: "ETB",
    },
    {
      scopeKey: "SETTLEMENT_BANK_CLEARING:GLOBAL:ETB",
      accountType: LedgerAccountType.SETTLEMENT_BANK_CLEARING,
      currency: "ETB",
    },
    {
      scopeKey: "CASH_CLEARING:GLOBAL:ETB",
      accountType: LedgerAccountType.CASH_CLEARING,
      currency: "ETB",
    },
  ];

  for (const prov of providerRecords) {
    for (const accountType of [
      LedgerAccountType.PROVIDER_CLEARING,
      LedgerAccountType.PROVIDER_FEE_PAYABLE,
      LedgerAccountType.REFUND_CLEARING,
    ]) {
      ledgerAccountsData.push({
        scopeKey: `${accountType}:PROVIDER:${prov.code}:ETB`,
        accountType,
        paymentProviderId: prov.id,
        currency: "ETB",
      });
    }
  }

  await prisma.ledgerAccount.createMany({
    skipDuplicates: true,
    data: ledgerAccountsData,
  });

  // 5. Baseline Global Commission Rule (only create if none exists)
  const existingGlobalRule = await prisma.commissionRule.findFirst({
    where: {
      scope: CommissionTierScope.GLOBAL,
      merchantId: null,
      branchId: null,
      industryId: null,
      providerId: null,
      isActive: true,
    },
  });

  if (!existingGlobalRule) {
    await prisma.commissionRule.create({
      data: {
        scope: CommissionTierScope.GLOBAL,
        feeType: CommissionFeeType.PERCENTAGE,
        platformPercentageBps: 150,
        platformFixedSantim: 0n,
        providerPercentageBps: 100,
        providerFixedSantim: 0n,
        minTotalFeeSantim: 0n,
        isActive: true,
        createdById: "SYSTEM_SEED",
      },
    });
  }
}

async function runSeed(): Promise<void> {
  const prisma = getPrismaClient();
  if (!prisma) {
    throw new Error("DATABASE_URL is not configured. Cannot run seed.");
  }
  try {
    await seedReferenceData(prisma);
    console.info("Reference data seeded successfully.");
  } finally {
    await disconnectPrisma();
  }
}

const isDirectExecution =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectExecution) {
  runSeed().catch((err) => {
    console.error("Seed failed:", err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
