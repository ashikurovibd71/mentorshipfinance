import { describe, expect, it } from "vitest";
import {
  addMoney,
  amountToWords,
  compareMoney,
  formatCurrency,
  fromCents,
  multiplyMoney,
  subtractMoney,
  sumMoney,
  toCents,
} from "@/lib/money";

describe("Decimal-safe money arithmetic", () => {
  it("avoids binary floating-point drift on 0.1 + 0.2", () => {
    expect(addMoney("0.10", "0.20")).toBe("0.30");
    expect(addMoney(0.1, 0.2)).toBe("0.30");
  });

  it("parses formatted strings and rounds half-up cleanly", () => {
    expect(toCents("15,000.50")).toBe(1500050n);
    expect(fromCents(1500050n)).toBe("15000.50");
    expect(toCents("10.005")).toBe(1001n);
    expect(toCents("-250.75")).toBe(-25075n);
  });

  it("multiplies quantity and unit price accurately", () => {
    expect(multiplyMoney("33.33", "1.50")).toBe("50.00");
    expect(multiplyMoney("1250.00", "4")).toBe("5000.00");
  });

  it("subtracts, sums, and compares monetary strings", () => {
    expect(subtractMoney("10000.00", "3250.55")).toBe("6749.45");
    expect(sumMoney(["1000.10", "2000.20", "3000.30"])).toBe("6000.60");
    expect(compareMoney("500.00", "500")).toBe(0);
    expect(compareMoney("499.99", "500.00")).toBe(-1);
    expect(compareMoney("500.01", "500.00")).toBe(1);
  });

  it("formats Taka and negative balances cleanly", () => {
    expect(formatCurrency("15000.00", "৳")).toBe("৳15,000.00");
    expect(formatCurrency("-1250.50", "৳")).toBe("-৳1,250.50");
  });

  it("converts monetary amounts to English invoice words", () => {
    expect(amountToWords("4000.00")).toBe("Four Thousand Taka Only.");
    expect(amountToWords("1250.50")).toBe(
      "One Thousand Two Hundred Fifty Taka and Fifty Paisa Only."
    );
  });
});
