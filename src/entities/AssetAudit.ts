import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from "typeorm";
import { Asset, type AssetCondition } from "./Asset";
import { Employee } from "./Employee";

export type AssetAuditEventType =
  | "assigned"
  | "transferred"
  | "returned"
  | "verified";

@Entity({ name: "asset_audits" })
@Index("idx_asset_audits_asset_date", ["assetId", "auditDate"])
export class AssetAudit {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "asset_id", type: "uuid" })
  assetId: string;

  @ManyToOne(() => Asset, { onDelete: "CASCADE" })
  @JoinColumn({ name: "asset_id" })
  asset: Asset;

  @Index("idx_asset_audits_event_type")
  @Column({ name: "event_type", type: "varchar", length: 30 })
  eventType: AssetAuditEventType;

  @Index("idx_asset_audits_employee")
  @Column({ name: "employee_id", type: "uuid", nullable: true })
  employeeId: string | null;

  @ManyToOne(() => Employee, { onDelete: "SET NULL", nullable: true })
  @JoinColumn({ name: "employee_id" })
  employee: Employee | null;

  @Column({ name: "holder_name", type: "varchar", length: 150, nullable: true })
  holderName: string | null;

  @Column({
    name: "previous_holder_name",
    type: "varchar",
    length: 150,
    nullable: true,
  })
  previousHolderName: string | null;

  @Index("idx_asset_audits_date")
  @Column({ name: "audit_date", type: "date" })
  auditDate: string;

  @Column({ type: "varchar", length: 20, default: "good" })
  condition: AssetCondition;

  @Column({ type: "varchar", length: 150, nullable: true })
  location: string | null;

  @Column({ type: "text", nullable: true })
  notes: string | null;

  @Column({ name: "recorded_by_id", type: "uuid", nullable: true })
  recordedById: string | null;

  @Column({
    name: "recorded_by_name",
    type: "varchar",
    length: 150,
    nullable: true,
  })
  recordedByName: string | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;
}
