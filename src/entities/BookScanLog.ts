import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from "typeorm";
import { Book } from "./Book";

export type BookScanActionType = "stock_in" | "auto_dispatched";

@Entity({ name: "book_scan_logs" })
export class BookScanLog {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Index("idx_book_scan_logs_book")
  @Column({ name: "book_id", type: "uuid" })
  bookId: string;

  @ManyToOne(() => Book, { onDelete: "CASCADE" })
  @JoinColumn({ name: "book_id" })
  book: Book;

  @Column({ name: "matched_label", type: "varchar", length: 80 })
  matchedLabel: string;

  @Column({ name: "scanned_barcode", type: "varchar", length: 140 })
  scannedBarcode: string;

  @Column({ name: "serial_code", type: "varchar", length: 100, nullable: true })
  serialCode: string | null;

  @Column({ name: "action_type", type: "varchar", length: 30, default: "stock_in" })
  actionType: BookScanActionType;

  @Column({ name: "delivery_id", type: "uuid", nullable: true })
  deliveryId: string | null;

  @Column({ name: "student_id", type: "uuid", nullable: true })
  studentId: string | null;

  @Column({ name: "scanned_by_id", type: "uuid", nullable: true })
  scannedById: string | null;

  @Column({ name: "scanned_by_name", type: "varchar", length: 150, nullable: true })
  scannedByName: string | null;

  @Index("idx_book_scan_logs_created_at")
  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;
}
