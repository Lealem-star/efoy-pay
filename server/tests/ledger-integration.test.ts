import crypto from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { seedReferenceData } from "../prisma/seed.js";
import { disconnectPrisma, getPrismaClient } from "../src/config/prisma.js";
import {
  IndustryCode,
  LedgerAccountType,
  LedgerDirection,
  LedgerJournalType,
  MerchantStatus,
  ProviderCode,
  RoleCode,
  UserStatus,
  WalletType,
} from "../src/generated/prisma/enums.js";
import { scopeKeys } from "../src/modules/ledger/chartOfAccounts.js";
import {
  getAccountBalance,
  getCashierTipsBalance,
  getMerchantProceedsBalance,
  getOrCreateLedgerAccount,
  postBalancedJournal,
  reverseJournal,
} from "../src/modules/ledger/ledger.service.js";
import {
  postCashierTipCredit,
  postConfirmedDigitalSaleJournal,
  postMerchantProceedsCredit,
  postPlatformFeeRecognition,
  postProviderFeeRecognition,
  postWithdrawalCompletion,
  postWithdrawalFailureReversal,
  postWithdrawalHold,
} from "../src/modules/ledger/posting.primitives.js";

const runTag = crypto.randomInt(100000, 999999);

describe("Ledger Integration (TiDB Cloud efoy_pay_dev)", () => {
  const prisma = getPrismaClient()!;
  const merchantIds: string[] = [];
  const createdAccountIds: string[] = [];
  const createdJournalIds: string[] = [];

  let merchantAId = "";
  let merchantBId = "";
  let cashierAId = "";
  let merchantAAccountId = "";
  let merchantBAccountId = "";
  let cashierATipAccountId = "";

  beforeAll(async () => {
    await seedReferenceData(prisma);

    const industry = await prisma.merchantIndustry.findUniqueOrThrow({
      where: { code: IndustryCode.RESTAURANT_CAFE },
    });

    const mA = await prisma.merchant.create({
      data: {
        industryId: industry.id,
        businessName: `Ledger Bistro ${runTag}`,
        displayName: `Ledger Bistro ${runTag}`,
        primaryPhone: `+2519${String(runTag).slice(0, 4)}8001`,
        status: MerchantStatus.ACTIVE,
        tippingEnabled: true,
      },
    });
    merchantAId = mA.id;
    merchantIds.push(merchantAId);

    const mB = await prisma.merchant.create({
      data: {
        industryId: industry.id,
        businessName: `Ledger Cafe ${runTag}`,
        displayName: `Ledger Cafe ${runTag}`,
        primaryPhone: `+2519${String(runTag).slice(0, 4)}8002`,
        status: MerchantStatus.ACTIVE,
      },
    });
    merchantBId = mB.id;
    merchantIds.push(merchantBId);

    const cA = await prisma.user.create({
      data: {
        merchantId: merchantAId,
        role: RoleCode.CASHIER,
        fullName: "Ledger Cashier A",
        phone: `+2519${String(runTag).slice(0, 4)}8003`,
        status: UserStatus.ACTIVE,
      },
    });
    cashierAId = cA.id;

    const accA = await getOrCreateLedgerAccount({
      scopeKey: scopeKeys.merchantProceeds(merchantAId),
      accountType: LedgerAccountType.MERCHANT_PROCEEDS,
      merchantId: merchantAId,
    });
    merchantAAccountId = accA.id;
    createdAccountIds.push(accA.id);

    const accB = await getOrCreateLedgerAccount({
      scopeKey: scopeKeys.merchantProceeds(merchantBId),
      accountType: LedgerAccountType.MERCHANT_PROCEEDS,
      merchantId: merchantBId,
    });
    merchantBAccountId = accB.id;
    createdAccountIds.push(accB.id);

    const tipA = await getOrCreateLedgerAccount({
      scopeKey: scopeKeys.cashierTips(merchantAId, cashierAId),
      accountType: LedgerAccountType.CASHIER_TIPS,
      merchantId: merchantAId,
      userId: cashierAId,
    });
    cashierATipAccountId = tipA.id;
    createdAccountIds.push(tipA.id);
  }, 60000);

  afterAll(async () => {
    if (createdJournalIds.length > 0 || merchantIds.length > 0) {
      // Remove test journals in reverse order (reversing journals before originals)
      const journals = await prisma.ledgerJournal.findMany({
        where: {
          OR: [
            { id: { in: createdJournalIds } },
            { merchantId: { in: merchantIds } },
          ],
        },
        select: { id: true, reversedJournalId: true },
        orderBy: { postedAt: "desc" },
      });
      const jIds = journals.map((j) => j.id);
      if (jIds.length > 0) {
        await prisma.ledgerEntry.deleteMany({ where: { journalId: { in: jIds } } });
        // Clear self-FK before deleting journals
        await prisma.ledgerJournal.updateMany({
          where: { id: { in: jIds }, reversedJournalId: { not: null } },
          data: { reversedJournalId: null },
        });
        await prisma.ledgerJournal.deleteMany({ where: { id: { in: jIds } } });
      }
    }
    if (merchantIds.length > 0) {
      await prisma.auditLog.deleteMany({ where: { merchantId: { in: merchantIds } } });
      await prisma.ledgerAccount.deleteMany({ where: { merchantId: { in: merchantIds } } });
      await prisma.user.deleteMany({ where: { merchantId: { in: merchantIds } } });
      await prisma.merchant.deleteMany({ where: { id: { in: merchantIds } } });
    }
    await disconnectPrisma();
  }, 60000);

  it("posts composite digital sale with separate merchant proceeds, cashier tips, platform fee, and provider fee", async () => {
    const provAcc = await prisma.ledgerAccount.findUniqueOrThrow({
      where: { scopeKey: scopeKeys.provider(LedgerAccountType.PROVIDER_CLEARING, ProviderCode.TELEBIRR) },
    });
    const platAcc = await prisma.ledgerAccount.findUniqueOrThrow({
      where: { scopeKey: scopeKeys.global(LedgerAccountType.PLATFORM_FEE_REVENUE) },
    });
    const provFeeAcc = await prisma.ledgerAccount.findUniqueOrThrow({
      where: {
        scopeKey: scopeKeys.provider(LedgerAccountType.PROVIDER_FEE_PAYABLE, ProviderCode.TELEBIRR),
      },
    });

    const [beforeProv, beforePlat, beforeProvFee] = await Promise.all([
      getAccountBalance(provAcc.id),
      getAccountBalance(platAcc.id),
      getAccountBalance(provFeeAcc.id),
    ]);

    const journal = await postConfirmedDigitalSaleJournal({
      idempotencyKey: `sale-${runTag}-1`,
      merchantId: merchantAId,
      cashierUserId: cashierAId,
      providerCode: ProviderCode.TELEBIRR,
      baseAmountSantim: 21500n,
      tipAmountSantim: 1000n,
      platformFeeSantim: 322n,
      providerFeeSantim: 215n,
    });
    createdJournalIds.push(journal.id);

    // Merchant proceeds = exact 100% of base (21500), never reduced by commission or inflated by tips
    const merchBal = await getMerchantProceedsBalance(merchantAId);
    expect(merchBal.balanceSantim).toBe("21500");

    // Cashier tip = exact 1000 santim in separate CASHIER_TIPS account
    const tipBal = await getCashierTipsBalance(merchantAId, cashierAId);
    expect(tipBal.balanceSantim).toBe("1000");

    const [afterProv, afterPlat, afterProvFee] = await Promise.all([
      getAccountBalance(provAcc.id),
      getAccountBalance(platAcc.id),
      getAccountBalance(provFeeAcc.id),
    ]);

    expect(BigInt(afterProv.balanceSantim) - BigInt(beforeProv.balanceSantim)).toBe(23037n);
    expect(BigInt(afterPlat.balanceSantim) - BigInt(beforePlat.balanceSantim)).toBe(322n);
    expect(BigInt(afterProvFee.balanceSantim) - BigInt(beforeProvFee.balanceSantim)).toBe(215n);
  });

  it("supports individual posting primitives and rejects CASH on digital clearing", async () => {
    await expect(
      postMerchantProceedsCredit({
        idempotencyKey: `cash-bad-${runTag}`,
        merchantId: merchantAId,
        providerCode: ProviderCode.CASH,
        amountSantim: 500n,
      })
    ).rejects.toMatchObject({ code: "INVALID_PROVIDER_FOR_LEDGER", statusCode: 400 });

    const j1 = await postMerchantProceedsCredit({
      idempotencyKey: `prim-merch-${runTag}`,
      merchantId: merchantAId,
      providerCode: ProviderCode.CBE_BIRR,
      amountSantim: 5000n,
    });
    const j2 = await postCashierTipCredit({
      idempotencyKey: `prim-tip-${runTag}`,
      merchantId: merchantAId,
      cashierUserId: cashierAId,
      providerCode: ProviderCode.CBE_BIRR,
      amountSantim: 500n,
    });
    const j3 = await postPlatformFeeRecognition({
      idempotencyKey: `prim-plat-${runTag}`,
      merchantId: merchantAId,
      providerCode: ProviderCode.CBE_BIRR,
      amountSantim: 100n,
    });
    const j4 = await postProviderFeeRecognition({
      idempotencyKey: `prim-provfee-${runTag}`,
      merchantId: merchantAId,
      providerCode: ProviderCode.CBE_BIRR,
      amountSantim: 50n,
    });
    createdJournalIds.push(j1.id, j2.id, j3.id, j4.id);

    expect((await getMerchantProceedsBalance(merchantAId)).balanceSantim).toBe("26500");
    expect((await getCashierTipsBalance(merchantAId, cashierAId)).balanceSantim).toBe("1500");
  });

  it("prevents duplicate posting sequentially and under concurrent load", async () => {
    const key = `dup-concurrent-${runTag}`;
    const results = await Promise.allSettled([
      postMerchantProceedsCredit({
        idempotencyKey: key,
        merchantId: merchantAId,
        providerCode: ProviderCode.MPESA,
        amountSantim: 1000n,
      }),
      postMerchantProceedsCredit({
        idempotencyKey: key,
        merchantId: merchantAId,
        providerCode: ProviderCode.MPESA,
        amountSantim: 1000n,
      }),
    ]);

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    createdJournalIds.push(fulfilled[0].value.id);

    // Sequential duplicate check
    await expect(
      postMerchantProceedsCredit({
        idempotencyKey: key,
        merchantId: merchantAId,
        providerCode: ProviderCode.MPESA,
        amountSantim: 1000n,
      })
    ).rejects.toMatchObject({ code: "IDEMPOTENCY_CONFLICT", statusCode: 409 });

    expect((await getMerchantProceedsBalance(merchantAId)).balanceSantim).toBe("27500");
  });

  it("enforces withdrawal hold limits, concurrent overdraft protection, completion, failure reversal, and no double-release", async () => {
    // Attempt hold exceeding cashier tip balance (1500)
    await expect(
      postWithdrawalHold({
        idempotencyKey: `wd-over-${runTag}`,
        merchantId: merchantAId,
        walletType: WalletType.CASHIER_TIP,
        ownerUserId: cashierAId,
        amountSantim: 2000n,
      })
    ).rejects.toMatchObject({ code: "INSUFFICIENT_BALANCE", statusCode: 409 });

    // Concurrent race on Cashier Tip balance (1500): two 1000 holds cannot both succeed!
    const concurrentHolds = await Promise.allSettled([
      postWithdrawalHold({
        idempotencyKey: `wd-race-1-${runTag}`,
        merchantId: merchantAId,
        walletType: WalletType.CASHIER_TIP,
        ownerUserId: cashierAId,
        amountSantim: 1000n,
      }),
      postWithdrawalHold({
        idempotencyKey: `wd-race-2-${runTag}`,
        merchantId: merchantAId,
        walletType: WalletType.CASHIER_TIP,
        ownerUserId: cashierAId,
        amountSantim: 1000n,
      }),
    ]);

    const won = concurrentHolds.filter((r) => r.status === "fulfilled");
    const lost = concurrentHolds.filter((r) => r.status === "rejected");
    expect(won).toHaveLength(1);
    expect(lost).toHaveLength(1);
    const tipHoldJournalId = won[0].value.id;
    createdJournalIds.push(tipHoldJournalId);

    // Tip available balance dropped from 1500 -> 500
    expect((await getCashierTipsBalance(merchantAId, cashierAId)).balanceSantim).toBe("500");

    // Failed withdrawal reversal restores tip balance 500 -> 1500
    const rev = await postWithdrawalFailureReversal({
      holdJournalId: tipHoldJournalId,
      idempotencyKey: `wd-fail-rev-${runTag}`,
      reason: "Provider payout rejected",
    });
    createdJournalIds.push(rev.id);
    expect((await getCashierTipsBalance(merchantAId, cashierAId)).balanceSantim).toBe("1500");

    // Cannot release a hold twice
    await expect(
      postWithdrawalFailureReversal({
        holdJournalId: tipHoldJournalId,
        idempotencyKey: `wd-fail-rev-2-${runTag}`,
        reason: "Double release attempt",
      })
    ).rejects.toMatchObject({ code: "ALREADY_REVERSED", statusCode: 409 });

    // Cannot complete an already-reversed hold
    await expect(
      postWithdrawalCompletion({
        holdJournalId: tipHoldJournalId,
        idempotencyKey: `wd-comp-after-rev-${runTag}`,
      })
    ).rejects.toMatchObject({ code: "CONFLICT", statusCode: 409 });

    // Merchant hold -> complete lifecycle (27500 -> hold 10000 -> complete)
    const merchHold = await postWithdrawalHold({
      idempotencyKey: `wd-merch-hold-${runTag}`,
      merchantId: merchantAId,
      walletType: WalletType.MERCHANT_BUSINESS,
      amountSantim: 10000n,
    });
    createdJournalIds.push(merchHold.id);
    expect((await getMerchantProceedsBalance(merchantAId)).balanceSantim).toBe("17500");

    const merchComplete = await postWithdrawalCompletion({
      holdJournalId: merchHold.id,
      idempotencyKey: `wd-merch-comp-${runTag}`,
    });
    createdJournalIds.push(merchComplete.id);

    // Cannot complete payout twice
    await expect(
      postWithdrawalCompletion({
        holdJournalId: merchHold.id,
        idempotencyKey: `wd-merch-comp-2-${runTag}`,
      })
    ).rejects.toMatchObject({ code: "CONFLICT", statusCode: 409 });

    // Cannot release a completed hold
    await expect(
      postWithdrawalFailureReversal({
        holdJournalId: merchHold.id,
        idempotencyKey: `wd-merch-rev-after-comp-${runTag}`,
        reason: "Cannot reverse completed payout",
      })
    ).rejects.toMatchObject({ code: "CONFLICT", statusCode: 409 });
  });

  it("supports general reversal journals and prevents double reversal", async () => {
    const orig = await postMerchantProceedsCredit({
      idempotencyKey: `gen-orig-${runTag}`,
      merchantId: merchantBId,
      providerCode: ProviderCode.AWASH,
      amountSantim: 4000n,
    });
    createdJournalIds.push(orig.id);
    expect((await getMerchantProceedsBalance(merchantBId)).balanceSantim).toBe("4000");

    const rev = await reverseJournal({
      originalJournalId: orig.id,
      idempotencyKey: `gen-rev-${runTag}`,
      reason: "Accounting correction",
    });
    createdJournalIds.push(rev.id);
    expect(rev.reversedJournalId).toBe(orig.id);
    expect((await getMerchantProceedsBalance(merchantBId)).balanceSantim).toBe("0");

    await expect(
      reverseJournal({
        originalJournalId: orig.id,
        idempotencyKey: `gen-rev-2-${runTag}`,
        reason: "Second reversal attempt",
      })
    ).rejects.toMatchObject({ code: "ALREADY_REVERSED", statusCode: 409 });
  });

  it("enforces cross-merchant account isolation and rolls back atomic transactions on failure", async () => {
    // Merchant A journal cannot debit/credit Merchant B account
    await expect(
      postBalancedJournal({
        journalType: LedgerJournalType.MANUAL_ADJUSTMENT,
        idempotencyKey: `cross-merch-${runTag}`,
        description: "Cross-merchant violation attempt",
        merchantId: merchantAId,
        lines: [
          {
            ledgerAccountId: merchantAAccountId,
            direction: LedgerDirection.DEBIT,
            amountSantim: 100n,
          },
          {
            ledgerAccountId: merchantBAccountId,
            direction: LedgerDirection.CREDIT,
            amountSantim: 100n,
          },
        ],
      })
    ).rejects.toMatchObject({ code: "TENANT_MISMATCH", statusCode: 403 });

    // Transaction rollback test: post inside $transaction then throw -> zero entries persisted
    const rollbackKey = `rollback-tx-${runTag}`;
    const beforeBal = await getMerchantProceedsBalance(merchantBId);

    await expect(
      prisma.$transaction(async (tx) => {
        await postMerchantProceedsCredit(
          {
            idempotencyKey: rollbackKey,
            merchantId: merchantBId,
            providerCode: ProviderCode.TELEBIRR,
            amountSantim: 9900n,
          },
          tx
        );
        throw new Error("Simulated downstream failure forcing rollback");
      })
    ).rejects.toThrow("Simulated downstream failure");

    const afterBal = await getMerchantProceedsBalance(merchantBId);
    expect(afterBal.balanceSantim).toBe(beforeBal.balanceSantim);

    const leaked = await prisma.ledgerJournal.findUnique({
      where: { idempotencyKey: rollbackKey },
    });
    expect(leaked).toBeNull();
    expect(cashierATipAccountId).toBeTruthy();
  });
});
