import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from "typeorm";

export type CategoryType = "income" | "expense" | "purchase";

@Entity({ name: "transaction_categories" })
@Index("idx_category_name_type", ["name", "type"], { unique: true })
export class TransactionCategory {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Index("idx_category_code")
  @Column({ type: "varchar", length: 30, nullable: true })
  code: string | null;

  @Column({ type: "varchar", length: 100 })
  name: string;

  @Index("idx_category_type")
  @Column({ type: "varchar", length: 20 })
  type: CategoryType;

  @Column({ type: "varchar", length: 255, nullable: true })
  description: string | null;

  @Column({ type: "varchar", length: 20, default: "#0f766e" })
  color: string;

  @Column({ name: "is_system", type: "boolean", default: false })
  isSystem: boolean;

  @Column({ name: "is_active", type: "boolean", default: true })
  isActive: boolean;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
