import { z } from "zod";
import { getDataSource } from "@/lib/database/data-source";
import { TABLES } from "@/lib/database/tables";
import type { FinancialAccount, Transaction } from "@/entities";
import { addMoney, fromCents, subtractMoney, toCents } from "@/lib/money";
import type { SessionPayload } from "@/lib/auth/session";
import { accountSchema } from "@/lib/validations/schemas";
import { recordAuditLog } from "./audit.service";
import { ConflictError, BadRequestError, NotFoundError } from "./errors";

export async function deleteAccount(id: string, actor: SessionPayload) {
  const ds = await getDataSource();

  return ds.transaction(async (manager) => {
    const repo = manager.getRepository<FinancialAccount>(TABLES.FinancialAccount);
    const existing = await repo
      .createQueryBuilder("acc")
      .setLock("pessimistic_write")
      .where("acc.id = :id", { id })
      .getOne();

    if (!existing) {
      throw new NotFoundError("Account not found");
    }

    const activeCount = await manager
      .getRepository<Transaction>(TABLES.Transaction)
      .createQueryBuilder("tx")
      .where("tx.deletedAt IS NULL")
      .andWhere("(tx.accountId = :id OR tx.targetAccountId = :id)", { id })
      .getCount();

    if (activeCount > 0) {
      throw new ConflictError(
        `Cannot delete "${existing.name}" because it has ${activeCount} active transaction(s). Delete or move those transactions first.`
      );
    }

    const totalAccounts = await repo.count({ where: { isActive: true } });
    if (totalAccounts <= 1) {
      throw new BadRequestError("At least one active financial account must remain.");
    }

    await repo.remove(existing);

    await recordAuditLog(manager, {
      actor,
      action: "DELETE",
      entityType: "FinancialAccount",
      entityId: id,
      summary: `Deleted account "${existing.name}"`,
      previousData: {
        name: existing.name,
        accountType: existing.accountType,
        openingBalance: existing.openingBalance,
        currentBalance: existing.currentBalance,
      },
    });

    return { success: true };
  });
}

export async function listAccounts(includeInactive = false) {
  const ds = await getDataSource();
  const repo = ds.getRepository<FinancialAccount>(TABLES.FinancialAccount);
  const where = includeInactive ? {} : { isActive: true };
  return repo.find({
    where,
    order: { accountType: "ASC", isDefault: "DESC", createdAt: "ASC" },
  });
}

export async function createAccount(
  rawInput: z.input<typeof accountSchema>,
  actor: SessionPayload
) {
  const input = accountSchema.parse(rawInput);
  const opening = fromCents(toCents(input.openingBalance));
  const ds = await getDataSource();

  return ds.transaction(async (manager) => {
    const repo = manager.getRepository<FinancialAccount>(TABLES.FinancialAccount);
    if (input.isDefault) {
      await repo.update({}, { isDefault: false });
    }
    const created = await repo.save(
      repo.create({
        name: input.name,
        accountType: input.accountType,
        bankName: input.accountType === "bank" ? input.bankName || null : null,
        accountNumber:
          input.accountType === "bank" ? input.accountNumber || null : null,
        branch: input.accountType === "bank" ? input.branch || null : null,
        openingBalance: opening,
        currentBalance: opening,
        currency: "BDT",
        isDefault: Boolean(input.isDefault),
        isActive: true,
        notes: input.notes || null,
      })
    );

    await recordAuditLog(manager, {
      actor,
      action: "CREATE",
      entityType: "FinancialAccount",
      entityId: created.id,
      summary: `Created ${input.accountType} account "${input.name}" with opening balance ${opening}`,
      newData: {
        name: created.name,
        accountType: created.accountType,
        openingBalance: opening,
      },
    });

    return created;
  });
}

export async function updateAccount(
  id: string,
  rawInput: z.input<typeof accountSchema>,
  actor: SessionPayload
) {
  const input = accountSchema.parse(rawInput);
  const newOpening = fromCents(toCents(input.openingBalance));
  const ds = await getDataSource();

  return ds.transaction(async (manager) => {
    const repo = manager.getRepository<FinancialAccount>(TABLES.FinancialAccount);
    const existing = await repo
      .createQueryBuilder("acc")
      .setLock("pessimistic_write")
      .where("acc.id = :id", { id })
      .getOne();

    if (!existing) {
      throw new NotFoundError("Account not found");
    }

    const openingDelta = subtractMoney(newOpening, existing.openingBalance);
    const updatedCurrent = addMoney(existing.currentBalance, openingDelta);
    if (toCents(updatedCurrent) < 0n) {
      throw new BadRequestError(
        "Adjusting opening balance to this value would result in a negative current balance."
      );
    }

    const prev = {
      name: existing.name,
      openingBalance: existing.openingBalance,
      currentBalance: existing.currentBalance,
    };

    if (input.isDefault) {
      await repo.update({}, { isDefault: false });
    }

    existing.name = input.name;
    existing.accountType = input.accountType;
    existing.bankName = input.accountType === "bank" ? input.bankName || null : null;
    existing.accountNumber =
      input.accountType === "bank" ? input.accountNumber || null : null;
    existing.branch = input.accountType === "bank" ? input.branch || null : null;
    existing.openingBalance = newOpening;
    existing.currentBalance = updatedCurrent;
    existing.isDefault = Boolean(input.isDefault);
    existing.notes = input.notes || null;

    const saved = await repo.save(existing);

    await recordAuditLog(manager, {
      actor,
      action: "UPDATE",
      entityType: "FinancialAccount",
      entityId: saved.id,
      summary: `Updated account "${saved.name}"`,
      previousData: prev,
      newData: {
        name: saved.name,
        openingBalance: saved.openingBalance,
        currentBalance: saved.currentBalance,
      },
    });

    return saved;
  });
}

export async function getAccountStatement(
  accountId: string,
  filters?: { startDate?: string; endDate?: string }
) {
  const ds = await getDataSource();
  const account = await ds
    .getRepository<FinancialAccount>(TABLES.FinancialAccount)
    .findOne({ where: { id: accountId } });
  if (!account) {
    throw new NotFoundError("Account not found");
  }

  const allTxs = await ds
    .getRepository<Transaction>(TABLES.Transaction)
    .createQueryBuilder("tx")
    .leftJoinAndSelect("tx.account", "account")
    .leftJoinAndSelect("tx.targetAccount", "targetAccount")
    .leftJoinAndSelect("tx.category", "category")
    .where("tx.deletedAt IS NULL")
    .andWhere("(tx.accountId = :id OR tx.targetAccountId = :id)", {
      id: accountId,
    })
    .orderBy("tx.transactionDate", "ASC")
    .addOrderBy("tx.createdAt", "ASC")
    .getMany();

  let runningBalance = account.openingBalance;
  let periodStartBalance = account.openingBalance;
  const rows: Array<{
    id: string;
    referenceNumber: string;
    date: string;
    type: string;
    title: string;
    categoryName: string | null;
    counterparty: string | null;
    paymentMethod: string;
    inflow: string;
    outflow: string;
    runningBalance: string;
  }> = [];

  for (const tx of allTxs) {
    let inflow = "0.00";
    let outflow = "0.00";

    if (tx.type === "income" || tx.type === "deposit") {
      inflow = tx.amount;
      runningBalance = addMoney(runningBalance, tx.amount);
    } else if (tx.type === "expense" || tx.type === "withdrawal") {
      outflow = tx.amount;
      runningBalance = subtractMoney(runningBalance, tx.amount);
    } else if (tx.type === "transfer") {
      if (tx.targetAccountId === accountId) {
        inflow = tx.amount;
        runningBalance = addMoney(runningBalance, tx.amount);
      } else {
        outflow = tx.amount;
        runningBalance = subtractMoney(runningBalance, tx.amount);
      }
    }

    if (filters?.startDate && tx.transactionDate < filters.startDate) {
      periodStartBalance = runningBalance;
      continue;
    }
    if (filters?.endDate && tx.transactionDate > filters.endDate) {
      continue;
    }

    const counterparty =
      tx.type === "transfer"
        ? tx.targetAccountId === accountId
          ? `From: ${tx.account?.name || "Account"}`
          : `To: ${tx.targetAccount?.name || "Account"}`
        : tx.partyName;

    rows.push({
      id: tx.id,
      referenceNumber: tx.referenceNumber,
      date: tx.transactionDate,
      type: tx.type,
      title: tx.title,
      categoryName: tx.category?.name ?? null,
      counterparty,
      paymentMethod: tx.paymentMethod,
      inflow,
      outflow,
      runningBalance,
    });
  }

  return {
    account,
    periodStartBalance,
    closingBalance:
      rows.length > 0 ? rows[rows.length - 1].runningBalance : periodStartBalance,
    entries: rows,
  };
}
