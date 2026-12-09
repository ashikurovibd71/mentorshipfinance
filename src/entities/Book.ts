import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from "typeorm";

@Entity({ name: "books" })
export class Book {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Index("idx_books_label_code", { unique: true })
  @Column({ name: "label_code", type: "varchar", length: 80, unique: true })
  labelCode: string;

  @Column({ type: "varchar", length: 200 })
  title: string;

  @Column({ type: "varchar", length: 150, nullable: true })
  author: string | null;

  @Column({ type: "varchar", length: 120, nullable: true })
  subject: string | null;

  @Column({ name: "total_received", type: "int", default: 0 })
  totalReceived: number;

  @Column({ name: "available_stock", type: "int", default: 0 })
  availableStock: number;

  @Column({ name: "dispatched_count", type: "int", default: 0 })
  dispatchedCount: number;

  @Column({ name: "weight_kg", type: "numeric", precision: 6, scale: 2, default: "0.50" })
  weightKg: string;

  @Column({ name: "unit_price", type: "numeric", precision: 14, scale: 2, default: "0.00" })
  unitPrice: string;

  @Column({ name: "image_url", type: "varchar", length: 500, nullable: true })
  imageUrl: string | null;

  @Column({ type: "text", nullable: true })
  notes: string | null;

  @Column({ name: "is_active", type: "boolean", default: true })
  isActive: boolean;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
