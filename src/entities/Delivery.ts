import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from "typeorm";
import type { CourierProviderId } from "@/lib/courier/types";
import { Book } from "./Book";
import { Student } from "./Student";

export type DeliveryStatus =
  | "pending_api"
  | "booked"
  | "in_review"
  | "in_transit"
  | "delivered"
  | "cancelled"
  | "api_failed";

@Entity({ name: "deliveries" })
export class Delivery {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Index("idx_deliveries_invoice_no", { unique: true })
  @Column({ name: "invoice_no", type: "varchar", length: 80, unique: true })
  invoiceNo: string;

  @Index("idx_deliveries_student")
  @Column({ name: "student_id", type: "uuid" })
  studentId: string;

  @ManyToOne(() => Student, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "student_id" })
  student: Student;

  @Index("idx_deliveries_book")
  @Column({ name: "book_id", type: "uuid" })
  bookId: string;

  @ManyToOne(() => Book, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "book_id" })
  book: Book;

  @Column({ name: "scan_log_id", type: "uuid", nullable: true })
  scanLogId: string | null;

  @Column({ name: "book_label", type: "varchar", length: 80 })
  bookLabel: string;

  @Column({ name: "scanned_barcode", type: "varchar", length: 140, nullable: true })
  scannedBarcode: string | null;

  @Column({ name: "courier_provider", type: "varchar", length: 40 })
  courierProvider: CourierProviderId;

  @Column({ name: "consignment_id", type: "varchar", length: 120, nullable: true })
  consignmentId: string | null;

  @Index("idx_deliveries_tracking_code")
  @Column({ name: "tracking_code", type: "varchar", length: 120, nullable: true })
  trackingCode: string | null;

  @Index("idx_deliveries_status")
  @Column({ name: "courier_status", type: "varchar", length: 40, default: "pending_api" })
  courierStatus: DeliveryStatus;

  @Column({ name: "recipient_name", type: "varchar", length: 150 })
  recipientName: string;

  @Column({ name: "recipient_phone", type: "varchar", length: 30 })
  recipientPhone: string;

  @Column({ name: "recipient_address", type: "text" })
  recipientAddress: string;

  @Column({ name: "cod_amount", type: "numeric", precision: 14, scale: 2, default: "0.00" })
  codAmount: string;

  @Column({ name: "api_request_payload", type: "jsonb", nullable: true })
  apiRequestPayload: Record<string, unknown> | null;

  @Column({ name: "api_response_payload", type: "jsonb", nullable: true })
  apiResponsePayload: Record<string, unknown> | null;

  @Column({ name: "error_message", type: "text", nullable: true })
  errorMessage: string | null;

  @Column({ name: "dispatched_at", type: "timestamptz", nullable: true })
  dispatchedAt: Date | null;

  @Index("idx_deliveries_income_posted")
  @Column({ name: "income_posted_at", type: "timestamptz", nullable: true })
  incomePostedAt: Date | null;

  @Column({ name: "income_transaction_id", type: "uuid", nullable: true })
  incomeTransactionId: string | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
