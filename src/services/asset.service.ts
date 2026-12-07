import { z } from "zod";
import type { EntityManager } from "typeorm";
import { getDataSource } from "@/lib/database/data-source";
import { TABLES } from "@/lib/database/tables";
import type {
  Asset,
  AssetAudit,
  AssetAuditEventType,
  Employee,
} from "@/entities";
import { fromCents, sumMoney, toCents } from "@/lib/money";
import { generateReferenceNumber } from "@/lib/reference";
import { todayIsoDate } from "@/lib/utils";
import type { SessionPayload } from "@/lib/auth/session";
import { assetAuditSchema, assetSchema } from "@/lib/validations/schemas";
import { recordAuditLog } from "./audit.service";
import { NotFoundError } from "./errors";

async function resolveHolder(
  manager: EntityManager,
  employeeId?: string | null,
  holderName?: string | null
): Promise<{ employeeId: string | null; holderName: string | null }> {
  const cleanEmpId = employeeId?.trim() || null;
  if (cleanEmpId) {
    const employee = await manager
      .getRepository<Employee>(TABLES.Employee)
      .findOne({ where: { id: cleanEmpId } });
    if (!employee) {
      throw new NotFoundError("Selected employee or teacher not found");
    }
    return { employeeId: employee.id, holderName: employee.name };
  }

  const cleanName = holderName?.trim() || null;
  return { employeeId: null, holderName: cleanName };
}

export async function listAssets(filters?: {
  status?: string;
  category?: string;
  assignment?: string;
  employeeId?: string;
  search?: string;
}) {
  const ds = await getDataSource();
  const qb = ds
    .getRepository<Asset>(TABLES.Asset)
    .createQueryBuilder("a")
    .leftJoinAndSelect("a.assignedToEmployee", "assignedToEmployee")
    .where("a.deletedAt IS NULL");

  if (filters?.status && filters.status !== "all") {
    qb.andWhere("a.status = :status", { status: filters.status });
  }
  if (filters?.category && filters.category !== "all") {
    qb.andWhere("a.category = :category", { category: filters.category });
  }
  if (filters?.assignment === "assigned") {
    qb.andWhere(
      "(a.assignedToEmployeeId IS NOT NULL OR (a.assignedToName IS NOT NULL AND a.assignedToName <> ''))"
    );
  } else if (filters?.assignment === "unassigned") {
    qb.andWhere(
      "a.assignedToEmployeeId IS NULL AND (a.assignedToName IS NULL OR a.assignedToName = '')"
    );
  }
  if (filters?.employeeId && filters.employeeId !== "all") {
    qb.andWhere("a.assignedToEmployeeId = :employeeId", {
      employeeId: filters.employeeId,
    });
  }
  if (filters?.search?.trim()) {
    const q = `%${filters.search.trim()}%`;
    qb.andWhere(
      "(a.name ILIKE :q OR a.assetCode ILIKE :q OR a.location ILIKE :q OR a.serialNumber ILIKE :q OR a.assignedToName ILIKE :q)",
      { q }
    );
  }

  qb.orderBy("a.purchaseDate", "DESC").addOrderBy("a.createdAt", "DESC");
  const items = await qb.getMany();
  const totalPurchaseValue = sumMoney(items.map((a) => a.purchaseValue));
  const totalCurrentValue = sumMoney(
    items.filter((a) => a.status !== "disposed").map((a) => a.currentValue)
  );
  const assignedCount = items.filter(
    (a) => Boolean(a.assignedToEmployeeId || a.assignedToName)
  ).length;
  const unassignedCount = items.length - assignedCount;

  return {
    items,
    totalPurchaseValue,
    totalCurrentValue,
    assignedCount,
    unassignedCount,
  };
}

export async function listAssetAudits(filters?: {
  assetId?: string;
  employeeId?: string;
  eventType?: string;
  search?: string;
  startDate?: string;
  endDate?: string;
  limit?: number;
}) {
  const ds = await getDataSource();
  const qb = ds
    .getRepository<AssetAudit>(TABLES.AssetAudit)
    .createQueryBuilder("aa")
    .leftJoinAndSelect("aa.asset", "asset")
    .leftJoinAndSelect("aa.employee", "employee")
    .where("asset.deletedAt IS NULL");

  if (filters?.assetId) {
    qb.andWhere("aa.assetId = :assetId", { assetId: filters.assetId });
  }
  if (filters?.employeeId && filters.employeeId !== "all") {
    qb.andWhere("aa.employeeId = :employeeId", {
      employeeId: filters.employeeId,
    });
  }
  if (filters?.eventType && filters.eventType !== "all") {
    qb.andWhere("aa.eventType = :eventType", { eventType: filters.eventType });
  }
  if (filters?.startDate) {
    qb.andWhere("aa.auditDate >= :startDate", { startDate: filters.startDate });
  }
  if (filters?.endDate) {
    qb.andWhere("aa.auditDate <= :endDate", { endDate: filters.endDate });
  }
  if (filters?.search?.trim()) {
    const q = `%${filters.search.trim()}%`;
    qb.andWhere(
      "(asset.name ILIKE :q OR asset.assetCode ILIKE :q OR asset.serialNumber ILIKE :q OR aa.holderName ILIKE :q OR aa.previousHolderName ILIKE :q OR aa.notes ILIKE :q)",
      { q }
    );
  }

  qb.orderBy("aa.auditDate", "DESC").addOrderBy("aa.createdAt", "DESC");
  if (filters?.limit) {
    qb.take(filters.limit);
  }

  const audits = await qb.getMany();
  return { audits };
}

export async function getAssetById(id: string) {
  const ds = await getDataSource();
  const asset = await ds.getRepository<Asset>(TABLES.Asset).findOne({
    where: { id },
    relations: { purchase: true, assignedToEmployee: true },
  });
  if (!asset || asset.deletedAt) {
    throw new NotFoundError("Asset not found");
  }

  const audits = await ds
    .getRepository<AssetAudit>(TABLES.AssetAudit)
    .find({
      where: { assetId: asset.id },
      relations: { employee: true },
      order: { auditDate: "DESC", createdAt: "DESC" },
    });

  return { ...asset, audits };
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
    const holder = await resolveHolder(
      manager,
      input.assignedToEmployeeId,
      input.assignedToName
    );
    const assignedDate = holder.holderName
      ? input.assignedAt?.trim() || todayIsoDate()
      : null;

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
        assignedToEmployeeId: holder.employeeId,
        assignedToName: holder.holderName,
        assignedAt: assignedDate,
        lastAuditedAt: assignedDate,
      })
    );

    if (holder.holderName) {
      const auditRepo = manager.getRepository<AssetAudit>(TABLES.AssetAudit);
      await auditRepo.save(
        auditRepo.create({
          assetId: created.id,
          eventType: "assigned",
          employeeId: holder.employeeId,
          holderName: holder.holderName,
          previousHolderName: null,
          auditDate: assignedDate!,
          condition: created.condition,
          location: created.location,
          notes: "Initial assignment on asset registration",
          recordedById: actor.userId,
          recordedByName: actor.name,
        })
      );
    }

    await recordAuditLog(manager, {
      actor,
      action: "CREATE",
      entityType: "Asset",
      entityId: created.id,
      summary: `Registered asset "${input.name}" (${assetCode}) valued at ${purchaseValue}${
        holder.holderName ? ` — assigned to ${holder.holderName}` : ""
      }`,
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

    const previousHolderName = existing.assignedToName;
    const previousEmployeeId = existing.assignedToEmployeeId;

    const hasAssignmentFields =
      input.assignedToEmployeeId !== undefined ||
      input.assignedToName !== undefined;

    let nextHolder = {
      employeeId: existing.assignedToEmployeeId,
      holderName: existing.assignedToName,
    };
    if (hasAssignmentFields) {
      nextHolder = await resolveHolder(
        manager,
        input.assignedToEmployeeId,
        input.assignedToName
      );
    }

    const holderChanged =
      hasAssignmentFields &&
      (nextHolder.employeeId !== previousEmployeeId ||
        (nextHolder.holderName || null) !== (previousHolderName || null));

    const effectiveDate = input.assignedAt?.trim() || todayIsoDate();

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

    if (hasAssignmentFields) {
      existing.assignedToEmployeeId = nextHolder.employeeId;
      existing.assignedToName = nextHolder.holderName;
      if (nextHolder.holderName) {
        existing.assignedAt = holderChanged
          ? effectiveDate
          : input.assignedAt?.trim() || existing.assignedAt || effectiveDate;
        if (holderChanged) {
          existing.lastAuditedAt = effectiveDate;
        }
      } else {
        existing.assignedAt = null;
        if (holderChanged) {
          existing.lastAuditedAt = effectiveDate;
        }
      }
    }

    const saved = await repo.save(existing);

    if (holderChanged) {
      const eventType: AssetAuditEventType = !nextHolder.holderName
        ? "returned"
        : previousHolderName
          ? "transferred"
          : "assigned";

      const auditRepo = manager.getRepository<AssetAudit>(TABLES.AssetAudit);
      await auditRepo.save(
        auditRepo.create({
          assetId: saved.id,
          eventType,
          employeeId: nextHolder.employeeId,
          holderName: nextHolder.holderName,
          previousHolderName,
          auditDate: effectiveDate,
          condition: saved.condition,
          location: saved.location,
          notes:
            eventType === "returned"
              ? "Returned to office stock via asset edit"
              : "Custody updated via asset edit",
          recordedById: actor.userId,
          recordedByName: actor.name,
        })
      );
    }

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

export async function recordAssetAudit(
  assetId: string,
  rawInput: z.input<typeof assetAuditSchema>,
  actor: SessionPayload
) {
  const input = assetAuditSchema.parse(rawInput);
  const ds = await getDataSource();

  return ds.transaction(async (manager) => {
    const assetRepo = manager.getRepository<Asset>(TABLES.Asset);
    const asset = await assetRepo.findOne({ where: { id: assetId } });
    if (!asset || asset.deletedAt) {
      throw new NotFoundError("Asset not found");
    }

    const previousHolderName = asset.assignedToName;
    let eventType: AssetAuditEventType;
    let holderEmployeeId: string | null = asset.assignedToEmployeeId;
    let holderName: string | null = asset.assignedToName;

    if (input.action === "assign") {
      const resolved = await resolveHolder(
        manager,
        input.employeeId,
        input.holderName
      );
      holderEmployeeId = resolved.employeeId;
      holderName = resolved.holderName;
      eventType = previousHolderName ? "transferred" : "assigned";

      asset.assignedToEmployeeId = holderEmployeeId;
      asset.assignedToName = holderName;
      asset.assignedAt = input.auditDate;
    } else if (input.action === "return") {
      eventType = "returned";
      holderEmployeeId = null;
      holderName = null;

      asset.assignedToEmployeeId = null;
      asset.assignedToName = null;
      asset.assignedAt = null;
    } else {
      eventType = "verified";
    }

    asset.condition = input.condition;
    asset.lastAuditedAt = input.auditDate;
    if (input.location?.trim()) {
      asset.location = input.location.trim();
    }

    const updatedAsset = await assetRepo.save(asset);

    const auditRepo = manager.getRepository<AssetAudit>(TABLES.AssetAudit);
    const audit = await auditRepo.save(
      auditRepo.create({
        assetId: asset.id,
        eventType,
        employeeId: holderEmployeeId,
        holderName,
        previousHolderName,
        auditDate: input.auditDate,
        condition: input.condition,
        location: input.location?.trim() || updatedAsset.location,
        notes: input.notes?.trim() || null,
        recordedById: actor.userId,
        recordedByName: actor.name,
      })
    );

    const auditSummary =
      eventType === "assigned"
        ? `Assigned asset "${asset.name}" (${asset.assetCode}) to ${holderName}`
        : eventType === "transferred"
          ? `Transferred asset "${asset.name}" (${asset.assetCode}) from ${previousHolderName} to ${holderName}`
          : eventType === "returned"
            ? `Returned asset "${asset.name}" (${asset.assetCode}) from ${previousHolderName || "holder"} to office stock`
            : `Audited asset "${asset.name}" (${asset.assetCode})${holderName ? ` with ${holderName}` : " in office stock"} (${input.condition})`;

    await recordAuditLog(manager, {
      actor,
      action: "UPDATE",
      entityType: "AssetAudit",
      entityId: audit.id,
      summary: auditSummary,
      newData: {
        assetId: asset.id,
        eventType,
        holderName,
        previousHolderName,
        auditDate: input.auditDate,
        condition: input.condition,
      },
    });

    return { asset: updatedAsset, audit };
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
