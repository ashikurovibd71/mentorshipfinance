import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  UpdateDateColumn,
} from "typeorm";
import type { CourierConfigsMap, CourierProviderId } from "@/lib/courier/types";

@Entity({ name: "company_settings" })
export class CompanySetting {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "company_name", type: "varchar", length: 160, default: "Mentorship Finance" })
  companyName: string;

  @Column({ type: "varchar", length: 240, default: "EdTech Financial Management" })
  tagline: string;

  @Column({ name: "currency_symbol", type: "varchar", length: 10, default: "৳" })
  currencySymbol: string;

  @Column({ name: "currency_code", type: "varchar", length: 10, default: "BDT" })
  currencyCode: string;

  @Column({ type: "text", nullable: true })
  address: string | null;

  @Column({ type: "varchar", length: 40, nullable: true })
  phone: string | null;

  @Column({ type: "varchar", length: 180, nullable: true })
  email: string | null;

  @Column({ name: "prevent_negative_balance", type: "boolean", default: true })
  preventNegativeBalance: boolean;

  @Column({ name: "fiscal_year_start_month", type: "int", default: 1 })
  fiscalYearStartMonth: number;

  @Column({ name: "smtp_enabled", type: "boolean", default: true })
  smtpEnabled: boolean;

  @Column({ name: "smtp_host", type: "varchar", length: 160, default: "smtp.gmail.com" })
  smtpHost: string;

  @Column({ name: "smtp_port", type: "int", default: 465 })
  smtpPort: number;

  @Column({ name: "smtp_user", type: "varchar", length: 180, nullable: true })
  smtpUser: string | null;

  @Column({ name: "smtp_pass", type: "varchar", length: 255, nullable: true })
  smtpPass: string | null;

  @Column({ name: "smtp_from_name", type: "varchar", length: 160, nullable: true })
  smtpFromName: string | null;

  @Column({ name: "backup_enabled", type: "boolean", default: true })
  backupEnabled: boolean;

  @Column({ name: "backup_email", type: "varchar", length: 180, nullable: true })
  backupEmail: string | null;

  @Column({ name: "last_backup_at", type: "timestamptz", nullable: true })
  lastBackupAt: Date | null;

  @Column({ name: "active_courier_provider", type: "varchar", length: 40, default: "steadfast" })
  activeCourierProvider: CourierProviderId;

  @Column({ name: "auto_dispatch_on_scan", type: "boolean", default: true })
  autoDispatchOnScan: boolean;

  @Column({ name: "courier_configs", type: "jsonb", nullable: true })
  courierConfigs: CourierConfigsMap | null;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
