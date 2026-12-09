import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from "typeorm";

export type AttachmentEntityType =
  | "transaction"
  | "purchase"
  | "employee_payment"
  | "asset"
  | "book";

export type AttachmentStorageProvider = "imgbb" | "database";

@Entity({ name: "attachments" })
@Index("idx_attachments_entity", ["entityType", "entityId"])
export class Attachment {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "file_name", type: "varchar", length: 255 })
  fileName: string;

  @Column({ name: "mime_type", type: "varchar", length: 120 })
  mimeType: string;

  @Column({ name: "file_size", type: "int" })
  fileSize: number;

  @Column({
    name: "storage_provider",
    type: "varchar",
    length: 30,
    default: "database",
  })
  storageProvider: AttachmentStorageProvider;

  @Column({ type: "varchar", length: 500, nullable: true })
  url: string | null;

  @Column({ name: "delete_url", type: "varchar", length: 500, nullable: true })
  deleteUrl: string | null;

  @Column({ name: "content_base64", type: "text", nullable: true })
  contentBase64: string | null;

  @Column({ name: "entity_type", type: "varchar", length: 40 })
  entityType: AttachmentEntityType;

  @Column({ name: "entity_id", type: "uuid" })
  entityId: string;

  @Column({ name: "uploaded_by_id", type: "uuid", nullable: true })
  uploadedById: string | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;
}
