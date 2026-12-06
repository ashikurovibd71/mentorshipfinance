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
import { Transaction } from "./Transaction";
import type { PaymentMethod } from "./Transaction";
import { User } from "./User";

export type PurchaseType = "regular" | "asset";

@Entity({ name: "purchases" })
export class Purchase {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Index("idx_purchases_reference", { unique: true })
  @Column({ name: "reference_number", type: "varchar", length: 60, unique: true })
  referenceNumber: string;

  @Column({ name: "item_name", type: "varchar", length: 180 })
  itemName: string;

  @Index("idx_purchases_type")
  @Column({ name: "purchase_type", type: "varchar", length: 20, default: "regular" })
  purchaseType: PurchaseType;

  @Column({ type: "numeric", precision: 12, scale: 2, default: "1.00" })
  quantity: string;

  @Column({ name: "unit_price", type: "numeric", precision: 14, scale: 2 })
  unitPrice: string;

  @Column({ name: "total_amount", type: "numeric", precision: 14, scale: 2 })
  totalAmount: string;

  @Index("idx_purchases_date")
  @Column({ name: "purchase_date", type: "date" })
  purchaseDate: string;

  @Column({ name: "vendor_name", type: "varchar", length: 160 })
  vendorName: string;

  @Column({ name: "payment_method", type: "varchar", length: 30, default: "cash" })
  paymentMethod: PaymentMethod;

  @Column({ name: "account_id", type: "uuid" })
  accountId: string;

  @ManyToOne(() => FinancialAccount, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "account_id" })
  account: FinancialAccount;

  @Column({ name: "category_id", type: "uuid", nullable: true })
  categoryId: string | null;

  @ManyToOne(() => TransactionCategory, { onDelete: "SET NULL", nullable: true })
  @JoinColumn({ name: "category_id" })
  category: TransactionCategory | null;

  @Column({ name: "transaction_id", type: "uuid", nullable: true })
  transactionId: string | null;

  @ManyToOne(() => Transaction, { onDelete: "SET NULL", nullable: true })
  @JoinColumn({ name: "transaction_id" })
  transaction: Transaction | null;

  @Column({ type: "text", nullable: true })
  description: string | null;

  @Column({ name: "created_by_id", type: "uuid", nullable: true })
  createdById: string | null;

  @ManyToOne(() => User, { onDelete: "SET NULL", nullable: true })
  @JoinColumn({ name: "created_by_id" })
  createdBy: User | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;

  @DeleteDateColumn({ name: "deleted_at", type: "timestamptz", nullable: true })
  deletedAt: Date | null;
}
