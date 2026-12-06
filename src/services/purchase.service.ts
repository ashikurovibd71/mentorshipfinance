import { z } from "zod";
import { getDataSource } from "@/lib/database/data-source";
import { TABLES } from "@/lib/database/tables";
import type {
  Asset,
  Attachment,
  Purchase,
  Transaction,
  TransactionCategory,
} from "@/entities";
import { fromCents, multiplyMoney, toCents } from "@/lib/money";
import { generateReferenceNumber } from "@/lib/reference";
import type { SessionPayload } from "@/lib/auth/session";
import { purchaseSchema } from "@/lib/validations/schemas";
import { applyBalanceDeltas, computeTransactionDeltas } from "./accounting.core";
import {
  type AttachmentUploadInput,
  prepareAttachmentRecord,
} from "./attachment.service";
import { recordAuditLog } from "./audit.service";
import { NotFoundError } from "./errors";

export async function listPurchases(filters?: {
  purchaseType?: "regular" | "asset" | "all";
  startDate?: string;
  endDate?: string;
  search?: string;
}) {
  const ds = await getDataSource();
  const qb = ds
    .getRepository<Purchase>(TABLES.Purchase)
    .createQueryBuilder("p")
    .leftJoinAndSelect("p.account", "account")
    .leftJoinAndSelect("p.category", "category")
    .where("p.deletedAt IS NULL");

  if (filters?.purchaseType && filters.purchaseType !== "all") {
    qb.andWhere("p.purchaseType = :purchaseType", {
      purchaseType: filters.purchaseType,
    });
  }
  if (filters?.startDate) {
    qb.andWhere("p.purchaseDate >= :startDate", { startDate: filters.startDate });
  }
  if (filters?.endDate) {
    qb.andWhere("p.purchaseDate <= :endDate", { endDate: filters.endDate });
  }
  if (filters?.search?.trim()) {
    const q = `%${filters.search.trim()}%`;
    qb.andWhere(
      "(p.itemName ILIKE :q OR p.vendorName ILIKE :q OR p.referenceNumber ILIKE :q OR p.description ILIKE :q)",
      { q }
    );
  }

  qb.orderBy("p.purchaseDate", "DESC").addOrderBy("p.createdAt", "DESC");
  const items = await qb.getMany();

  const ids = items.map((p) => p.id);
  const attMap = new Map<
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
  if (ids.length > 0) {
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
      .where("att.entityType = :entityType", { entityType: "purchase" })
      .andWhere("att.entityId IN (:...ids)", { ids })
      .getMany();
    for (const a of atts) {
      const list = attMap.get(a.entityId) ?? [];
      list.push({
        id: a.id,
        fileName: a.fileName,
        mimeType: a.mimeType,
        fileSize: a.fileSize,
        storageProvider: a.storageProvider,
        url: a.url,
      });
      attMap.set(a.entityId, list);
    }
  }

  return items.map((p) => ({
    ...p,
    attachments: attMap.get(p.id) ?? [],
  }));
}

export async function getPurchaseById(id: string) {
  const ds = await getDataSource();
  const purchase = await ds.getRepository<Purchase>(TABLES.Purchase).findOne({
    where: { id },
    relations: { account: true, category: true, transaction: true },
  });
  if (!purchase || purchase.deletedAt) {
    throw new NotFoundError("Purchase record not found");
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
    .where("att.entityType = :entityType", { entityType: "purchase" })
    .andWhere("att.entityId = :entityId", { entityId: purchase.id })
    .getMany();

  const linkedAsset = await ds
    .getRepository<Asset>(TABLES.Asset)
    .findOne({ where: { purchaseId: purchase.id } });

  return {
    ...purchase,
    attachments,
    linkedAsset: linkedAsset && !linkedAsset.deletedAt ? linkedAsset : null,
  };
}

export async function createPurchase(
  rawInput: z.input<typeof purchaseSchema>,
  actor: SessionPayload,
  attachment?: AttachmentUploadInput | null
) {
  const input = purchaseSchema.parse(rawInput);
  const preparedAttachment = await prepareAttachmentRecord(attachment);

  const quantity = fromCents(toCents(input.quantity));
  const unitPrice = fromCents(toCents(input.unitPrice));
  const totalAmount = multiplyMoney(unitPrice, quantity);
  const referenceNumber =
    input.referenceNumber?.trim() ||
    generateReferenceNumber("PUR", input.purchaseDate);

  const ds = await getDataSource();

  return ds.transaction(async (manager) => {
    const purchaseCat = input.categoryId
      ? await manager
          .getRepository<TransactionCategory>(TABLES.TransactionCategory)
          .findOne({ where: { id: input.categoryId } })
      : null;

    // Resolve an expense category for the financial ledger transaction
    const expenseCategoryName =
      input.purchaseType === "asset" ? "Equipment" : "Office Supplies";
    const expenseCat = await manager
      .getRepository<TransactionCategory>(TABLES.TransactionCategory)
      .findOne({ where: { name: expenseCategoryName, type: "expense" } });

    await applyBalanceDeltas(
      manager,
      computeTransactionDeltas({
        type: "expense",
        amount: totalAmount,
        accountId: input.accountId,
      })
    );

    const txRepo = manager.getRepository<Transaction>(TABLES.Transaction);
    const linkedTx = await txRepo.save(
      txRepo.create({
        referenceNumber,
        type: "expense",
        title: `Purchase: ${input.itemName} (x${quantity})`,
        description: input.description || `Vendor: ${input.vendorName}`,
        amount: totalAmount,
        transactionDate: input.purchaseDate,
        paymentMethod: input.paymentMethod,
        accountId: input.accountId,
        categoryId: expenseCat?.id ?? null,
        partyName: input.vendorName,
        createdById: actor.userId,
      })
    );

    const purchaseRepo = manager.getRepository<Purchase>(TABLES.Purchase);
    const purchase = await purchaseRepo.save(
      purchaseRepo.create({
        referenceNumber,
        itemName: input.itemName,
        purchaseType: input.purchaseType,
        quantity,
        unitPrice,
        totalAmount,
        purchaseDate: input.purchaseDate,
        vendorName: input.vendorName,
        paymentMethod: input.paymentMethod,
        accountId: input.accountId,
        categoryId: purchaseCat?.id ?? null,
        transactionId: linkedTx.id,
        description: input.description || null,
        createdById: actor.userId,
      })
    );

    linkedTx.purchaseId = purchase.id;
    await txRepo.save(linkedTx);

    if (input.purchaseType === "asset") {
      const assetRepo = manager.getRepository<Asset>(TABLES.Asset);
      const assetCode = generateReferenceNumber("AST", input.purchaseDate);
      const qtyInt = Math.max(1, Math.round(Number(quantity)));
      await assetRepo.save(
        assetRepo.create({
          assetCode,
          name: input.itemName,
          category: purchaseCat?.name || "Equipment",
          purchaseDate: input.purchaseDate,
          purchaseValue: totalAmount,
          currentValue: totalAmount,
          quantity: qtyInt,
          location: input.assetLocation || "Main Office",
          condition: "new",
          status: "active",
          serialNumber: input.assetSerialNumber || null,
          description: input.description || `Purchased from ${input.vendorName}`,
          purchaseId: purchase.id,
        })
      );
    }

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
          entityType: "purchase",
          entityId: purchase.id,
          uploadedById: actor.userId,
        })
      );
    }

    await recordAuditLog(manager, {
      actor,
      action: "CREATE",
      entityType: "Purchase",
      entityId: purchase.id,
      summary: `Recorded ${input.purchaseType} purchase "${input.itemName}" (${referenceNumber}) for ${totalAmount}`,
      newData: {
        referenceNumber,
        itemName: input.itemName,
        totalAmount,
        purchaseType: input.purchaseType,
      },
    });

    return purchase;
  });
}

export async function updatePurchase(
  id: string,
  rawInput: z.input<typeof purchaseSchema>,
  actor: SessionPayload,
  attachment?: AttachmentUploadInput | null
) {
  const input = purchaseSchema.parse(rawInput);
  const preparedAttachment = await prepareAttachmentRecord(attachment);

  const quantity = fromCents(toCents(input.quantity));
  const unitPrice = fromCents(toCents(input.unitPrice));
  const totalAmount = multiplyMoney(unitPrice, quantity);

  const ds = await getDataSource();

  return ds.transaction(async (manager) => {
    const purchaseRepo = manager.getRepository<Purchase>(TABLES.Purchase);
    const existing = await purchaseRepo.findOne({ where: { id } });
    if (!existing || existing.deletedAt) {
      throw new NotFoundError("Purchase record not found");
    }

    const purchaseCat = input.categoryId
      ? await manager
          .getRepository<TransactionCategory>(TABLES.TransactionCategory)
          .findOne({ where: { id: input.categoryId } })
      : null;

    const expenseCategoryName =
      input.purchaseType === "asset" ? "Equipment" : "Office Supplies";
    const expenseCat = await manager
      .getRepository<TransactionCategory>(TABLES.TransactionCategory)
      .findOne({ where: { name: expenseCategoryName, type: "expense" } });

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
          amount: totalAmount,
          accountId: input.accountId,
        },
        false
      );
      await applyBalanceDeltas(manager, [...reverseOld, ...applyNew]);

      linkedTx.title = `Purchase: ${input.itemName} (x${quantity})`;
      linkedTx.description = input.description || `Vendor: ${input.vendorName}`;
      linkedTx.amount = totalAmount;
      linkedTx.transactionDate = input.purchaseDate;
      linkedTx.paymentMethod = input.paymentMethod;
      linkedTx.accountId = input.accountId;
      linkedTx.categoryId = expenseCat?.id ?? null;
      linkedTx.partyName = input.vendorName;
      if (input.referenceNumber?.trim()) {
        linkedTx.referenceNumber = input.referenceNumber.trim();
      }
      await txRepo.save(linkedTx);
    }

    existing.itemName = input.itemName;
    existing.purchaseType = input.purchaseType;
    existing.quantity = quantity;
    existing.unitPrice = unitPrice;
    existing.totalAmount = totalAmount;
    existing.purchaseDate = input.purchaseDate;
    existing.vendorName = input.vendorName;
    existing.paymentMethod = input.paymentMethod;
    existing.accountId = input.accountId;
    existing.categoryId = purchaseCat?.id ?? null;
    existing.description = input.description || null;
    if (input.referenceNumber?.trim()) {
      existing.referenceNumber = input.referenceNumber.trim();
    }
    const saved = await purchaseRepo.save(existing);

    // Sync linked asset record
    const assetRepo = manager.getRepository<Asset>(TABLES.Asset);
    const existingAsset = await assetRepo.findOne({
      where: { purchaseId: saved.id },
    });
    const qtyInt = Math.max(1, Math.round(Number(quantity)));

    if (input.purchaseType === "asset") {
      if (existingAsset && !existingAsset.deletedAt) {
        existingAsset.name = input.itemName;
        existingAsset.category = purchaseCat?.name || "Equipment";
        existingAsset.purchaseDate = input.purchaseDate;
        existingAsset.purchaseValue = totalAmount;
        existingAsset.currentValue = totalAmount;
        existingAsset.quantity = qtyInt;
        if (input.assetLocation) existingAsset.location = input.assetLocation;
        if (input.assetSerialNumber !== undefined) {
          existingAsset.serialNumber = input.assetSerialNumber || null;
        }
        existingAsset.description =
          input.description || `Purchased from ${input.vendorName}`;
        await assetRepo.save(existingAsset);
      } else {
        const assetCode = generateReferenceNumber("AST", input.purchaseDate);
        await assetRepo.save(
          assetRepo.create({
            assetCode,
            name: input.itemName,
            category: purchaseCat?.name || "Equipment",
            purchaseDate: input.purchaseDate,
            purchaseValue: totalAmount,
            currentValue: totalAmount,
            quantity: qtyInt,
            location: input.assetLocation || "Main Office",
            condition: "new",
            status: "active",
            serialNumber: input.assetSerialNumber || null,
            description:
              input.description || `Purchased from ${input.vendorName}`,
            purchaseId: saved.id,
          })
        );
      }
    } else if (existingAsset && !existingAsset.deletedAt) {
      await assetRepo.softDelete(existingAsset.id);
    }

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
          entityType: "purchase",
          entityId: saved.id,
          uploadedById: actor.userId,
        })
      );
    }

    await recordAuditLog(manager, {
      actor,
      action: "UPDATE",
      entityType: "Purchase",
      entityId: saved.id,
      summary: `Updated purchase "${saved.itemName}" (${saved.referenceNumber}) to ${totalAmount}`,
    });

    return saved;
  });
}

export async function deletePurchase(id: string, actor: SessionPayload) {
  const ds = await getDataSource();

  return ds.transaction(async (manager) => {
    const purchaseRepo = manager.getRepository<Purchase>(TABLES.Purchase);
    const existing = await purchaseRepo.findOne({ where: { id } });
    if (!existing || existing.deletedAt) {
      throw new NotFoundError("Purchase record not found");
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

    // Soft-delete any auto-created asset from this purchase
    await manager
      .getRepository<Asset>(TABLES.Asset)
      .softDelete({ purchaseId: existing.id });

    await purchaseRepo.softDelete(existing.id);

    await recordAuditLog(manager, {
      actor,
      action: "DELETE",
      entityType: "Purchase",
      entityId: existing.id,
      summary: `Reversed purchase "${existing.itemName}" (${existing.referenceNumber}) for ${existing.totalAmount}`,
    });

    return { success: true };
  });
}
