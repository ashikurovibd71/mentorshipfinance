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
import { FinancialAccount } from "./FinancialAccount";
import { TransactionCategory } from "./TransactionCategory";
import { Employee } from "./Employee";
import { User } from "./User";

export type TransactionType =
  | "income"
  | "expense"
  | "transfer"
  | "deposit"
  | "withdrawal";

export type PaymentMethod =
  | "cash"
  | "bank_transfer"
  | "cheque"
  | "mobile_banking"
  | "card"
  | "other";

export interface TransactionLineItem {
  categoryId: string | null;
  categoryCode: string;
  particulars: string;
  amount: string;
}

@Entity({ name: "transactions" })
export class Transaction {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Index("idx_transactions_reference_number", { unique: true })
  @Column({ name: "reference_number", type: "varchar", length: 60, unique: true })
  referenceNumber: string;

  @Index("idx_transactions_type")
  @Column({ type: "varchar", length: 20 })
  type: TransactionType;

  @Column({ type: "varchar", length: 200 })
  title: string;

  @Column({ type: "text", nullable: true })
  description: string | null;

  @Column({ type: "numeric", precision: 14, scale: 2 })
  amount: string;

  @Index("idx_transactions_date")
  @Column({ name: "transaction_date", type: "date" })
  transactionDate: string;

  @Column({ name: "payment_method", type: "varchar", length: 30, default: "cash" })
  paymentMethod: PaymentMethod;

  @Index("idx_transactions_account_id")
  @Column({ name: "account_id", type: "uuid" })
  accountId: string;

  @ManyToOne(() => FinancialAccount, { onDelete: "CASCADE" })
  @JoinColumn({ name: "account_id" })
  account: FinancialAccount;

  @Index("idx_transactions_target_account_id")
  @Column({ name: "target_account_id", type: "uuid", nullable: true })
  targetAccountId: string | null;

  @ManyToOne(() => FinancialAccount, { onDelete: "CASCADE", nullable: true })
  @JoinColumn({ name: "target_account_id" })
  targetAccount: FinancialAccount | null;

  @Index("idx_transactions_category_id")
  @Column({ name: "category_id", type: "uuid", nullable: true })
  categoryId: string | null;

  @ManyToOne(() => TransactionCategory, { onDelete: "SET NULL", nullable: true })
  @JoinColumn({ name: "category_id" })
  category: TransactionCategory | null;

  @Column({ name: "party_name", type: "varchar", length: 160, nullable: true })
  partyName: string | null;

  @Index("idx_transactions_employee_id")
  @Column({ name: "employee_id", type: "uuid", nullable: true })
  employeeId: string | null;

  @ManyToOne(() => Employee, { onDelete: "CASCADE", nullable: true })
  @JoinColumn({ name: "employee_id" })
  employee: Employee | null;

  @Column({ name: "purchase_id", type: "uuid", nullable: true })
  purchaseId: string | null;

  @Column({ type: "text", nullable: true })
  notes: string | null;

  @Column({ name: "line_items", type: "jsonb", nullable: true })
  lineItems: TransactionLineItem[] | null;

  @Column({ name: "created_by_id", type: "uuid", nullable: true })
  createdById: string | null;

  @ManyToOne(() => User, { onDelete: "SET NULL", nullable: true })
  @JoinColumn({ name: "created_by_id" })
  createdBy: User | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;

  @Index("idx_transactions_deleted_at")
  @DeleteDateColumn({ name: "deleted_at", type: "timestamptz", nullable: true })
  deletedAt: Date | null;
}
