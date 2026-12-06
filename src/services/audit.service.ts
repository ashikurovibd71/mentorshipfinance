import type { EntityManager } from "typeorm";
import { TABLES } from "@/lib/database/tables";
import type { AuditLog, AuditAction } from "@/entities";
import type { SessionPayload } from "@/lib/auth/session";

export interface AuditLogInput {
  actor?: SessionPayload | null;
  action: AuditAction;
  entityType: string;
  entityId?: string | null;
  summary: string;
  previousData?: Record<string, unknown> | null;
  newData?: Record<string, unknown> | null;
}

export async function recordAuditLog(
  manager: EntityManager,
  input: AuditLogInput
): Promise<void> {
  const repo = manager.getRepository<AuditLog>(TABLES.AuditLog);
  await repo.save(
    repo.create({
      userId: input.actor?.userId || null,
      userEmail: input.actor?.email || null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      summary: input.summary.slice(0, 400),
      previousData: input.previousData ?? null,
      newData: input.newData ?? null,
    })
  );
}
