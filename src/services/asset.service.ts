import { z } from "zod";
import { getDataSource } from "@/lib/database/data-source";
import { TABLES } from "@/lib/database/tables";
import type { Asset } from "@/entities";
import { fromCents, sumMoney, toCents } from "@/lib/money";
import { generateReferenceNumber } from "@/lib/reference";
import type { SessionPayload } from "@/lib/auth/session";
import { assetSchema } from "@/lib/validations/schemas";
import { recordAuditLog } from "./audit.service";
import { NotFoundError } from "./errors";

export async function listAssets(filters?: {
  status?: string;
  category?: string;
  search?: string;
}) {
  const ds = await getDataSource();
  const qb = ds
    .getRepository<Asset>(TABLES.Asset)
    .createQueryBuilder("a")
    .where("a.deletedAt IS NULL");

  if (filters?.status && filters.status !== "all") {
    qb.andWhere("a.status = :status", { status: filters.status });
  }
  if (filters?.category && filters.category !== "all") {
    qb.andWhere("a.category = :category", { category: filters.category });
  }
  if (filters?.search?.trim()) {
    const q = `%${filters.search.trim()}%`;
    qb.andWhere(
      "(a.name ILIKE :q OR a.assetCode ILIKE :q OR a.location ILIKE :q OR a.serialNumber ILIKE :q)",
      { q }
    );
  }

  qb.orderBy("a.purchaseDate", "DESC").addOrderBy("a.createdAt", "DESC");
  const items = await qb.getMany();
  const totalPurchaseValue = sumMoney(items.map((a) => a.purchaseValue));
  const totalCurrentValue = sumMoney(
    items.filter((a) => a.status !== "disposed").map((a) => a.currentValue)
  );

  return {
    items,
    totalPurchaseValue,
    totalCurrentValue,
  };
}

export async function getAssetById(id: string) {
  const ds = await getDataSource();
  const asset = await ds.getRepository<Asset>(TABLES.Asset).findOne({
    where: { id },
    relations: { purchase: true },
  });
  if (!asset || asset.deletedAt) {
    throw new NotFoundError("Asset not found");
  }
  return asset;
}

export async function createAsset(
  rawInput: z.input<typeof assetSchema>,
  actor: SessionPayload
) {
  const input = assetSchema.parse(rawInput);
  const purchaseValue = fromCents(toCents(input.purchaseValue));
  const currentValue = fromCents(toCents(input.currentValue));
  const assetCode =
    input.assetCode?.trim() || generateReferenceNumber("AST", input.purchaseDate);

  const ds = await getDataSource();

  return ds.transaction(async (manager) => {
    const repo = manager.getRepository<Asset>(TABLES.Asset);
    const created = await repo.save(
      repo.create({
        assetCode,
        name: input.name,
        category: input.category,
        purchaseDate: input.purchaseDate,
        purchaseValue,
        currentValue,
        quantity: input.quantity,
        location: input.location || null,
        condition: input.condition,
        status: input.status,
        serialNumber: input.serialNumber || null,
        description: input.description || null,
      })
    );

    await recordAuditLog(manager, {
      actor,
      action: "CREATE",
      entityType: "Asset",
      entityId: created.id,
      summary: `Registered asset "${input.name}" (${assetCode}) valued at ${purchaseValue}`,
    });

    return created;
  });
}

export async function updateAsset(
  id: string,
  rawInput: z.input<typeof assetSchema>,
  actor: SessionPayload
) {
  const input = assetSchema.parse(rawInput);
  const purchaseValue = fromCents(toCents(input.purchaseValue));
  const currentValue = fromCents(toCents(input.currentValue));

  const ds = await getDataSource();

  return ds.transaction(async (manager) => {
    const repo = manager.getRepository<Asset>(TABLES.Asset);
    const existing = await repo.findOne({ where: { id } });
    if (!existing || existing.deletedAt) {
      throw new NotFoundError("Asset not found");
    }

    existing.name = input.name;
    existing.category = input.category;
    existing.purchaseDate = input.purchaseDate;
    existing.purchaseValue = purchaseValue;
    existing.currentValue = currentValue;
    existing.quantity = input.quantity;
    existing.location = input.location || null;
    existing.condition = input.condition;
    existing.status = input.status;
    existing.serialNumber = input.serialNumber || null;
    existing.description = input.description || null;
    if (input.assetCode?.trim()) {
      existing.assetCode = input.assetCode.trim();
    }

    const saved = await repo.save(existing);

    await recordAuditLog(manager, {
      actor,
      action: "UPDATE",
      entityType: "Asset",
      entityId: saved.id,
      summary: `Updated asset "${saved.name}" (${saved.assetCode})`,
    });

    return saved;
  });
}

export async function deleteAsset(id: string, actor: SessionPayload) {
  const ds = await getDataSource();

  return ds.transaction(async (manager) => {
    const repo = manager.getRepository<Asset>(TABLES.Asset);
    const existing = await repo.findOne({ where: { id } });
    if (!existing || existing.deletedAt) {
      throw new NotFoundError("Asset not found");
    }
    await repo.softDelete(existing.id);

    await recordAuditLog(manager, {
      actor,
      action: "DELETE",
      entityType: "Asset",
      entityId: existing.id,
      summary: `Removed asset "${existing.name}" (${existing.assetCode})`,
    });

    return { success: true };
  });
}
