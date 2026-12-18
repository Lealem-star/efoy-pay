import crypto from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { seedReferenceData } from "../prisma/seed.js";
import { createApp } from "../src/app.js";
import { env } from "../src/config/env.js";
import { disconnectPrisma, getPrismaClient } from "../src/config/prisma.js";
import {
  IndustryCode,
  MerchantStatus,
  RecordStatus,
  RoleCode,
  UserStatus,
} from "../src/generated/prisma/enums.js";
import { hashSecret } from "../src/utils/crypto.js";

const runTag = crypto.randomInt(100000, 999999);
const makePhone = (suffix: string) => `+2519${String(runTag).slice(0, 4)}${suffix}`;

describe("Mobile POS Boundary Endpoints (Providers, Digital Fail-Closed & Merchant Settlements)", () => {
  const app = createApp();
  const prisma = getPrismaClient()!;

  let merchantId = "";
  let branchId = "";
  let ownerToken = "";
  let cashierToken = "";
  let awaitingOrderId = "";
  let originalAddisPayApiKey: string | undefined;
  let originalProcessAddisPayApiKey: string | undefined;

  beforeAll(async () => {
    originalAddisPayApiKey = env.addisPayApiKey;
    originalProcessAddisPayApiKey = process.env.ADDISPAY_API_KEY;
    env.addisPayApiKey = undefined;
    delete process.env.ADDISPAY_API_KEY;
    const existingPerm = await prisma.permission.findUnique({ where: { code: "order:read" } });
    if (!existingPerm) {
      await seedReferenceData(prisma);
    }

    const industry = await prisma.merchantIndustry.findUniqueOrThrow({
      where: { code: IndustryCode.RESTAURANT_CAFE },
    });

    const ownerPass = `MobOwner!${runTag}`;
    const cashierPin = "357911";
    const [ownerHash, cashierHash] = await Promise.all([
      hashSecret(ownerPass),
      hashSecret(cashierPin),
    ]);

    const ownerPhone = makePhone("6101");
    const cashierPhone = makePhone("6102");

    const merchant = await prisma.merchant.create({
      data: {
        industryId: industry.id,
        businessName: `Mobile POS Cafe ${runTag}`,
        displayName: `Mobile POS Cafe ${runTag}`,
        primaryPhone: ownerPhone,
        status: MerchantStatus.ACTIVE,
        tippingEnabled: true,
      },
    });
    merchantId = merchant.id;

    const branch = await prisma.branch.create({
      data: {
        merchantId,
        name: "Bole Branch",
        code: `BL-${runTag}`,
        status: RecordStatus.ACTIVE,
      },
    });
    branchId = branch.id;

    const owner = await prisma.user.create({
      data: {
        merchantId,
        role: RoleCode.OWNER,
        fullName: "Mobile Owner",
        phone: ownerPhone,
        passwordHash: ownerHash,
        status: UserStatus.ACTIVE,
      },
    });
    const cashier = await prisma.user.create({
      data: {
        merchantId,
        role: RoleCode.CASHIER,
        fullName: "Mobile Cashier",
        phone: cashierPhone,
        pinHash: cashierHash,
        status: UserStatus.ACTIVE,
      },
    });
    await prisma.userBranchAssignment.createMany({
      data: [
        { merchantId, userId: owner.id, branchId, isPrimary: true },
        { merchantId, userId: cashier.id, branchId, isPrimary: true },
      ],
    });

    const [loginOwner, loginCashier] = await Promise.all([
      request(app).post("/api/v1/auth/login").send({
        identifier: ownerPhone,
        secret: ownerPass,
        platform: "MOBILE",
      }),
      request(app).post("/api/v1/auth/login").send({
        identifier: cashierPhone,
        secret: cashierPin,
        platform: "MOBILE",
      }),
    ]);

    expect(loginOwner.status).toBe(200);
    expect(loginCashier.status).toBe(200);
    ownerToken = loginOwner.body.data.accessToken;
    cashierToken = loginCashier.body.data.accessToken;

    const createOrderRes = await request(app)
      .post("/api/v1/orders")
      .set("Authorization", `Bearer ${cashierToken}`)
      .send({
        branchId,
        items: [{ oneTimeItem: { itemName: "Macchiato", unitPriceSantim: "5000" }, quantity: 1 }],
      });
    expect(createOrderRes.status).toBe(201);
    awaitingOrderId = createOrderRes.body.data.id;

    const confirmRes = await request(app)
      .post(`/api/v1/orders/${awaitingOrderId}/confirm`)
      .set("Authorization", `Bearer ${cashierToken}`)
      .send({ providerCode: "TELEBIRR" });
    if (confirmRes.status !== 200) {
      throw new Error(`Unexpected confirm status ${confirmRes.status}: ${JSON.stringify(confirmRes.body)}`);
    }
    expect(confirmRes.status).toBe(200);
  }, 120000);

  afterAll(async () => {
    env.addisPayApiKey = originalAddisPayApiKey;
    if (originalProcessAddisPayApiKey !== undefined) {
      process.env.ADDISPAY_API_KEY = originalProcessAddisPayApiKey;
    } else {
      delete process.env.ADDISPAY_API_KEY;
    }
    if (merchantId) {
      await prisma.auditLog.deleteMany({ where: { merchantId } });
      await prisma.paymentAttempt.deleteMany({ where: { merchantId } });
      await prisma.commissionSnapshot.deleteMany({ where: { merchantId } });
      await prisma.orderItem.deleteMany({ where: { order: { merchantId } } });
      await prisma.order.deleteMany({ where: { merchantId } });
      await prisma.userSession.deleteMany({ where: { user: { merchantId } } });
      await prisma.userBranchAssignment.deleteMany({ where: { merchantId } });
      await prisma.user.deleteMany({ where: { merchantId } });
      await prisma.branch.deleteMany({ where: { merchantId } });
      await prisma.merchant.deleteMany({ where: { id: merchantId } });
    }
    await disconnectPrisma();
  }, 120000);

  it("exposes active industries cleanly without auth for mobile registration", async () => {
    const res = await request(app).get("/api/v1/industries");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThanOrEqual(5);
  });

  it("returns provider availability with gatewayConfigured=false and only CASH operational", async () => {
    const unauth = await request(app).get("/api/v1/payment-providers");
    expect(unauth.status).toBe(401);

    const res = await request(app)
      .get("/api/v1/payment-providers")
      .set("Authorization", `Bearer ${cashierToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.gatewayConfigured).toBe(false);
    const providers = res.body.data.providers as Array<{ code: string; operational: boolean }>;
    const cash = providers.find((p) => p.code === "CASH");
    const telebirr = providers.find((p) => p.code === "TELEBIRR");
    expect(cash?.operational).toBe(true);
    expect(telebirr?.operational).toBe(false);
  });

  it("rejects customer PIN fields and fails closed (501) on unconfigured digital payment initiation", async () => {
    const pinInjection = await request(app)
      .post(`/api/v1/orders/${awaitingOrderId}/pay/digital`)
      .set("Authorization", `Bearer ${cashierToken}`)
      .set("Idempotency-Key", `mob-pin-${runTag}`)
      .send({
        providerCode: "TELEBIRR",
        channel: "USSD_PUSH",
        customerPhone: "+251911223344",
        pin: "1234",
      });
    expect(pinInjection.status).toBe(400);

    const digitalFailClosed = await request(app)
      .post(`/api/v1/orders/${awaitingOrderId}/pay/digital`)
      .set("Authorization", `Bearer ${cashierToken}`)
      .set("Idempotency-Key", `mob-dig-${runTag}`)
      .send({
        providerCode: "TELEBIRR",
        channel: "USSD_PUSH",
        customerPhone: "+251911223344",
      });
    expect(digitalFailClosed.status).toBe(501);
    expect(digitalFailClosed.body.error.code).toBe("PROVIDER_NOT_CONFIGURED");
  });

  it("allows OWNER to read merchant settlements and blocks CASHIER", async () => {
    const cashierRes = await request(app)
      .get("/api/v1/merchant/settlements")
      .set("Authorization", `Bearer ${cashierToken}`);
    expect(cashierRes.status).toBe(403);

    const ownerRes = await request(app)
      .get("/api/v1/merchant/settlements")
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(ownerRes.status).toBe(200);
    expect(Array.isArray(ownerRes.body.data)).toBe(true);
  });
});
