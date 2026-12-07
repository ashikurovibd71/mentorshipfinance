import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from "typeorm";
import { Purchase } from "./Purchase";
import { Employee } from "./Employee";

export type AssetCondition = "new" | "good" | "fair" | "damaged";
export type AssetStatus = "active" | "maintenance" | "disposed";

@Entity({ name: "assets" })
export class Asset {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Index("idx_assets_code", { unique: true })
  @Column({ name: "asset_code", type: "varchar", length: 60, unique: true })
  assetCode: string;

  @Column({ type: "varchar", length: 180 })
  name: string;

  @Index("idx_assets_category")
  @Column({ type: "varchar", length: 100 })
  category: string;

  @Column({ name: "purchase_date", type: "date" })
  purchaseDate: string;

  @Column({ name: "purchase_value", type: "numeric", precision: 14, scale: 2 })
  purchaseValue: string;

  @Column({ name: "current_value", type: "numeric", precision: 14, scale: 2 })
  currentValue: string;

  @Column({ type: "int", default: 1 })
  quantity: number;

  @Column({ type: "varchar", length: 150, nullable: true })
  location: string | null;

  @Column({ type: "varchar", length: 20, default: "new" })
  condition: AssetCondition;

  @Index("idx_assets_status")
  @Column({ type: "varchar", length: 20, default: "active" })
  status: AssetStatus;

  @Column({ name: "serial_number", type: "varchar", length: 120, nullable: true })
  serialNumber: string | null;

  @Column({ type: "text", nullable: true })
  description: string | null;

  @Column({ name: "purchase_id", type: "uuid", nullable: true })
  purchaseId: string | null;

  @ManyToOne(() => Purchase, { onDelete: "CASCADE", nullable: true })
  @JoinColumn({ name: "purchase_id" })
  purchase: Purchase | null;

  @Index("idx_assets_assigned_employee")
  @Column({ name: "assigned_to_employee_id", type: "uuid", nullable: true })
  assignedToEmployeeId: string | null;

  @ManyToOne(() => Employee, { onDelete: "SET NULL", nullable: true })
  @JoinColumn({ name: "assigned_to_employee_id" })
  assignedToEmployee: Employee | null;

  @Column({ name: "assigned_to_name", type: "varchar", length: 150, nullable: true })
  assignedToName: string | null;

  @Column({ name: "assigned_at", type: "date", nullable: true })
  assignedAt: string | null;

  @Column({ name: "last_audited_at", type: "date", nullable: true })
  lastAuditedAt: string | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;

  @DeleteDateColumn({ name: "deleted_at", type: "timestamptz", nullable: true })
  deletedAt: Date | null;
}
