import { z } from "zod";
import { getDataSource } from "@/lib/database/data-source";
import { TABLES } from "@/lib/database/tables";
import type {
  Asset,
  Attachment,
  EmployeePayment,
  Purchase,
  Transaction,
  TransactionCategory,
  TransactionLineItem,
  TransactionType,
} from "@/entities";
import { fromCents, sumMoney, toCents } from "@/lib/money";
import { generateReferenceNumber } from "@/lib/reference";
import type { SessionPayload } from "@/lib/auth/session";
import {
  transactionSchema,
  accountMovementSchema,
  transferSchema,
} from "@/lib/validations/schemas";
import { applyBalanceDeltas, computeTransactionDeltas } from "./accounting.core";
import {
  type AttachmentUploadInput,
  prepareAttachmentRecord,
} from "./attachment.service";
import { recordAuditLog } from "./audit.service";
import { BadRequestError, NotFoundError } from "./errors";

export type { AttachmentUploadInput };

export interface TransactionFilterParams {
  type?: TransactionType | "all";
  source?: "all" | "income" | "expense" | "employee" | "purchase" | "transfer";
  search?: string;
  startDate?: string;
  endDate?: string;
  month?: string; // YYYY-MM
  categoryId?: string;
  paymentMethod?: string;
  accountId?: string;
  limit?: number;
  offset?: number;
}

export async function listTransactions(filters: TransactionFilterParams = {}) {
  const ds = await getDataSource();
  const repo = ds.getRepository<Transaction>(TABLES.Transaction);

  const qb = repo
    .createQueryBuilder("tx")
    .leftJoinAndSelect("tx.account", "account")
    .leftJoinAndSelect("tx.targetAccount", "targetAccount")
    .leftJoinAndSelect("tx.category", "category")
    .leftJoinAndSelect("tx.employee", "employee")
    .where("tx.deletedAt IS NULL");

  if (filters.type && filters.type !== "all") {
    qb.andWhere("tx.type = :type", { type: filters.type });
  }

  if (filters.source && filters.source !== "all") {
    if (filters.source === "income") {
      qb.andWhere("tx.type = :srcType", { srcType: "income" });
    } else if (filters.source === "expense") {
      qb.andWhere("tx.type = :srcType", { srcType: "expense" });
    } else if (filters.source === "employee") {
      qb.andWhere("tx.employeeId IS NOT NULL");
    } else if (filters.source === "purchase") {
      qb.andWhere("tx.purchaseId IS NOT NULL");
    } else if (filters.source === "transfer") {
      qb.andWhere("tx.type IN (:...trfTypes)", {
        trfTypes: ["transfer", "deposit", "withdrawal"],
      });
    }
  }

  if (filters.search?.trim()) {
    const q = `%${filters.search.trim()}%`;
    qb.andWhere(
      "(tx.title ILIKE :q OR tx.referenceNumber ILIKE :q OR tx.partyName ILIKE :q OR tx.description ILIKE :q)",
      { q }
    );
  }

  if (filters.month && /^\d{4}-\d{2}$/.test(filters.month)) {
    const start = `${filters.month}-01`;
    const [y, m] = filters.month.split("-").map(Number);
    const lastDay = new Date(y, m, 0).getDate();
    const end = `${filters.month}-${String(lastDay).padStart(2, "0")}`;
    qb.andWhere("tx.transactionDate >= :mStart AND tx.transactionDate <= :mEnd", {
      mStart: start,
      mEnd: end,
    });
  } else {
    if (filters.startDate) {
      qb.andWhere("tx.transactionDate >= :startDate", {
        startDate: filters.startDate,
      });
    }
    if (filters.endDate) {
      qb.andWhere("tx.transactionDate <= :endDate", {
        endDate: filters.endDate,
      });
    }
  }

  if (filters.categoryId) {
    qb.andWhere(
      "(tx.categoryId = :categoryId OR EXISTS (SELECT 1 FROM jsonb_array_elements(COALESCE(tx.line_items, '[]'::jsonb)) elem WHERE elem->>'categoryId' = :categoryIdText))",
      {
        categoryId: filters.categoryId,
        categoryIdText: filters.categoryId,
      }
    );
  }

  if (filters.paymentMethod && filters.paymentMethod !== "all") {
    qb.andWhere("tx.paymentMethod = :paymentMethod", {
      paymentMethod: filters.paymentMethod,
    });
  }

  if (filters.accountId) {
    qb.andWhere(
      "(tx.accountId = :accountId OR tx.targetAccountId = :accountId)",
      { accountId: filters.accountId }
    );
  }

  qb.orderBy("tx.transactionDate", "DESC").addOrderBy("tx.createdAt", "DESC");

  if (filters.limit) {
    qb.take(filters.limit);
  }
  if (filters.offset) {
    qb.skip(filters.offset);
  }

  const [items, total] = await qb.getManyAndCount();

  // Attach lightweight attachment metadata (without base64 payload)
  const txIds = items.map((t) => t.id);
  const attachmentsMap = new Map<
    string,
    Array<{
      id: string;
      fileName: string;
      mimeType: string;
      fileSize: number;
      storageProvider: string;
      url: string | null;
    }>
  >();
  if (txIds.length > 0) {
    const atts = await ds
      .getRepository<Attachment>(TABLES.Attachment)
      .createQueryBuilder("att")
      .select([
        "att.id",
        "att.fileName",
        "att.mimeType",
        "att.fileSize",
        "att.storageProvider",
        "att.url",
        "att.entityId",
      ])
      .where("att.entityType = :entityType", { entityType: "transaction" })
      .andWhere("att.entityId IN (:...ids)", { ids: txIds })
      .getMany();
    for (const a of atts) {
      const list = attachmentsMap.get(a.entityId) ?? [];
      list.push({
        id: a.id,
        fileName: a.fileName,
        mimeType: a.mimeType,
        fileSize: a.fileSize,
        storageProvider: a.storageProvider,
        url: a.url,
      });
      attachmentsMap.set(a.entityId, list);
    }
  }

  return {
    items: items.map((tx) => ({
      ...tx,
      attachments: attachmentsMap.get(tx.id) ?? [],
    })),
    total,
  };
}

export async function getTransactionById(id: string) {
  const ds = await getDataSource();
  const tx = await ds.getRepository<Transaction>(TABLES.Transaction).findOne({
    where: { id },
    relations: {
      account: true,
      targetAccount: true,
      category: true,
      employee: true,
    },
  });
  if (!tx) {
    throw new NotFoundError("Transaction not found");
  }
  const attachments = await ds
    .getRepository<Attachment>(TABLES.Attachment)
    .createQueryBuilder("att")
    .select([
      "att.id",
      "att.fileName",
      "att.mimeType",
      "att.fileSize",
      "att.storageProvider",
      "att.url",
      "att.createdAt",
    ])
    .where("att.entityType = :entityType", { entityType: "transaction" })
    .andWhere("att.entityId = :entityId", { entityId: tx.id })
    .getMany();

  return { ...tx, attachments };
}

async function resolveVoucherData(
  manager: import("typeorm").EntityManager,
  input: z.infer<typeof transactionSchema>
): Promise<{
  normalizedAmount: string;
  primaryCategoryId: string | null;
  resolvedTitle: string;
  lineItems: TransactionLineItem[] | null;
}> {
  const catRepo = manager.getRepository<TransactionCategory>(
    TABLES.TransactionCategory
  );

  if (input.lineItems && input.lineItems.length > 0) {
    const resolvedLines: TransactionLineItem[] = [];
    for (const item of input.lineItems) {
      let matchedCat: TransactionCategory | null = null;
      const cleanCatId = item.categoryId?.trim() || null;
      if (cleanCatId) {
        matchedCat = await catRepo.findOne({ where: { id: cleanCatId } });
        if (!matchedCat) {
          throw new BadRequestError("One of the selected categories does not exist");
        }
      }
      resolvedLines.push({
        categoryId: cleanCatId,
        categoryCode: (item.categoryCode?.trim() || matchedCat?.code || "").trim(),
        particulars: item.particulars.trim(),
        amount: fromCents(toCents(item.amount)),
      });
    }

    const normalizedAmount = sumMoney(resolvedLines.map((l) => l.amount));
    const primaryCategoryId = resolvedLines[0]?.categoryId || null;
    const autoTitle =
      resolvedLines.length === 1
        ? resolvedLines[0].particulars
        : `${resolvedLines[0].particulars} (+${resolvedLines.length - 1} more)`;
    const resolvedTitle = input.title?.trim() || autoTitle;

    return {
      normalizedAmount,
      primaryCategoryId,
      resolvedTitle,
      lineItems: resolvedLines,
    };
  }

  let singleCat: TransactionCategory | null = null;
  if (input.categoryId) {
    singleCat = await catRepo.findOne({ where: { id: input.categoryId } });
    if (!singleCat) {
      throw new BadRequestError("Selected category does not exist");
    }
  }

  const normalizedAmount = fromCents(toCents(input.amount));
  const resolvedTitle = input.title?.trim() || singleCat?.name || "Voucher Entry";
  const singleLineItems: TransactionLineItem[] = [
    {
      categoryId: input.categoryId || null,
      categoryCode: singleCat?.code || "",
      particulars: resolvedTitle,
      amount: normalizedAmount,
    },
  ];

  return {
    normalizedAmount,
    primaryCategoryId: input.categoryId || null,
    resolvedTitle,
    lineItems: singleLineItems,
  };
}

export async function createIncomeOrExpense(
  rawInput: z.input<typeof transactionSchema>,
  actor: SessionPayload,
  attachment?: AttachmentUploadInput | null
) {
  const input = transactionSchema.parse(rawInput);
  const preparedAttachment = await prepareAttachmentRecord(attachment);
  const prefix = input.type === "income" ? "INC" : "EXP";
  const referenceNumber =
    input.referenceNumber?.trim() ||
    generateReferenceNumber(prefix, input.transactionDate);

  const ds = await getDataSource();

  return ds.transaction(async (manager) => {
    const { normalizedAmount, primaryCategoryId, resolvedTitle, lineItems } =
      await resolveVoucherData(manager, input);

    await applyBalanceDeltas(
      manager,
      computeTransactionDeltas({
        type: input.type,
        amount: normalizedAmount,
        accountId: input.accountId,
      })
    );

    const txRepo = manager.getRepository<Transaction>(TABLES.Transaction);
    const created = await txRepo.save(
      txRepo.create({
        referenceNumber,
        type: input.type,
        title: resolvedTitle,
        description: input.description || null,
        amount: normalizedAmount,
        transactionDate: input.transactionDate,
        paymentMethod: input.paymentMethod,
        accountId: input.accountId,
        targetAccountId: null,
        categoryId: primaryCategoryId,
        partyName: input.partyName || null,
        notes: input.notes || null,
        lineItems,
        createdById: actor.userId,
      })
    );

    if (preparedAttachment) {
      const attRepo = manager.getRepository<Attachment>(TABLES.Attachment);
      await attRepo.save(
        attRepo.create({
          fileName: preparedAttachment.fileName,
          mimeType: preparedAttachment.mimeType,
          fileSize: preparedAttachment.fileSize,
          storageProvider: preparedAttachment.storageProvider,
          url: preparedAttachment.url,
          deleteUrl: preparedAttachment.deleteUrl,
          contentBase64: preparedAttachment.contentBase64,
          entityType: "transaction",
          entityId: created.id,
          uploadedById: actor.userId,
        })
      );
    }

    await recordAuditLog(manager, {
      actor,
      action: "CREATE",
      entityType: "Transaction",
      entityId: created.id,
      summary: `Created ${input.type} "${resolvedTitle}" (${referenceNumber}) for ${normalizedAmount}`,
      newData: {
        referenceNumber,
        type: input.type,
        amount: normalizedAmount,
        accountId: input.accountId,
        transactionDate: input.transactionDate,
        lineItemCount: lineItems?.length ?? 1,
      },
    });

    return created;
  });
}

export async function updateIncomeOrExpense(
  id: string,
  rawInput: z.input<typeof transactionSchema>,
  actor: SessionPayload,
  attachment?: AttachmentUploadInput | null
) {
  const input = transactionSchema.parse(rawInput);
  const preparedAttachment = await prepareAttachmentRecord(attachment);

  const ds = await getDataSource();

  return ds.transaction(async (manager) => {
    const txRepo = manager.getRepository<Transaction>(TABLES.Transaction);
    const existing = await txRepo.findOne({ where: { id } });
    if (!existing || existing.deletedAt) {
      throw new NotFoundError("Transaction not found");
    }
    if (existing.type !== "income" && existing.type !== "expense") {
      throw new BadRequestError("Only income or expense transactions can be edited here");
    }

    const { normalizedAmount, primaryCategoryId, resolvedTitle, lineItems } =
      await resolveVoucherData(manager, input);

    const previousSnapshot = {
      type: existing.type,
      title: existing.title,
      amount: existing.amount,
      accountId: existing.accountId,
      transactionDate: existing.transactionDate,
      categoryId: existing.categoryId,
    };

    // Reverse old delta and apply new delta in a single consolidated atomic step
    const reverseOld = computeTransactionDeltas(
      {
        type: existing.type,
        amount: existing.amount,
        accountId: existing.accountId,
      },
      true
    );
    const applyNew = computeTransactionDeltas(
      {
        type: input.type,
        amount: normalizedAmount,
        accountId: input.accountId,
      },
      false
    );

    await applyBalanceDeltas(manager, [...reverseOld, ...applyNew]);

    existing.type = input.type;
    existing.title = resolvedTitle;
    existing.description = input.description || null;
    existing.amount = normalizedAmount;
    existing.transactionDate = input.transactionDate;
    existing.paymentMethod = input.paymentMethod;
    existing.accountId = input.accountId;
    existing.categoryId = primaryCategoryId;
    existing.partyName = input.partyName || null;
    existing.notes = input.notes || null;
    existing.lineItems = lineItems;
    if (input.referenceNumber?.trim()) {
      existing.referenceNumber = input.referenceNumber.trim();
    }

    const updated = await txRepo.save(existing);

    if (preparedAttachment) {
      const attRepo = manager.getRepository<Attachment>(TABLES.Attachment);
      await attRepo.save(
        attRepo.create({
          fileName: preparedAttachment.fileName,
          mimeType: preparedAttachment.mimeType,
          fileSize: preparedAttachment.fileSize,
          storageProvider: preparedAttachment.storageProvider,
          url: preparedAttachment.url,
          deleteUrl: preparedAttachment.deleteUrl,
          contentBase64: preparedAttachment.contentBase64,
          entityType: "transaction",
          entityId: updated.id,
          uploadedById: actor.userId,
        })
      );
    }

    await recordAuditLog(manager, {
      actor,
      action: "UPDATE",
      entityType: "Transaction",
      entityId: updated.id,
      summary: `Updated ${updated.type} "${updated.title}" (${updated.referenceNumber})`,
      previousData: previousSnapshot,
      newData: {
        type: updated.type,
        title: updated.title,
        amount: updated.amount,
        accountId: updated.accountId,
        transactionDate: updated.transactionDate,
      },
    });

    return updated;
  });
}

export async function softDeleteTransaction(id: string, actor: SessionPayload) {
  const ds = await getDataSource();

  return ds.transaction(async (manager) => {
    const txRepo = manager.getRepository<Transaction>(TABLES.Transaction);
    const existing = await txRepo.findOne({ where: { id } });
    if (!existing || existing.deletedAt) {
      throw new NotFoundError("Transaction not found");
    }

    // Reverse financial impact on account(s)
    const reverseDeltas = computeTransactionDeltas(
      {
        type: existing.type,
        amount: existing.amount,
        accountId: existing.accountId,
        targetAccountId: existing.targetAccountId,
      },
      true
    );

    await applyBalanceDeltas(manager, reverseDeltas);

    // Cascade soft-delete to linked EmployeePayment or Purchase (+ auto Asset)
    if (existing.employeeId) {
      await manager
        .getRepository<EmployeePayment>(TABLES.EmployeePayment)
        .softDelete({ transactionId: existing.id });
    }

    if (existing.purchaseId) {
      await manager
        .getRepository<Asset>(TABLES.Asset)
        .softDelete({ purchaseId: existing.purchaseId });
      await manager
        .getRepository<Purchase>(TABLES.Purchase)
        .softDelete({ id: existing.purchaseId });
    }

    await txRepo.softDelete(existing.id);

    await recordAuditLog(manager, {
      actor,
      action: "DELETE",
      entityType: "Transaction",
      entityId: existing.id,
      summary: `Reversed and deleted ${existing.type} "${existing.title}" (${existing.referenceNumber}) for ${existing.amount}`,
      previousData: {
        referenceNumber: existing.referenceNumber,
        type: existing.type,
        amount: existing.amount,
        accountId: existing.accountId,
        targetAccountId: existing.targetAccountId,
      },
    });

    return { success: true };
  });
}

export async function createAccountMovement(
  rawInput: z.input<typeof accountMovementSchema>,
  actor: SessionPayload
) {
  const input = accountMovementSchema.parse(rawInput);
  const normalizedAmount = fromCents(toCents(input.amount));
  const prefix = input.actionType === "deposit" ? "DEP" : "WDR";
  const referenceNumber =
    input.referenceNumber?.trim() ||
    generateReferenceNumber(prefix, input.transactionDate);

  const ds = await getDataSource();

  return ds.transaction(async (manager) => {
    await applyBalanceDeltas(
      manager,
      computeTransactionDeltas({
        type: input.actionType,
        amount: normalizedAmount,
        accountId: input.accountId,
      })
    );

    const txRepo = manager.getRepository<Transaction>(TABLES.Transaction);
    const created = await txRepo.save(
      txRepo.create({
        referenceNumber,
        type: input.actionType,
        title: input.title,
        description: input.description || null,
        amount: normalizedAmount,
        transactionDate: input.transactionDate,
        paymentMethod: input.paymentMethod,
        accountId: input.accountId,
        targetAccountId: null,
        categoryId: null,
        createdById: actor.userId,
      })
    );

    await recordAuditLog(manager, {
      actor,
      action: "CREATE",
      entityType: "Transaction",
      entityId: created.id,
      summary: `Recorded ${input.actionType} "${input.title}" (${referenceNumber}) for ${normalizedAmount}`,
      newData: {
        type: input.actionType,
        amount: normalizedAmount,
        accountId: input.accountId,
      },
    });

    return created;
  });
}

export async function createTransfer(
  rawInput: z.input<typeof transferSchema>,
  actor: SessionPayload
) {
  const input = transferSchema.parse(rawInput);
  const normalizedAmount = fromCents(toCents(input.amount));
  const referenceNumber =
    input.referenceNumber?.trim() ||
    generateReferenceNumber("TRF", input.transactionDate);

  const ds = await getDataSource();

  return ds.transaction(async (manager) => {
    await applyBalanceDeltas(
      manager,
      computeTransactionDeltas({
        type: "transfer",
        amount: normalizedAmount,
        accountId: input.fromAccountId,
        targetAccountId: input.toAccountId,
      })
    );

    const txRepo = manager.getRepository<Transaction>(TABLES.Transaction);
    const created = await txRepo.save(
      txRepo.create({
        referenceNumber,
        type: "transfer",
        title: input.title,
        description: input.description || null,
        amount: normalizedAmount,
        transactionDate: input.transactionDate,
        paymentMethod: input.paymentMethod,
        accountId: input.fromAccountId,
        targetAccountId: input.toAccountId,
        categoryId: null,
        createdById: actor.userId,
      })
    );

    await recordAuditLog(manager, {
      actor,
      action: "TRANSFER",
      entityType: "Transaction",
      entityId: created.id,
      summary: `Internal transfer "${input.title}" (${referenceNumber}) of ${normalizedAmount}`,
      newData: {
        fromAccountId: input.fromAccountId,
        toAccountId: input.toAccountId,
        amount: normalizedAmount,
      },
    });

    return created;
  });
}

export async function updateAccountMovementOrTransfer(
  id: string,
  rawInput: Record<string, unknown>,
  actor: SessionPayload
) {
  const ds = await getDataSource();

  return ds.transaction(async (manager) => {
    const txRepo = manager.getRepository<Transaction>(TABLES.Transaction);
    const existing = await txRepo.findOne({ where: { id } });
    if (!existing || existing.deletedAt) {
      throw new NotFoundError("Transaction not found");
    }

    if (existing.type === "transfer") {
      const input = transferSchema.parse(rawInput);
      const normalizedAmount = fromCents(toCents(input.amount));

      const reverseOld = computeTransactionDeltas(
        {
          type: "transfer",
          amount: existing.amount,
          accountId: existing.accountId,
          targetAccountId: existing.targetAccountId,
        },
        true
      );
      const applyNew = computeTransactionDeltas(
        {
          type: "transfer",
          amount: normalizedAmount,
          accountId: input.fromAccountId,
          targetAccountId: input.toAccountId,
        },
        false
      );

      await applyBalanceDeltas(manager, [...reverseOld, ...applyNew]);

      existing.accountId = input.fromAccountId;
      existing.targetAccountId = input.toAccountId;
      existing.amount = normalizedAmount;
      existing.transactionDate = input.transactionDate;
      existing.paymentMethod = input.paymentMethod;
      existing.title = input.title;
      existing.description = input.description || null;
      if (input.referenceNumber?.trim()) {
        existing.referenceNumber = input.referenceNumber.trim();
      }

      const saved = await txRepo.save(existing);
      await recordAuditLog(manager, {
        actor,
        action: "UPDATE",
        entityType: "Transaction",
        entityId: saved.id,
        summary: `Updated internal transfer "${saved.title}" (${saved.referenceNumber}) to ${normalizedAmount}`,
      });
      return saved;
    }

    if (existing.type === "deposit" || existing.type === "withdrawal") {
      const input = accountMovementSchema.parse(rawInput);
      const normalizedAmount = fromCents(toCents(input.amount));

      const reverseOld = computeTransactionDeltas(
        {
          type: existing.type,
          amount: existing.amount,
          accountId: existing.accountId,
        },
        true
      );
      const applyNew = computeTransactionDeltas(
        {
          type: input.actionType,
          amount: normalizedAmount,
          accountId: input.accountId,
        },
        false
      );

      await applyBalanceDeltas(manager, [...reverseOld, ...applyNew]);

      existing.type = input.actionType;
      existing.accountId = input.accountId;
      existing.amount = normalizedAmount;
      existing.transactionDate = input.transactionDate;
      existing.paymentMethod = input.paymentMethod;
      existing.title = input.title;
      existing.description = input.description || null;
      if (input.referenceNumber?.trim()) {
        existing.referenceNumber = input.referenceNumber.trim();
      }

      const saved = await txRepo.save(existing);
      await recordAuditLog(manager, {
        actor,
        action: "UPDATE",
        entityType: "Transaction",
        entityId: saved.id,
        summary: `Updated ${saved.type} "${saved.title}" (${saved.referenceNumber}) to ${normalizedAmount}`,
      });
      return saved;
    }

    throw new BadRequestError("Unsupported movement type for update");
  });
}
