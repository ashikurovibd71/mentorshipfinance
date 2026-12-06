import { describe, expect, it } from "vitest";
import {
  employeePaymentSchema,
  purchaseSchema,
  transactionSchema,
  transferSchema,
} from "@/lib/validations/schemas";

describe("Validation schemas", () => {
  const acc1 = "11111111-1111-4111-8111-111111111111";
  const acc2 = "22222222-2222-4222-8222-222222222222";
  const emp1 = "33333333-3333-4333-8333-333333333333";

  it("rejects transfers where source and destination accounts match", () => {
    const result = transferSchema.safeParse({
      fromAccountId: acc1,
      toAccountId: acc1,
      amount: "1000.00",
      transactionDate: "2026-11-30",
      paymentMethod: "bank_transfer",
      title: "Invalid self-transfer",
    });
    expect(result.success).toBe(false);
  });

  it("validates valid income and expense payloads", () => {
    const valid = transactionSchema.safeParse({
      type: "income",
      title: "Cohort 10 Enrollment",
      amount: "25000.50",
      transactionDate: "2026-11-30",
      paymentMethod: "bank_transfer",
      accountId: acc1,
    });
    expect(valid.success).toBe(true);

    const zeroAmount = transactionSchema.safeParse({
      type: "expense",
      title: "Office Snacks",
      amount: "0",
      transactionDate: "2026-11-30",
      paymentMethod: "cash",
      accountId: acc1,
    });
    expect(zeroAmount.success).toBe(false);
  });

  it("validates teacher payment month format YYYY-MM", () => {
    const valid = employeePaymentSchema.safeParse({
      employeeId: emp1,
      paymentMonth: "2026-11",
      paymentDate: "2026-11-30",
      amount: "15000.00",
      paymentMethod: "bank_transfer",
      purpose: "November 2026 Teacher Honorarium",
      accountId: acc2,
    });
    expect(valid.success).toBe(true);
  });

  it("validates regular and asset purchases", () => {
    const valid = purchaseSchema.safeParse({
      itemName: "Sugar & Jaggery",
      purchaseType: "regular",
      quantity: "5",
      unitPrice: "120.00",
      purchaseDate: "2026-11-30",
      vendorName: "Local Mart",
      paymentMethod: "cash",
      accountId: acc1,
    });
    expect(valid.success).toBe(true);
  });
});
