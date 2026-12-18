import crypto from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { seedReferenceData } from "../prisma/seed.js";
import { createApp } from "../src/app.js";
import { requireAuthSecrets } from "../src/config/env.js";
import { disconnectPrisma, getPrismaClient } from "../src/config/prisma.js";
import { RoleCode, UserStatus } from "../src/generated/prisma/enums.js";
import { requestRecoveryCodeByEmail } from "../src/modules/auth/auth.service.js";
import { hashSecret, hashToken } from "../src/utils/crypto.js";

const runTag = crypto.randomInt(100000, 999999);
const makePhone = (suffix: string) => `09${String(runTag).slice(0, 4)}${suffix}`;

describe("Auth, RBAC, Tenant Isolation, Branch Isolation & Pricing", () => {
  const app = createApp();
  const prisma = getPrismaClient()!;

  const createdMerchantIds: string[] = [];
  const createdUserIds: string[] = [];
  const createdRuleIds: string[] = [];

  let superAdminEmail = "";
  let superAdminPassword = "";
  let superAdminToken = "";

  let ownerAToken = "";
  let ownerARefresh = "";
  let merchantAId = "";
  let branchA1Id = "";
  let branchA2Id = "";
  let itemAId = "";

  let ownerBToken = "";
  let merchantBId = "";
  let branchB1Id = "";

  let cashierA1Id = "";
  let cashierA1Phone = makePhone("1101");
  let cashierA1Token = "";

  beforeAll(async () => {
    await seedReferenceData(prisma);

    superAdminEmail = `sa-${runTag}@efoypay.test`;
    superAdminPassword = `TestAdmin!${runTag}X`;
    const saPhone = makePhone("9001");

    const saUser = await prisma.user.create({
      data: {
        role: RoleCode.SUPER_ADMIN,
        fullName: "Test Super Admin",
        phone: `+251${saPhone.slice(1)}`,
        email: superAdminEmail,
        passwordHash: await hashSecret(superAdminPassword),
        status: UserStatus.ACTIVE,
      },
    });
    createdUserIds.push(saUser.id);
  }, 30000);

  afterAll(async () => {
    if (createdRuleIds.length > 0) {
      await prisma.commissionRule.deleteMany({ where: { id: { in: createdRuleIds } } });
    }
    if (createdMerchantIds.length > 0) {
      await prisma.auditLog.deleteMany({ where: { merchantId: { in: createdMerchantIds } } });
      await prisma.notification.deleteMany({ where: { merchantId: { in: createdMerchantIds } } });
      await prisma.branchCatalogItem.deleteMany({
        where: { branch: { merchantId: { in: createdMerchantIds } } },
      });
      await prisma.catalogItem.deleteMany({ where: { merchantId: { in: createdMerchantIds } } });
      await prisma.catalogCategory.deleteMany({ where: { merchantId: { in: createdMerchantIds } } });
      await prisma.wallet.deleteMany({ where: { merchantId: { in: createdMerchantIds } } });
      await prisma.ledgerAccount.deleteMany({ where: { merchantId: { in: createdMerchantIds } } });
      await prisma.userBranchAssignment.deleteMany({
        where: { merchantId: { in: createdMerchantIds } },
      });
      await prisma.user.deleteMany({ where: { merchantId: { in: createdMerchantIds } } });
      await prisma.branch.deleteMany({ where: { merchantId: { in: createdMerchantIds } } });
      await prisma.merchant.deleteMany({ where: { id: { in: createdMerchantIds } } });
    }
    if (createdUserIds.length > 0) {
      await prisma.auditLog.deleteMany({ where: { actorUserId: { in: createdUserIds } } });
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await disconnectPrisma();
  }, 30000);

  it("authenticates SUPER_ADMIN on WEB and blocks SUPER_ADMIN on MOBILE", async () => {
    const mobileAttempt = await request(app).post("/api/v1/auth/login").send({
      identifier: superAdminEmail,
      secret: superAdminPassword,
      platform: "MOBILE",
    });
    expect(mobileAttempt.status).toBe(403);

    const webLogin = await request(app).post("/api/v1/auth/login").send({
      identifier: superAdminEmail,
      secret: superAdminPassword,
      platform: "WEB",
    });
    expect(webLogin.status).toBe(200);
    expect(webLogin.body.data.user.role).toBe("SUPER_ADMIN");
    superAdminToken = webLogin.body.data.accessToken;
  });

  it("registers two merchants, approves them via SUPER_ADMIN, and provisions separate wallets", async () => {
    const ownerAPhone = makePhone("2201");
    const ownerAPass = `OwnerA!${runTag}Pass`;

    const regA = await request(app).post("/api/v1/merchants/register").send({
      businessName: `Test Bistro ${runTag}`,
      displayName: `Bistro ${runTag}`,
      industryCode: "RESTAURANT_CAFE",
      primaryPhone: ownerAPhone,
      primaryEmail: `ownera-${runTag}@efoypay.test`,
      defaultBranchName: "Bole Branch",
      ownerFullName: "Owner A",
      ownerPassword: ownerAPass,
      ownerPin: "258014",
    });
    expect(regA.status).toBe(201);
    merchantAId = regA.body.data.merchant.id;
    branchA1Id = regA.body.data.defaultBranch.id;
    createdMerchantIds.push(merchantAId);
    expect(regA.body.data.merchant.status).toBe("PENDING_REVIEW");

    // Owner A logs in while PENDING_REVIEW and is blocked from POS pricing quote until approved
    const pendingLoginA = await request(app).post("/api/v1/auth/login").send({
      identifier: ownerAPhone,
      secret: ownerAPass,
      platform: "WEB",
    });
    expect(pendingLoginA.status).toBe(200);
    const pendingQuote = await request(app)
      .post("/api/v1/pricing/quote")
      .set("Authorization", `Bearer ${pendingLoginA.body.data.accessToken}`)
      .send({
        branchId: branchA1Id,
        providerCode: "TELEBIRR",
        baseAmountSantim: "10000",
      });
    expect(pendingQuote.status).toBe(403);
    expect(pendingQuote.body.error.code).toBe("MERCHANT_NOT_ACTIVE");

    const ownerBPhone = makePhone("3301");
    const ownerBPass = `OwnerB!${runTag}Pass`;
    const regB = await request(app).post("/api/v1/merchants/register").send({
      businessName: `Test Clinic ${runTag}`,
      displayName: `Clinic ${runTag}`,
      industryCode: "HOSPITAL_CLINIC",
      primaryPhone: ownerBPhone,
      primaryEmail: `ownerb-${runTag}@efoypay.test`,
      ownerFullName: "Owner B",
      ownerPassword: ownerBPass,
    });
    expect(regB.status).toBe(201);
    merchantBId = regB.body.data.merchant.id;
    branchB1Id = regB.body.data.defaultBranch.id;
    createdMerchantIds.push(merchantBId);

    // Owner A cannot approve own merchant
    const loginA = await request(app).post("/api/v1/auth/login").send({
      identifier: ownerAPhone,
      secret: ownerAPass,
      platform: "WEB",
    });
    expect(loginA.status).toBe(200);
    ownerAToken = loginA.body.data.accessToken;
    ownerARefresh = loginA.body.data.refreshToken;

    const selfApprove = await request(app)
      .patch(`/api/v1/admin/merchants/${merchantAId}/status`)
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({ status: "ACTIVE" });
    expect(selfApprove.status).toBe(403);

    // SUPER_ADMIN approves Merchant A and Merchant B
    const approveA = await request(app)
      .patch(`/api/v1/admin/merchants/${merchantAId}/status`)
      .set("Authorization", `Bearer ${superAdminToken}`)
      .send({ status: "ACTIVE" });
    expect(approveA.status).toBe(200);
    expect(approveA.body.data.status).toBe("ACTIVE");

    const approveB = await request(app)
      .patch(`/api/v1/admin/merchants/${merchantBId}/status`)
      .set("Authorization", `Bearer ${superAdminToken}`)
      .send({ status: "ACTIVE" });
    expect(approveB.status).toBe(200);

    const loginB = await request(app).post("/api/v1/auth/login").send({
      identifier: ownerBPhone,
      secret: ownerBPass,
      platform: "WEB",
    });
    expect(loginB.status).toBe(200);
    ownerBToken = loginB.body.data.accessToken;

    // Verify Merchant Business Wallet provisioned
    const walletA = await prisma.wallet.findFirst({
      where: { merchantId: merchantAId, walletType: "MERCHANT_BUSINESS" },
    });
    expect(walletA).not.toBeNull();
  });

  it("rotates refresh tokens and revokes token family on replay", async () => {
    const refresh1 = await request(app)
      .post("/api/v1/auth/refresh")
      .send({ refreshToken: ownerARefresh });
    expect(refresh1.status).toBe(200);
    const rotatedToken = refresh1.body.data.refreshToken;
    expect(rotatedToken).not.toBe(ownerARefresh);

    // Replaying old refresh token triggers family revocation
    const replay = await request(app)
      .post("/api/v1/auth/refresh")
      .send({ refreshToken: ownerARefresh });
    expect(replay.status).toBe(401);

    // New token in same family is now also revoked
    const afterReplay = await request(app)
      .post("/api/v1/auth/refresh")
      .send({ refreshToken: rotatedToken });
    expect(afterReplay.status).toBe(401);

    // Re-login Owner A cleanly
    const reLogin = await request(app).post("/api/v1/auth/login").send({
      identifier: makePhone("2201"),
      secret: `OwnerA!${runTag}Pass`,
      platform: "WEB",
    });
    ownerAToken = reLogin.body.data.accessToken;
  });

  let catDrinksId = "";

  it("creates branch & catalog and enforces cross-tenant isolation", async () => {
    // Owner A creates Branch 2 and catalog category + item
    const br2 = await request(app)
      .post("/api/v1/branches")
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({ name: "Piassa Branch", code: `PIA_${runTag}` });
    expect(br2.status).toBe(201);
    branchA2Id = br2.body.data.id;

    const catRes = await request(app)
      .post("/api/v1/catalog/categories")
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({ name: "Drinks" });
    expect(catRes.status).toBe(201);
    catDrinksId = catRes.body.data.id;

    const itemRes = await request(app)
      .post("/api/v1/catalog/items")
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({
        categoryId: catDrinksId,
        name: "Avocado Juice",
        priceSantim: "21500",
      });
    expect(itemRes.status).toBe(201);
    itemAId = itemRes.body.data.id;

    // Cross-tenant isolation: Owner B cannot read/update Merchant A branch or item
    const crossBranchUpdate = await request(app)
      .patch(`/api/v1/branches/${branchA1Id}`)
      .set("Authorization", `Bearer ${ownerBToken}`)
      .send({ name: "Hijacked" });
    expect(crossBranchUpdate.status).toBe(404);

    const crossItemUpdate = await request(app)
      .patch(`/api/v1/catalog/items/${itemAId}`)
      .set("Authorization", `Bearer ${ownerBToken}`)
      .send({ priceSantim: "100" });
    expect(crossItemUpdate.status).toBe(404);
  });

  it("creates cashier with initial generated PIN (no OTP) and enforces RBAC & branch isolation", async () => {
    // Owner A creates Cashier A1 assigned ONLY to Branch A1
    const staffRes = await request(app)
      .post("/api/v1/staff")
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({ fullName: "Cashier A1", phone: cashierA1Phone, branchId: branchA1Id });
    expect(staffRes.status).toBe(201);
    cashierA1Id = staffRes.body.data.id;
    const initialPin = staffRes.body.data.initialPin as string;
    expect(initialPin).toMatch(/^\d{6}$/);
    expect(staffRes.body.data.status).toBe("ACTIVE");

    // Verify NO OTP challenge or queued SMS notification was created for cashier invite
    const otpCount = await prisma.otpChallenge.count({ where: { userId: cashierA1Id } });
    expect(otpCount).toBe(0);

    // Verify dedicated CASHIER_TIP wallet exists
    const tipWallet = await prisma.wallet.findFirst({
      where: { merchantId: merchantAId, ownerUserId: cashierA1Id, walletType: "CASHIER_TIP" },
    });
    expect(tipWallet).not.toBeNull();

    // Cashier blocked from WEB login
    const cashierWeb = await request(app).post("/api/v1/auth/login").send({
      identifier: cashierA1Phone,
      secret: initialPin,
      platform: "WEB",
    });
    expect(cashierWeb.status).toBe(403);

    // Cashier logs in immediately on MOBILE using owner-shared initial PIN
    const cashierMob = await request(app).post("/api/v1/auth/login").send({
      identifier: cashierA1Phone,
      secret: initialPin,
      platform: "MOBILE",
    });
    expect(cashierMob.status).toBe(200);
    cashierA1Token = cashierMob.body.data.accessToken;

    // Cashier can update their own PIN after logging in
    const changePinRes = await request(app)
      .post("/api/v1/auth/pin/change")
      .set("Authorization", `Bearer ${cashierA1Token}`)
      .send({ currentPin: initialPin, newPin: "748291" });
    expect(changePinRes.status).toBe(200);

    // Cashier sees ONLY assigned Branch A1
    const cashierBranches = await request(app)
      .get("/api/v1/branches")
      .set("Authorization", `Bearer ${cashierA1Token}`);
    expect(cashierBranches.status).toBe(200);
    expect(cashierBranches.body.data).toHaveLength(1);
    expect(cashierBranches.body.data[0].id).toBe(branchA1Id);

    // Branch isolation: Cashier A1 allowed on Branch A1, denied on Branch A2, denied on Merchant B branch
    const catBranch1 = await request(app)
      .get(`/api/v1/catalog?branchId=${branchA1Id}`)
      .set("Authorization", `Bearer ${cashierA1Token}`);
    expect(catBranch1.status).toBe(200);

    const catBranch2 = await request(app)
      .get(`/api/v1/catalog?branchId=${branchA2Id}`)
      .set("Authorization", `Bearer ${cashierA1Token}`);
    expect(catBranch2.status).toBe(403);
    expect(catBranch2.body.error.code).toBe("BRANCH_ACCESS_DENIED");

    const catMerchantB = await request(app)
      .get(`/api/v1/catalog?branchId=${branchB1Id}`)
      .set("Authorization", `Bearer ${cashierA1Token}`);
    expect(catMerchantB.status).toBe(403);
    expect(catMerchantB.body.error.code).toBe("TENANT_MISMATCH");

    // RBAC: Cashier blocked from creating catalog items, branches, staff, or admin routes
    const cashierCreateItem = await request(app)
      .post("/api/v1/catalog/items")
      .set("Authorization", `Bearer ${cashierA1Token}`)
      .send({ categoryId: catDrinksId, name: "Hacked", priceSantim: "100" });
    expect(cashierCreateItem.status).toBe(403);

    const cashierAdmin = await request(app)
      .get("/api/v1/admin/merchants")
      .set("Authorization", `Bearer ${cashierA1Token}`);
    expect(cashierAdmin.status).toBe(403);
  });

  it("enforces pricing hierarchy and rejects unexpected customer PIN fields on quote", async () => {
    // Reject unexpected customer PIN field on /pricing/quote
    const pinRejected = await request(app)
      .post("/api/v1/pricing/quote")
      .set("Authorization", `Bearer ${cashierA1Token}`)
      .send({
        branchId: branchA1Id,
        providerCode: "TELEBIRR",
        baseAmountSantim: "21500",
        customerPin: "1234",
      });
    expect(pinRejected.status).toBe(400);

    // Global baseline quote (150 bps + 100 bps = 250 bps = 2.5% -> 21500 * 2.5% = 537.5 -> 538)
    const globalQuote = await request(app)
      .post("/api/v1/pricing/quote")
      .set("Authorization", `Bearer ${cashierA1Token}`)
      .send({
        branchId: branchA1Id,
        providerCode: "TELEBIRR",
        baseAmountSantim: "21500",
        tipAmountSantim: "1000",
      });
    expect(globalQuote.status).toBe(200);
    expect(globalQuote.body.data.chargedTo).toBe("CUSTOMER");
    expect(globalQuote.body.data.baseAmountSantim).toBe("21500");

    // Create MERCHANT override (100 bps total) and BRANCH_OVERRIDE on Branch A2 (fixed 300 santim)
    const merchantRule = await request(app)
      .post("/api/v1/admin/commission-rules")
      .set("Authorization", `Bearer ${superAdminToken}`)
      .send({
        scope: "MERCHANT",
        merchantId: merchantAId,
        feeType: "PERCENTAGE",
        platformPercentageBps: 60,
        providerPercentageBps: 40,
      });
    expect(merchantRule.status).toBe(201);
    createdRuleIds.push(merchantRule.body.data.id);

    const branchRule = await request(app)
      .post("/api/v1/admin/commission-rules")
      .set("Authorization", `Bearer ${superAdminToken}`)
      .send({
        scope: "BRANCH_OVERRIDE",
        merchantId: merchantAId,
        branchId: branchA2Id,
        feeType: "FIXED",
        platformFixedSantim: "200",
        providerFixedSantim: "100",
      });
    expect(branchRule.status).toBe(201);
    createdRuleIds.push(branchRule.body.data.id);

    // Branch A1 uses MERCHANT rule (1% of 20000 = 200)
    const quoteB1 = await request(app)
      .post("/api/v1/pricing/quote")
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({
        branchId: branchA1Id,
        providerCode: "TELEBIRR",
        baseAmountSantim: "20000",
        tipAmountSantim: "500",
      });
    expect(quoteB1.status).toBe(200);
    expect(quoteB1.body.data.appliedScope).toBe("MERCHANT");
    expect(quoteB1.body.data.feeAmountSantim).toBe("200");
    expect(quoteB1.body.data.totalPayableSantim).toBe("20700");

    // Branch A2 uses BRANCH_OVERRIDE (300 fixed)
    const quoteB2 = await request(app)
      .post("/api/v1/pricing/quote")
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({
        branchId: branchA2Id,
        providerCode: "TELEBIRR",
        baseAmountSantim: "20000",
        tipAmountSantim: "500",
      });
    expect(quoteB2.status).toBe(200);
    expect(quoteB2.body.data.appliedScope).toBe("BRANCH_OVERRIDE");
    expect(quoteB2.body.data.feeAmountSantim).toBe("300");
    expect(quoteB2.body.data.totalPayableSantim).toBe("20800");
  });

  it("revokes cashier sessions immediately when deactivated", async () => {
    const deactivate = await request(app)
      .patch(`/api/v1/staff/${cashierA1Id}`)
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({ status: "INACTIVE" });
    expect(deactivate.status).toBe(200);

    const afterDeactivate = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${cashierA1Token}`);
    expect(afterDeactivate.status).toBe(401);
  });

  it("locks account after 5 failed login attempts", async () => {
    const reactivate = await request(app)
      .patch(`/api/v1/staff/${cashierA1Id}`)
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({ status: "ACTIVE" });
    expect(reactivate.status).toBe(200);

    for (let i = 0; i < 5; i++) {
      const badLogin = await request(app).post("/api/v1/auth/login").send({
        identifier: cashierA1Phone,
        secret: "000000",
        platform: "MOBILE",
      });
      expect(badLogin.status).toBe(401);
    }

    const lockedLogin = await request(app).post("/api/v1/auth/login").send({
      identifier: cashierA1Phone,
      secret: "748291",
      platform: "MOBILE",
    });
    expect(lockedLogin.status).toBe(423);
    expect(lockedLogin.body.error.code).toBe("ACCOUNT_LOCKED");
  });

  it("enforces OTP expiration, attempt limits, single-use, and blocks SUPER_ADMIN SMS PIN reset", async () => {
    const { otpPepper } = requireAuthSecrets();

    // 1. SUPER_ADMIN cannot reset PIN via SMS OTP
    const saPhone = makePhone("9001");
    await request(app).post("/api/v1/auth/pin/forgot").send({ phone: saPhone });
    const saAttempt = await request(app).post("/api/v1/auth/pin/reset").send({
      phone: saPhone,
      otpCode: "123456",
      newPin: "839204",
    });
    expect(saAttempt.status).toBe(400);

    // 2. Expired OTP is rejected
    const expiredOtp = "482910";
    const expiredChallenge = await prisma.otpChallenge.create({
      data: {
        userId: cashierA1Id,
        purpose: "RESET_PIN",
        codeHash: hashToken(expiredOtp, otpPepper),
        expiresAt: new Date(Date.now() - 60_000),
      },
    });
    const expRes = await request(app).post("/api/v1/auth/pin/reset").send({
      phone: cashierA1Phone,
      otpCode: expiredOtp,
      newPin: "839204",
    });
    expect(expRes.status).toBe(400);
    await prisma.otpChallenge.delete({ where: { id: expiredChallenge.id } });

    // 3. Invalid OTP increments attempts and locks out at 5 attempts, while valid OTP is single-use
    const validOtp = "592817";
    const freshChallenge = await prisma.otpChallenge.create({
      data: {
        userId: cashierA1Id,
        purpose: "RESET_PIN",
        codeHash: hashToken(validOtp, otpPepper),
        expiresAt: new Date(Date.now() + 300_000),
      },
    });

    for (let i = 0; i < 5; i++) {
      const badOtp = await request(app).post("/api/v1/auth/pin/reset").send({
        phone: cashierA1Phone,
        otpCode: "111111",
        newPin: "839204",
      });
      expect(badOtp.status).toBe(400);
    }

    const exhausted = await request(app).post("/api/v1/auth/pin/reset").send({
      phone: cashierA1Phone,
      otpCode: validOtp,
      newPin: "839204",
    });
    expect(exhausted.status).toBe(429);
    await prisma.otpChallenge.delete({ where: { id: freshChallenge.id } });

    // Single-use check: fresh valid OTP works once, fails on second use
    const singleOtp = "648291";
    await prisma.otpChallenge.create({
      data: {
        userId: cashierA1Id,
        purpose: "RESET_PIN",
        codeHash: hashToken(singleOtp, otpPepper),
        expiresAt: new Date(Date.now() + 300_000),
      },
    });
    const okReset = await request(app).post("/api/v1/auth/pin/reset").send({
      phone: cashierA1Phone,
      otpCode: singleOtp,
      newPin: "839204",
    });
    expect(okReset.status).toBe(200);

    const replayReset = await request(app).post("/api/v1/auth/pin/reset").send({
      phone: cashierA1Phone,
      otpCode: singleOtp,
      newPin: "948271",
    });
    expect(replayReset.status).toBe(400);
  });

  it("supports email account recovery, fails closed without SMTP, and updates password safely", async () => {
    const prevHost = process.env.SMTP_HOST;
    const prevUser = process.env.SMTP_USER;
    const prevPass = process.env.SMTP_PASS;
    delete process.env.SMTP_HOST;
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;

    const ownerAEmail = `ownera-${runTag}@efoypay.test`;
    try {
      const unconfigured = await request(app)
        .post("/api/v1/auth/recovery/request")
        .send({ email: ownerAEmail });
      expect(unconfigured.status).toBe(501);
      expect(unconfigured.body.error.code).toBe("EMAIL_NOT_CONFIGURED");
    } finally {
      if (prevHost !== undefined) process.env.SMTP_HOST = prevHost;
      if (prevUser !== undefined) process.env.SMTP_USER = prevUser;
      if (prevPass !== undefined) process.env.SMTP_PASS = prevPass;
    }

    let deliveredCode = "";
    let deliveredTo = "";
    await requestRecoveryCodeByEmail(ownerAEmail, async (payload) => {
      deliveredTo = payload.to;
      deliveredCode = payload.code;
    });

    expect(deliveredTo).toBe(ownerAEmail);
    expect(deliveredCode).toMatch(/^\d{6}$/);

    const newOwnerPassword = `RecoveredOwner!${runTag}Z`;
    const confirmRes = await request(app)
      .post("/api/v1/auth/recovery/confirm")
      .send({
        email: ownerAEmail,
        otpCode: deliveredCode,
        newPassword: newOwnerPassword,
      });
    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.data.reset).toBe(true);

    const loginWithNewPass = await request(app).post("/api/v1/auth/login").send({
      identifier: ownerAEmail,
      secret: newOwnerPassword,
      platform: "WEB",
    });
    expect(loginWithNewPass.status).toBe(200);
    ownerAToken = loginWithNewPass.body.data.accessToken;
    ownerARefresh = loginWithNewPass.body.data.refreshToken;
  });

  it("blocks branch deactivation abuse, manipulated pricing rules, and suspends all sessions on merchant suspension", async () => {
    // Owner cannot create/modify global pricing rules or pass invalid fee bounds
    const ownerRuleAttempt = await request(app)
      .post("/api/v1/admin/commission-rules")
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({
        scope: "GLOBAL",
        feeType: "FIXED",
        platformFixedSantim: "0",
      });
    expect(ownerRuleAttempt.status).toBe(403);

    const badRuleBounds = await request(app)
      .post("/api/v1/admin/commission-rules")
      .set("Authorization", `Bearer ${superAdminToken}`)
      .send({
        scope: "GLOBAL",
        feeType: "FIXED",
        platformFixedSantim: "100",
        minTotalFeeSantim: "500",
        maxTotalFeeSantim: "200",
      });
    expect(badRuleBounds.status).toBe(400);

    // Unexpected property on quote (e.g. manipulated feeAmountSantim) is rejected
    const manipulatedQuote = await request(app)
      .post("/api/v1/pricing/quote")
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({
        branchId: branchA1Id,
        providerCode: "TELEBIRR",
        baseAmountSantim: "20000",
        feeAmountSantim: "0",
      });
    expect(manipulatedQuote.status).toBe(400);

    // Deactivating Branch A2 blocks Cashier A1 even if previously assigned to Branch A2
    const reassign = await request(app)
      .patch(`/api/v1/staff/${cashierA1Id}`)
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({ branchId: branchA2Id });
    expect(reassign.status).toBe(200);

    const cashierMob = await request(app).post("/api/v1/auth/login").send({
      identifier: cashierA1Phone,
      secret: "839204",
      platform: "MOBILE",
    });
    expect(cashierMob.status).toBe(200);
    const activeCashierToken = cashierMob.body.data.accessToken;

    // Owner A can regenerate a fresh shareable initial PIN for Cashier A1 (Owner B blocked with 404)
    const crossReset = await request(app)
      .post(`/api/v1/staff/${cashierA1Id}/reset-pin`)
      .set("Authorization", `Bearer ${ownerBToken}`);
    expect(crossReset.status).toBe(404);

    const ownerReset = await request(app)
      .post(`/api/v1/staff/${cashierA1Id}/reset-pin`)
      .set("Authorization", `Bearer ${ownerAToken}`);
    expect(ownerReset.status).toBe(200);
    const regeneratedPin = ownerReset.body.data.initialPin as string;
    expect(regeneratedPin).toMatch(/^\d{6}$/);

    const loginWithRegenerated = await request(app).post("/api/v1/auth/login").send({
      identifier: cashierA1Phone,
      secret: regeneratedPin,
      platform: "MOBILE",
    });
    expect(loginWithRegenerated.status).toBe(200);
    const freshCashierToken = loginWithRegenerated.body.data.accessToken;

    const deactivateB2 = await request(app)
      .patch(`/api/v1/branches/${branchA2Id}`)
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({ status: "INACTIVE" });
    expect(deactivateB2.status).toBe(200);

    const quoteInactiveBranch = await request(app)
      .post("/api/v1/pricing/quote")
      .set("Authorization", `Bearer ${freshCashierToken}`)
      .send({
        branchId: branchA2Id,
        providerCode: "TELEBIRR",
        baseAmountSantim: "10000",
      });
    expect(quoteInactiveBranch.status).toBe(403);
    expect(quoteInactiveBranch.body.error.code).toBe("BRANCH_INACTIVE");

    // Suspending Merchant A immediately revokes Owner A & Cashier A1 sessions and blocks login
    const suspendA = await request(app)
      .patch(`/api/v1/admin/merchants/${merchantAId}/status`)
      .set("Authorization", `Bearer ${superAdminToken}`)
      .send({ status: "SUSPENDED", reason: "Compliance audit test" });
    expect(suspendA.status).toBe(200);

    const ownerAfterSuspend = await request(app)
      .get("/api/v1/merchant/profile")
      .set("Authorization", `Bearer ${ownerAToken}`);
    expect(ownerAfterSuspend.status).toBe(401);

    const cashierAfterSuspend = await request(app)
      .post("/api/v1/auth/login")
      .send({
        identifier: cashierA1Phone,
        secret: "839204",
        platform: "MOBILE",
      });
    expect(cashierAfterSuspend.status).toBe(403);
    expect(cashierAfterSuspend.body.error.code).toBe("MERCHANT_SUSPENDED");
  });
});
