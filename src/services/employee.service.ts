import { z } from "zod";
import { getDataSource } from "@/lib/database/data-source";
import { TABLES } from "@/lib/database/tables";
import type {
  Attachment,
  Employee,
  EmployeePayment,
  Transaction,
  TransactionCategory,
} from "@/entities";
import { fromCents, sumMoney, toCents } from "@/lib/money";
import { generateReferenceNumber } from "@/lib/reference";
import type { SessionPayload } from "@/lib/auth/session";
import {
  employeeSchema,
  employeePaymentSchema,
} from "@/lib/validations/schemas";
import { applyBalanceDeltas, computeTransactionDeltas } from "./accounting.core";
import { recordAuditLog } from "./audit.service";
import { getCompanySettings } from "./settings.service";
import { sendEmployeePaymentInvoiceEmail } from "@/lib/email/mailer";
import { BadRequestError, NotFoundError } from "./errors";

export async function listEmployees(filters?: {
  roleType?: "teacher" | "staff" | "all";
  status?: "active" | "inactive" | "all";
  search?: string;
}) {
  const ds = await getDataSource();
  const qb = ds.getRepository<Employee>(TABLES.Employee).createQueryBuilder("emp");

  if (filters?.roleType && filters.roleType !== "all") {
    qb.andWhere("emp.roleType = :roleType", { roleType: filters.roleType });
  }
  if (filters?.status && filters.status !== "all") {
    qb.andWhere("emp.status = :status", { status: filters.status });
  }
  if (filters?.search?.trim()) {
    const q = `%${filters.search.trim()}%`;
    qb.andWhere(
      "(emp.name ILIKE :q OR emp.designation ILIKE :q OR emp.employeeCode ILIKE :q OR emp.phone ILIKE :q)",
      { q }
    );
  }

  qb.orderBy("emp.name", "ASC");

  // Run employee list and payment sums in parallel to avoid extra network latency
  const [employees, rawSums] = await Promise.all([
    qb.getMany(),
    ds
      .getRepository<EmployeePayment>(TABLES.EmployeePayment)
      .createQueryBuilder("ep")
      .select("ep.employeeId", "employeeId")
      .addSelect("COALESCE(SUM(ep.amount), 0)", "totalPaid")
      .addSelect("COUNT(ep.id)", "paymentCount")
      .where("ep.deletedAt IS NULL")
      .groupBy("ep.employeeId")
      .getRawMany<{
        employeeId: string;
        totalPaid: string;
        paymentCount: string;
      }>(),
  ]);

  const sumMap = new Map(
    rawSums.map((r) => [
      r.employeeId,
      {
        totalPaid: fromCents(toCents(r.totalPaid || "0")),
        paymentCount: Number(r.paymentCount || 0),
      },
    ])
  );

  return employees.map((emp) => ({
    ...emp,
    totalPaid: sumMap.get(emp.id)?.totalPaid ?? "0.00",
    paymentCount: sumMap.get(emp.id)?.paymentCount ?? 0,
  }));
}

export async function createEmployee(
  rawInput: z.input<typeof employeeSchema>,
  actor: SessionPayload
) {
  const input = employeeSchema.parse(rawInput);
  const employeeCode =
    input.employeeCode?.trim() || generateReferenceNumber("EMP");
  const salary = fromCents(toCents(input.monthlySalary));
  const ds = await getDataSource();

  return ds.transaction(async (manager) => {
    const repo = manager.getRepository<Employee>(TABLES.Employee);
    const created = await repo.save(
      repo.create({
        employeeCode,
        name: input.name,
        roleType: input.roleType,
        designation: input.designation,
        department: input.department || null,
        email: input.email || null,
        phone: input.phone || null,
        address: input.address || null,
        monthlySalary: salary,
        joiningDate: input.joiningDate || null,
        status: input.status,
        notes: input.notes || null,
      })
    );

    await recordAuditLog(manager, {
      actor,
      action: "CREATE",
      entityType: "Employee",
      entityId: created.id,
      summary: `Created ${input.roleType} profile "${input.name}" (${employeeCode})`,
      newData: {
        employeeCode,
        name: input.name,
        roleType: input.roleType,
        designation: input.designation,
      },
    });

    return created;
  });
}

export async function updateEmployee(
  id: string,
  rawInput: z.input<typeof employeeSchema>,
  actor: SessionPayload
) {
  const input = employeeSchema.parse(rawInput);
  const salary = fromCents(toCents(input.monthlySalary));
  const ds = await getDataSource();

  return ds.transaction(async (manager) => {
    const repo = manager.getRepository<Employee>(TABLES.Employee);
    const existing = await repo.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundError("Teacher or employee profile not found");
    }

    existing.name = input.name;
    existing.roleType = input.roleType;
    existing.designation = input.designation;
    existing.department = input.department || null;
    existing.email = input.email || null;
    existing.phone = input.phone || null;
    existing.address = input.address || null;
    existing.monthlySalary = salary;
    existing.joiningDate = input.joiningDate || null;
    existing.status = input.status;
    existing.notes = input.notes || null;
    if (input.employeeCode?.trim()) {
      existing.employeeCode = input.employeeCode.trim();
    }

    const saved = await repo.save(existing);

    await recordAuditLog(manager, {
      actor,
      action: "UPDATE",
      entityType: "Employee",
      entityId: saved.id,
      summary: `Updated profile "${saved.name}" (${saved.employeeCode})`,
    });

    return saved;
  });
}

export async function getEmployeeLedger(
  id: string,
  filters?: { paymentMonth?: string }
) {
  const ds = await getDataSource();
  const employee = await ds.getRepository<Employee>(TABLES.Employee).findOne({ where: { id } });
  if (!employee) {
    throw new NotFoundError("Employee or teacher not found");
  }

  const qb = ds
    .getRepository<EmployeePayment>(TABLES.EmployeePayment)
    .createQueryBuilder("ep")
    .leftJoinAndSelect("ep.account", "account")
    .leftJoinAndSelect("ep.employee", "employee")
    .where("ep.employeeId = :id", { id })
    .andWhere("ep.deletedAt IS NULL");

  if (filters?.paymentMonth && /^\d{4}-\d{2}$/.test(filters.paymentMonth)) {
    qb.andWhere("ep.paymentMonth = :month", { month: filters.paymentMonth });
  }

  qb.orderBy("ep.paymentDate", "DESC").addOrderBy("ep.createdAt", "DESC");
  const payments = await qb.getMany();
  const totalPaid = sumMoney(payments.map((p) => p.amount));

  return {
    employee,
    payments,
    totalPaid,
  };
}

export async function listEmployeePayments(filters?: {
  employeeId?: string;
  paymentMonth?: string;
  roleType?: "teacher" | "staff" | "all";
  startDate?: string;
  endDate?: string;
  search?: string;
}) {
  const ds = await getDataSource();
  const qb = ds
    .getRepository<EmployeePayment>(TABLES.EmployeePayment)
    .createQueryBuilder("ep")
    .leftJoinAndSelect("ep.employee", "employee")
    .leftJoinAndSelect("ep.account", "account")
    .where("ep.deletedAt IS NULL");

  if (filters?.employeeId) {
    qb.andWhere("ep.employeeId = :employeeId", {
      employeeId: filters.employeeId,
    });
  }
  if (filters?.paymentMonth && /^\d{4}-\d{2}$/.test(filters.paymentMonth)) {
    qb.andWhere("ep.paymentMonth = :paymentMonth", {
      paymentMonth: filters.paymentMonth,
    });
  }
  if (filters?.roleType && filters.roleType !== "all") {
    qb.andWhere("employee.roleType = :roleType", {
      roleType: filters.roleType,
    });
  }
  if (filters?.startDate) {
    qb.andWhere("ep.paymentDate >= :startDate", { startDate: filters.startDate });
  }
  if (filters?.endDate) {
    qb.andWhere("ep.paymentDate <= :endDate", { endDate: filters.endDate });
  }
  if (filters?.search?.trim()) {
    const q = `%${filters.search.trim()}%`;
    qb.andWhere(
      "(employee.name ILIKE :q OR ep.voucherNumber ILIKE :q OR ep.purpose ILIKE :q)",
      { q }
    );
  }

  qb.orderBy("ep.paymentDate", "DESC").addOrderBy("ep.createdAt", "DESC");
  return qb.getMany();
}

export async function getEmployeePaymentById(id: string) {
  const ds = await getDataSource();
  const payment = await ds.getRepository<EmployeePayment>(TABLES.EmployeePayment).findOne({
    where: { id },
    relations: { employee: true, account: true, transaction: true },
  });
  if (!payment || payment.deletedAt) {
    throw new NotFoundError("Payment voucher not found");
  }
  return payment;
}

export async function recordEmployeePayment(
  rawInput: z.input<typeof employeePaymentSchema>,
  actor: SessionPayload
) {
  const input = employeePaymentSchema.parse(rawInput);
  const amount = fromCents(toCents(input.amount));
  const voucherNumber =
    input.voucherNumber?.trim() ||
    generateReferenceNumber("PAY", input.paymentDate);

  const ds = await getDataSource();

  return ds.transaction(async (manager) => {
    const employee = await manager
      .getRepository<Employee>(TABLES.Employee)
      .findOne({ where: { id: input.employeeId } });
    if (!employee) {
      throw new NotFoundError("Selected teacher or employee was not found");
    }

    // Resolve matching Expense Category ("Teacher Payment" or "Employee Salary")
    const categoryName =
      employee.roleType === "teacher" ? "Teacher Payment" : "Employee Salary";
    const category = await manager
      .getRepository<TransactionCategory>(TABLES.TransactionCategory)
      .findOne({ where: { name: categoryName, type: "expense" } });

    // Atomically deduct from selected Bank or Cash account
    await applyBalanceDeltas(
      manager,
      computeTransactionDeltas({
        type: "expense",
        amount,
        accountId: input.accountId,
      })
    );

    const txRepo = manager.getRepository<Transaction>(TABLES.Transaction);
    const linkedTx = await txRepo.save(
      txRepo.create({
        referenceNumber: voucherNumber,
        type: "expense",
        title: `${employee.roleType === "teacher" ? "Teacher Payment" : "Salary"}: ${employee.name} (${input.paymentMonth})`,
        description: input.description || input.purpose,
        amount,
        transactionDate: input.paymentDate,
        paymentMethod: input.paymentMethod,
        accountId: input.accountId,
        categoryId: category?.id ?? null,
        partyName: employee.name,
        employeeId: employee.id,
        createdById: actor.userId,
      })
    );

    const epRepo = manager.getRepository<EmployeePayment>(TABLES.EmployeePayment);
    const payment = await epRepo.save(
      epRepo.create({
        voucherNumber,
        employeeId: employee.id,
        paymentMonth: input.paymentMonth,
        paymentDate: input.paymentDate,
        amount,
        paymentMethod: input.paymentMethod,
        purpose: input.purpose,
        description: input.description || null,
        accountId: input.accountId,
        transactionId: linkedTx.id,
        createdById: actor.userId,
      })
    );

    await recordAuditLog(manager, {
      actor,
      action: "CREATE",
      entityType: "EmployeePayment",
      entityId: payment.id,
      summary: `Paid ${amount} to ${employee.name} (${voucherNumber}) for ${input.paymentMonth}`,
      newData: {
        voucherNumber,
        employeeId: employee.id,
        paymentMonth: input.paymentMonth,
        amount,
        accountId: input.accountId,
      },
    });

    return payment;
  });
}

export async function deleteEmployee(id: string, actor: SessionPayload) {
  const ds = await getDataSource();

  return ds.transaction(async (manager) => {
    const repo = manager.getRepository<Employee>(TABLES.Employee);
    const existing = await repo.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundError("Teacher or employee profile not found");
    }

    const epRepo = manager.getRepository<EmployeePayment>(TABLES.EmployeePayment);
    const txRepo = manager.getRepository<Transaction>(TABLES.Transaction);

    // Reverse financial impact of all active payments before cascade delete
    const activePayments = await epRepo
      .createQueryBuilder("ep")
      .where("ep.employeeId = :id", { id })
      .andWhere("ep.deletedAt IS NULL")
      .getMany();

    for (const payment of activePayments) {
      if (payment.transactionId) {
        const linkedTx = await txRepo.findOne({
          where: { id: payment.transactionId },
        });
        if (linkedTx && !linkedTx.deletedAt) {
          await applyBalanceDeltas(
            manager,
            computeTransactionDeltas(
              {
                type: linkedTx.type,
                amount: linkedTx.amount,
                accountId: linkedTx.accountId,
              },
              true
            )
          );
        }
      }
    }

    // Clean up attachments & all linked payment/transaction rows (including soft-deleted)
    const allTxs = await txRepo
      .createQueryBuilder("tx")
      .withDeleted()
      .select(["tx.id"])
      .where("tx.employeeId = :id", { id })
      .getMany();
    const txIds = allTxs.map((t) => t.id);

    if (txIds.length > 0) {
      await manager
        .getRepository<Attachment>(TABLES.Attachment)
        .createQueryBuilder()
        .delete()
        .where("entityType = :type AND entityId IN (:...ids)", {
          type: "transaction",
          ids: txIds,
        })
        .execute();
    }

    await epRepo
      .createQueryBuilder()
      .delete()
      .where("employeeId = :id", { id })
      .execute();

    await txRepo
      .createQueryBuilder()
      .delete()
      .where("employeeId = :id", { id })
      .execute();

    await repo.remove(existing);

    await recordAuditLog(manager, {
      actor,
      action: "DELETE",
      entityType: "Employee",
      entityId: id,
      summary: `Cascade-deleted ${existing.roleType} profile "${existing.name}" (${existing.employeeCode}) and ${activePayments.length} payment(s)`,
    });

    return { success: true };
  });
}

export async function updateEmployeePayment(
  id: string,
  rawInput: z.input<typeof employeePaymentSchema>,
  actor: SessionPayload
) {
  const input = employeePaymentSchema.parse(rawInput);
  const amount = fromCents(toCents(input.amount));
  const ds = await getDataSource();

  return ds.transaction(async (manager) => {
    const epRepo = manager.getRepository<EmployeePayment>(TABLES.EmployeePayment);
    const existing = await epRepo.findOne({ where: { id } });
    if (!existing || existing.deletedAt) {
      throw new NotFoundError("Payment record not found");
    }

    const employee = await manager
      .getRepository<Employee>(TABLES.Employee)
      .findOne({ where: { id: input.employeeId } });
    if (!employee) {
      throw new NotFoundError("Selected teacher or employee was not found");
    }

    const categoryName =
      employee.roleType === "teacher" ? "Teacher Payment" : "Employee Salary";
    const category = await manager
      .getRepository<TransactionCategory>(TABLES.TransactionCategory)
      .findOne({ where: { name: categoryName, type: "expense" } });

    const txRepo = manager.getRepository<Transaction>(TABLES.Transaction);
    const linkedTx = existing.transactionId
      ? await txRepo.findOne({ where: { id: existing.transactionId } })
      : null;

    if (linkedTx && !linkedTx.deletedAt) {
      const reverseOld = computeTransactionDeltas(
        {
          type: linkedTx.type,
          amount: linkedTx.amount,
          accountId: linkedTx.accountId,
        },
        true
      );
      const applyNew = computeTransactionDeltas(
        {
          type: "expense",
          amount,
          accountId: input.accountId,
        },
        false
      );
      await applyBalanceDeltas(manager, [...reverseOld, ...applyNew]);

      linkedTx.title = `${employee.roleType === "teacher" ? "Teacher Payment" : "Salary"}: ${employee.name} (${input.paymentMonth})`;
      linkedTx.description = input.description || input.purpose;
      linkedTx.amount = amount;
      linkedTx.transactionDate = input.paymentDate;
      linkedTx.paymentMethod = input.paymentMethod;
      linkedTx.accountId = input.accountId;
      linkedTx.categoryId = category?.id ?? null;
      linkedTx.partyName = employee.name;
      linkedTx.employeeId = employee.id;
      if (input.voucherNumber?.trim()) {
        linkedTx.referenceNumber = input.voucherNumber.trim();
      }
      await txRepo.save(linkedTx);
    } else {
      throw new BadRequestError("Linked ledger transaction missing");
    }

    existing.employeeId = employee.id;
    existing.paymentMonth = input.paymentMonth;
    existing.paymentDate = input.paymentDate;
    existing.amount = amount;
    existing.paymentMethod = input.paymentMethod;
    existing.purpose = input.purpose;
    existing.description = input.description || null;
    existing.accountId = input.accountId;
    if (input.voucherNumber?.trim()) {
      existing.voucherNumber = input.voucherNumber.trim();
    }

    const saved = await epRepo.save(existing);

    await recordAuditLog(manager, {
      actor,
      action: "UPDATE",
      entityType: "EmployeePayment",
      entityId: saved.id,
      summary: `Updated payment ${saved.voucherNumber} to ${amount} for ${employee.name}`,
    });

    return saved;
  });
}

export async function deleteEmployeePayment(id: string, actor: SessionPayload) {
  const ds = await getDataSource();

  return ds.transaction(async (manager) => {
    const epRepo = manager.getRepository<EmployeePayment>(TABLES.EmployeePayment);
    const existing = await epRepo.findOne({
      where: { id },
      relations: { employee: true },
    });
    if (!existing || existing.deletedAt) {
      throw new NotFoundError("Payment record not found");
    }

    if (existing.transactionId) {
      const txRepo = manager.getRepository<Transaction>(TABLES.Transaction);
      const linkedTx = await txRepo.findOne({
        where: { id: existing.transactionId },
      });
      if (linkedTx && !linkedTx.deletedAt) {
        await applyBalanceDeltas(
          manager,
          computeTransactionDeltas(
            {
              type: linkedTx.type,
              amount: linkedTx.amount,
              accountId: linkedTx.accountId,
            },
            true
          )
        );
        await txRepo.softDelete(linkedTx.id);
      }
    }

    await epRepo.softDelete(existing.id);

    await recordAuditLog(manager, {
      actor,
      action: "DELETE",
      entityType: "EmployeePayment",
      entityId: existing.id,
      summary: `Reversed payment ${existing.voucherNumber} (${existing.amount}) for ${existing.employee?.name ?? existing.employeeId}`,
      previousData: {
        voucherNumber: existing.voucherNumber,
        amount: existing.amount,
        paymentMonth: existing.paymentMonth,
      },
    });

    return { success: true };
  });
}

export async function sendPaymentInvoiceEmailById(
  idOrTransactionId: string,
  force = true
) {
  const ds = await getDataSource();
  const repo = ds.getRepository<EmployeePayment>(TABLES.EmployeePayment);

  const payment = await repo.findOne({
    where: [{ id: idOrTransactionId }, { transactionId: idOrTransactionId }],
    relations: { employee: true, account: true },
  });

  if (!payment || payment.deletedAt) {
    throw new NotFoundError("Payment voucher not found");
  }
  if (!payment.employee) {
    throw new NotFoundError("Employee profile not found for this payment");
  }

  const settings = await getCompanySettings();
  return sendEmployeePaymentInvoiceEmail({
    payment,
    employee: payment.employee,
    accountName: payment.account?.name || "Account",
    settings,
    force,
  });
}
