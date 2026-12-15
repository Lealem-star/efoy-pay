import { describe, expect, it } from "vitest";
import { LedgerAccountType, LedgerDirection, LedgerJournalType } from "../src/generated/prisma/enums.js";
import {
  assertNonNegativeSantim,
  assertPositiveSantim,
  CHART_OF_ACCOUNTS,
  computeNormalBalanceSantim,
  getNormalBalance,
} from "../src/modules/ledger/chartOfAccounts.js";
import * as ledgerService from "../src/modules/ledger/ledger.service.js";
import { postBalancedJournal } from "../src/modules/ledger/ledger.service.js";

describe("Ledger Core: Chart of Accounts, Normal Balances & Validation Invariants", () => {
  it("applies distinct normal-balance formulas for ASSET (DEBIT) vs LIABILITY/REVENUE/CLEARING (CREDIT)", () => {
    expect(getNormalBalance(LedgerAccountType.PROVIDER_CLEARING)).toBe("DEBIT");
    expect(getNormalBalance(LedgerAccountType.SETTLEMENT_BANK_CLEARING)).toBe("DEBIT");
    expect(getNormalBalance(LedgerAccountType.CASH_CLEARING)).toBe("DEBIT");

    expect(getNormalBalance(LedgerAccountType.MERCHANT_PROCEEDS)).toBe("CREDIT");
    expect(getNormalBalance(LedgerAccountType.CASHIER_TIPS)).toBe("CREDIT");
    expect(getNormalBalance(LedgerAccountType.PLATFORM_FEE_REVENUE)).toBe("CREDIT");
    expect(getNormalBalance(LedgerAccountType.PROVIDER_FEE_PAYABLE)).toBe("CREDIT");
    expect(getNormalBalance(LedgerAccountType.PAYOUT_HOLD_CLEARING)).toBe("CREDIT");
    expect(getNormalBalance(LedgerAccountType.DISBURSEMENT_CLEARING)).toBe("CREDIT");

    // 230.37 ETB debit, 0 credit on DEBIT-normal asset => +23037 santim
    expect(computeNormalBalanceSantim(LedgerAccountType.PROVIDER_CLEARING, 23037n, 0n)).toBe(23037n);
    // 150.00 ETB debit, 215.00 ETB credit on CREDIT-normal liability => +6500 santim
    expect(computeNormalBalanceSantim(LedgerAccountType.MERCHANT_PROCEEDS, 15000n, 21500n)).toBe(
      6500n
    );

    // Only MERCHANT_PROCEEDS and CASHIER_TIPS are withdrawable
    expect(CHART_OF_ACCOUNTS[LedgerAccountType.MERCHANT_PROCEEDS].withdrawable).toBe(true);
    expect(CHART_OF_ACCOUNTS[LedgerAccountType.CASHIER_TIPS].withdrawable).toBe(true);
    expect(CHART_OF_ACCOUNTS[LedgerAccountType.PROVIDER_CLEARING].withdrawable).toBe(false);
    expect(CHART_OF_ACCOUNTS[LedgerAccountType.CASH_CLEARING].withdrawable).toBe(false);
  });

  it("enforces positive integer BigInt santim and rejects floats, zero, and negative amounts", () => {
    expect(() => assertPositiveSantim(100n, "amount")).not.toThrow();
    expect(() => assertPositiveSantim(0n, "amount")).toThrow(/positive integer BigInt/);
    expect(() => assertPositiveSantim(-50n, "amount")).toThrow(/positive integer BigInt/);
    // Runtime check for accidental JS number / float
    expect(() => assertPositiveSantim(12.5 as unknown as bigint, "amount")).toThrow(
      /positive integer BigInt/
    );

    expect(() => assertNonNegativeSantim(0n, "tip")).not.toThrow();
    expect(() => assertNonNegativeSantim(-1n, "tip")).toThrow(/non-negative integer BigInt/);
  });

  it("rejects unbalanced journals, single-line journals, and non-positive lines before DB write", async () => {
    await expect(
      postBalancedJournal({
        journalType: LedgerJournalType.MANUAL_ADJUSTMENT,
        idempotencyKey: "unit-single-line",
        description: "Single line invalid",
        lines: [{ ledgerAccountId: "acc1", direction: LedgerDirection.DEBIT, amountSantim: 100n }],
      })
    ).rejects.toMatchObject({ code: "UNBALANCED_JOURNAL", statusCode: 400 });

    await expect(
      postBalancedJournal({
        journalType: LedgerJournalType.MANUAL_ADJUSTMENT,
        idempotencyKey: "unit-unbalanced",
        description: "Unbalanced invalid",
        lines: [
          { ledgerAccountId: "acc1", direction: LedgerDirection.DEBIT, amountSantim: 1000n },
          { ledgerAccountId: "acc2", direction: LedgerDirection.CREDIT, amountSantim: 999n },
        ],
      })
    ).rejects.toMatchObject({ code: "UNBALANCED_JOURNAL", statusCode: 400 });

    await expect(
      postBalancedJournal({
        journalType: LedgerJournalType.MANUAL_ADJUSTMENT,
        idempotencyKey: "unit-zero",
        description: "Zero amount invalid",
        lines: [
          { ledgerAccountId: "acc1", direction: LedgerDirection.DEBIT, amountSantim: 0n },
          { ledgerAccountId: "acc2", direction: LedgerDirection.CREDIT, amountSantim: 0n },
        ],
      })
    ).rejects.toMatchObject({ code: "INVALID_LEDGER_AMOUNT", statusCode: 400 });

    await expect(
      postBalancedJournal({
        journalType: LedgerJournalType.MANUAL_ADJUSTMENT,
        idempotencyKey: "unit-negative",
        description: "Negative amount invalid",
        lines: [
          { ledgerAccountId: "acc1", direction: LedgerDirection.DEBIT, amountSantim: -500n },
          { ledgerAccountId: "acc2", direction: LedgerDirection.CREDIT, amountSantim: -500n },
        ],
      })
    ).rejects.toMatchObject({ code: "INVALID_LEDGER_AMOUNT", statusCode: 400 });
  });

  it("does not expose any mutable update or delete operations on posted journals or entries", () => {
    const exportedKeys = Object.keys(ledgerService);
    for (const key of exportedKeys) {
      expect(key.toLowerCase()).not.toMatch(/updatejournal|deletejournal|updateentry|deleteentry/);
    }
  });
});
