import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from "typeorm";

export type StudentDispatchStatus =
  | "pending"
  | "booked"
  | "delivered"
  | "failed"
  | "cancelled";

@Entity({ name: "students" })
export class Student {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "student_code", type: "varchar", length: 60, nullable: true })
  studentCode: string | null;

  @Column({ type: "varchar", length: 150 })
  name: string;

  @Column({ type: "varchar", length: 30 })
  phone: string;

  @Column({ name: "alt_phone", type: "varchar", length: 30, nullable: true })
  altPhone: string | null;

  @Column({ type: "varchar", length: 180, nullable: true })
  email: string | null;

  @Column({ type: "text" })
  address: string;

  @Column({ type: "varchar", length: 100, nullable: true })
  district: string | null;

  @Column({ type: "varchar", length: 100, nullable: true })
  thana: string | null;

  @Column({ name: "city_id", type: "int", nullable: true })
  cityId: number | null;

  @Column({ name: "zone_id", type: "int", nullable: true })
  zoneId: number | null;

  @Column({ name: "area_id", type: "int", nullable: true })
  areaId: number | null;

  @Index("idx_students_book_label")
  @Column({ name: "book_label", type: "varchar", length: 80 })
  bookLabel: string;

  @Column({ name: "cod_amount", type: "numeric", precision: 14, scale: 2, default: "0.00" })
  codAmount: string;

  @Index("idx_students_dispatch_status")
  @Column({ name: "dispatch_status", type: "varchar", length: 30, default: "pending" })
  dispatchStatus: StudentDispatchStatus;

  @Column({ type: "text", nullable: true })
  notes: string | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
