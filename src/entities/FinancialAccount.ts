import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from "typeorm";

export type AccountType = "bank" | "cash";

@Entity({ name: "financial_accounts" })
export class FinancialAccount {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Index("idx_financial_accounts_name")
  @Column({ type: "varchar", length: 120 })
  name: string;

  @Index("idx_financial_accounts_type")
  @Column({ name: "account_type", type: "varchar", length: 20 })
  accountType: AccountType;

  @Column({ name: "bank_name", type: "varchar", length: 120, nullable: true })
  bankName: string | null;

  @Column({ name: "account_number", type: "varchar", length: 80, nullable: true })
  accountNumber: string | null;

  @Column({ type: "varchar", length: 120, nullable: true })
  branch: string | null;

  @Column({
    name: "opening_balance",
    type: "numeric",
    precision: 14,
    scale: 2,
    default: "0.00",
  })
  openingBalance: string;

  @Column({
    name: "current_balance",
    type: "numeric",
    precision: 14,
    scale: 2,
    default: "0.00",
  })
  currentBalance: string;

  @Column({ type: "varchar", length: 10, default: "BDT" })
  currency: string;

  @Column({ name: "is_default", type: "boolean", default: false })
  isDefault: boolean;

  @Column({ name: "is_active", type: "boolean", default: true })
  isActive: boolean;

  @Column({ type: "text", nullable: true })
  notes: string | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
