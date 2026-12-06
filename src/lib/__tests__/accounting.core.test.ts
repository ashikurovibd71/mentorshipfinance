import { describe, expect, it } from "vitest";
import {
  computeFinancialSummary,
  computeTransactionDeltas,
  consolidateDeltas,
} from "@/services/accounting.core";
import { addMoney, fromCents } from "@/lib/money";

describe("Accounting core rules & transfer neutrality", () => {
  const bankId = "22222222-2222-2222-2222-222222222222";
  const cashId = "11111111-1111-1111-1111-111111111111";

  it("computes positive delta for income and negative delta for expense", () => {
    const inc = computeTransactionDeltas({
      type: "income",
      amount: "25000.00",
      accountId: bankId,
    });
    expect(inc).toEqual([{ accountId: bankId, deltaCents: 2500000n }]);

    const exp = computeTransactionDeltas({
      type: "expense",
      amount: "5000.00",
      accountId: cashId,
    });
    expect(exp).toEqual([{ accountId: cashId, deltaCents: -500000n }]);
  });

  it("reverses previous delta and applies new delta cleanly during edits", () => {
    const reverseOld = computeTransactionDeltas(
      { type: "expense", amount: "1500.00", accountId: cashId },
      true
    );
    const applyNew = computeTransactionDeltas(
      { type: "expense", amount: "2000.00", accountId: cashId },
      false
    );
    const consolidated = consolidateDeltas([...reverseOld, ...applyNew]);
    expect(consolidated).toEqual([
      { accountId: cashId, deltaCents: -50000n },
    ]);
  });

  it("keeps total balance and P&L invariant under internal bank-to-cash transfers", () => {
    // Initial: Bank = 50,000, Cash = 5,000
    // Transfer 10,000 from Bank to Cash
    const transferDeltas = computeTransactionDeltas({
      type: "transfer",
      amount: "10000.00",
      accountId: bankId,
      targetAccountId: cashId,
    });

    const sorted = consolidateDeltas(transferDeltas);
    expect(sorted).toEqual([
      { accountId: cashId, deltaCents: 1000000n },
      { accountId: bankId, deltaCents: -1000000n },
    ]);

    const newBank = addMoney("50000.00", fromCents(-1000000n));
    const newCash = addMoney("5000.00", fromCents(1000000n));
    expect(newBank).toBe("40000.00");
    expect(newCash).toBe("15000.00");

    const summary = computeFinancialSummary({
      accounts: [
        { openingBalance: "50000.00", accountType: "bank", currentBalance: newBank },
        { openingBalance: "5000.00", accountType: "cash", currentBalance: newCash },
      ],
      transactions: [
        { type: "transfer", amount: "10000.00", deletedAt: null },
      ],
    });

    expect(summary.totalIncome).toBe("0.00");
    expect(summary.totalExpenses).toBe("0.00");
    expect(summary.netOperatingProfit).toBe("0.00");
    expect(summary.totalAccountBalance).toBe("55000.00");
    expect(summary.netBalance).toBe("55000.00");
    expect(summary.balancesReconcile).toBe(true);
  });

  it("reconciles opening + income + deposits - expenses - withdrawals with account balances", () => {
    const summary = computeFinancialSummary({
      accounts: [
        { openingBalance: "10000.00", accountType: "bank", currentBalance: "35000.00" },
        { openingBalance: "2000.00", accountType: "cash", currentBalance: "12000.00" },
      ],
      transactions: [
        { type: "income", amount: "50000.00", deletedAt: null },
        { type: "expense", amount: "15000.00", deletedAt: null },
        { type: "transfer", amount: "10000.00", deletedAt: null },
        { type: "income", amount: "9999.00", deletedAt: new Date() }, // soft-deleted ignored
      ],
    });

    expect(summary.totalIncome).toBe("50000.00");
    expect(summary.totalExpenses).toBe("15000.00");
    expect(summary.netBalance).toBe("47000.00");
    expect(summary.totalAccountBalance).toBe("47000.00");
    expect(summary.balancesReconcile).toBe(true);
  });

  it("reconciles edited internal transfers across different accounts cleanly", () => {
    const acc3 = "33333333-3333-3333-3333-333333333333";
    // Old: 10,000 from bankId -> cashId
    // New: 15,000 from bankId -> acc3
    const reverseOld = computeTransactionDeltas(
      {
        type: "transfer",
        amount: "10000.00",
        accountId: bankId,
        targetAccountId: cashId,
      },
      true
    );
    const applyNew = computeTransactionDeltas(
      {
        type: "transfer",
        amount: "15000.00",
        accountId: bankId,
        targetAccountId: acc3,
      },
      false
    );
    const consolidated = consolidateDeltas([...reverseOld, ...applyNew]);
    expect(consolidated).toEqual([
      { accountId: cashId, deltaCents: -1000000n },
      { accountId: bankId, deltaCents: -500000n },
      { accountId: acc3, deltaCents: 1500000n },
    ]);
    // Sum of all deltas across accounts must equal 0
    const netSystemChange = consolidated.reduce((acc, d) => acc + d.deltaCents, 0n);
    expect(netSystemChange).toBe(0n);
  });
});
