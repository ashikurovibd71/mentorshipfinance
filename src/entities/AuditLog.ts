import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from "typeorm";

export type AuditAction =
  | "CREATE"
  | "UPDATE"
  | "DELETE"
  | "RESTORE"
  | "TRANSFER"
  | "LOGIN"
  | "SETTINGS"
  | "BACKUP";

@Entity({ name: "audit_logs" })
@Index("idx_audit_entity", ["entityType", "entityId"])
export class AuditLog {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "user_id", type: "uuid", nullable: true })
  userId: string | null;

  @Column({ name: "user_email", type: "varchar", length: 180, nullable: true })
  userEmail: string | null;

  @Index("idx_audit_action")
  @Column({ type: "varchar", length: 30 })
  action: AuditAction;

  @Column({ name: "entity_type", type: "varchar", length: 60 })
  entityType: string;

  @Column({ name: "entity_id", type: "varchar", length: 80, nullable: true })
  entityId: string | null;

  @Column({ type: "varchar", length: 400 })
  summary: string;

  @Column({ name: "previous_data", type: "jsonb", nullable: true })
  previousData: Record<string, unknown> | null;

  @Column({ name: "new_data", type: "jsonb", nullable: true })
  newData: Record<string, unknown> | null;

  @Index("idx_audit_created_at")
  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;
}
