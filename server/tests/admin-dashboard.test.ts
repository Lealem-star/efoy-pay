import crypto from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { disconnectPrisma, getPrismaClient } from "../src/config/prisma.js";
import { RoleCode, UserStatus } from "../src/generated/prisma/enums.js";
import { hashSecret } from "../src/utils/crypto.js";

const runTag = crypto.randomInt(100000, 999999);

describe("Super Admin Dashboard Endpoints Security & Real Data Integration", () => {
  const app = createApp();
  const prisma = getPrismaClient()!;
  const createdUserIds: string[] = [];
  let adminToken = "";

  const adminRoutes = [
    "/api/v1/admin/overview",
    "/api/v1/admin/transactions",
    "/api/v1/admin/orders",
    "/api/v1/admin/settlements",
    "/api/v1/admin/tips",
    "/api/v1/admin/payment-providers",
    "/api/v1/admin/staff",
    "/api/v1/admin/reports",
    "/api/v1/admin/notifications",
    "/api/v1/admin/search?q=test",
  ];

  beforeAll(async () => {
    const email = `dash-sa-${runTag}@efoypay.test`;
    const password = `DashAdmin!${runTag}Pass`;
    const phone = `+2519${String(runTag).slice(0, 4)}9911`;

    const user = await prisma.user.create({
      data: {
        role: RoleCode.SUPER_ADMIN,
        fullName: "Dashboard Test Super Admin",
        phone,
        email,
        passwordHash: await hashSecret(password),
        status: UserStatus.ACTIVE,
      },
    });
    createdUserIds.push(user.id);

    const loginRes = await request(app).post("/api/v1/auth/login").send({
      identifier: email,
      secret: password,
      platform: "WEB",
    });
    expect(loginRes.status).toBe(200);
    adminToken = loginRes.body.data.accessToken;
  }, 60000);

  afterAll(async () => {
    if (createdUserIds.length > 0) {
      await prisma.auditLog.deleteMany({ where: { actorUserId: { in: createdUserIds } } });
      await prisma.userSession.deleteMany({ where: { userId: { in: createdUserIds } } });
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await disconnectPrisma();
  }, 60000);

  it("rejects unauthenticated requests on all new admin dashboard endpoints with 401", async () => {
    const responses = await Promise.all(adminRoutes.map((route) => request(app).get(route)));
    for (const res of responses) {
      expect(res.status).toBe(401);
    }
  });

  it("serves real database metrics, charts, providers, ledger, staff, and reports to SUPER_ADMIN", async () => {
    const [overview, transactions, orders, providers, staff, reports, notifications, ledger] =
      await Promise.all([
        request(app)
          .get("/api/v1/admin/overview")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .get("/api/v1/admin/transactions?page=1&pageSize=10")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .get("/api/v1/admin/orders?page=1&pageSize=10")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .get("/api/v1/admin/payment-providers")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .get("/api/v1/admin/staff?page=1&pageSize=10")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .get("/api/v1/admin/reports")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .get("/api/v1/admin/notifications")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .get("/api/v1/admin/ledger/accounts")
          .set("Authorization", `Bearer ${adminToken}`),
      ]);

    expect(overview.status).toBe(200);
    expect(overview.body.data.stats).toBeDefined();
    expect(Array.isArray(overview.body.data.trends)).toBe(true);
    expect(Array.isArray(overview.body.data.paymentStatusDistribution)).toBe(true);
    expect(Array.isArray(overview.body.data.recentTransactions)).toBe(true);

    expect(transactions.status).toBe(200);
    expect(orders.status).toBe(200);
    expect(providers.status).toBe(200);
    expect(providers.body.data.length).toBeGreaterThanOrEqual(1);

    expect(staff.status).toBe(200);
    expect(staff.body.rolePermissions.SUPER_ADMIN).toBeDefined();
    expect(JSON.stringify(staff.body.data)).not.toContain("passwordHash");
    expect(JSON.stringify(staff.body.data)).not.toContain("pinHash");

    expect(reports.status).toBe(200);
    expect(Array.isArray(reports.body.data.byMerchant)).toBe(true);
    expect(notifications.status).toBe(200);
    expect(ledger.status).toBe(200);

    // Date validation check: from > to must fail with 400
    const badRange = await request(app)
      .get("/api/v1/admin/overview?from=2026-12-10&to=2026-12-01")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(badRange.status).toBe(400);
  }, 90000);
});
