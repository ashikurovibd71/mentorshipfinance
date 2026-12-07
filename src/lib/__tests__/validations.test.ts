import { describe, expect, it } from "vitest";
import {
  assetAuditSchema,
  assetSchema,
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

  it("validates asset custody and audit actions", () => {
    const missingHolder = assetAuditSchema.safeParse({
      action: "assign",
      auditDate: "2026-12-08",
      condition: "good",
    });
    expect(missingHolder.success).toBe(false);

    const assignedToEmployee = assetAuditSchema.safeParse({
      action: "assign",
      employeeId: emp1,
      auditDate: "2026-12-08",
      condition: "good",
      notes: "MacBook Pro handed over with charger",
    });
    expect(assignedToEmployee.success).toBe(true);

    const verified = assetAuditSchema.safeParse({
      action: "verify",
      auditDate: "2026-12-08",
      condition: "fair",
    });
    expect(verified.success).toBe(true);

    const assetWithHolder = assetSchema.safeParse({
      name: "iPhone 15 Pro",
      category: "Mobile Device",
      purchaseDate: "2026-12-01",
      purchaseValue: "145000.00",
      currentValue: "145000.00",
      quantity: 1,
      assignedToEmployeeId: emp1,
    });
    expect(assetWithHolder.success).toBe(true);
  });
});
