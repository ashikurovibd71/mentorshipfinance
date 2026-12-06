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
import { Employee } from "./Employee";
import { FinancialAccount } from "./FinancialAccount";
import { Transaction } from "./Transaction";
import type { PaymentMethod } from "./Transaction";
import { User } from "./User";

@Entity({ name: "employee_payments" })
export class EmployeePayment {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Index("idx_employee_payments_voucher", { unique: true })
  @Column({ name: "voucher_number", type: "varchar", length: 60, unique: true })
  voucherNumber: string;

  @Index("idx_employee_payments_employee_id")
  @Column({ name: "employee_id", type: "uuid" })
  employeeId: string;

  @ManyToOne(() => Employee, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "employee_id" })
  employee: Employee;

  @Index("idx_employee_payments_month")
  @Column({ name: "payment_month", type: "varchar", length: 7 })
  paymentMonth: string;

  @Index("idx_employee_payments_date")
  @Column({ name: "payment_date", type: "date" })
  paymentDate: string;

  @Column({ type: "numeric", precision: 14, scale: 2 })
  amount: string;

  @Column({ name: "payment_method", type: "varchar", length: 30, default: "bank_transfer" })
  paymentMethod: PaymentMethod;

  @Column({ type: "varchar", length: 180 })
  purpose: string;

  @Column({ type: "text", nullable: true })
  description: string | null;

  @Column({ name: "account_id", type: "uuid" })
  accountId: string;

  @ManyToOne(() => FinancialAccount, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "account_id" })
  account: FinancialAccount;

  @Column({ name: "transaction_id", type: "uuid", nullable: true })
  transactionId: string | null;

  @ManyToOne(() => Transaction, { onDelete: "SET NULL", nullable: true })
  @JoinColumn({ name: "transaction_id" })
  transaction: Transaction | null;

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
