import type { MigrationInterface, QueryRunner } from "typeorm";

export class AddBooksStudentsAndDeliveries1733580000000
  implements MigrationInterface
{
  name = "AddBooksStudentsAndDeliveries1733580000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "company_settings"
      ADD COLUMN IF NOT EXISTS "active_courier_provider" varchar(40) NOT NULL DEFAULT 'steadfast',
      ADD COLUMN IF NOT EXISTS "auto_dispatch_on_scan" boolean NOT NULL DEFAULT true,
      ADD COLUMN IF NOT EXISTS "courier_configs" jsonb NULL
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "books" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "label_code" varchar(80) NOT NULL,
        "title" varchar(200) NOT NULL,
        "subject" varchar(120) NULL,
        "total_received" int NOT NULL DEFAULT 0,
        "available_stock" int NOT NULL DEFAULT 0,
        "dispatched_count" int NOT NULL DEFAULT 0,
        "weight_kg" numeric(6,2) NOT NULL DEFAULT '0.50',
        "unit_price" numeric(14,2) NOT NULL DEFAULT '0.00',
        "notes" text NULL,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_books" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_books_label_code" UNIQUE ("label_code")
      )
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "idx_books_label_code"
      ON "books" ("label_code")
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "book_scan_logs" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "book_id" uuid NOT NULL,
        "matched_label" varchar(80) NOT NULL,
        "scanned_barcode" varchar(140) NOT NULL,
        "serial_code" varchar(100) NULL,
        "action_type" varchar(30) NOT NULL DEFAULT 'stock_in',
        "delivery_id" uuid NULL,
        "student_id" uuid NULL,
        "scanned_by_id" uuid NULL,
        "scanned_by_name" varchar(150) NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_book_scan_logs" PRIMARY KEY ("id"),
        CONSTRAINT "FK_book_scan_logs_book" FOREIGN KEY ("book_id") REFERENCES "books"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_book_scan_logs_book"
      ON "book_scan_logs" ("book_id")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_book_scan_logs_created_at"
      ON "book_scan_logs" ("created_at" DESC)
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "idx_book_scan_logs_book_serial"
      ON "book_scan_logs" ("book_id", "serial_code")
      WHERE "serial_code" IS NOT NULL
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "students" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "student_code" varchar(60) NULL,
        "name" varchar(150) NOT NULL,
        "phone" varchar(30) NOT NULL,
        "alt_phone" varchar(30) NULL,
        "address" text NOT NULL,
        "district" varchar(100) NULL,
        "thana" varchar(100) NULL,
        "city_id" int NULL,
        "zone_id" int NULL,
        "area_id" int NULL,
        "book_label" varchar(80) NOT NULL,
        "cod_amount" numeric(14,2) NOT NULL DEFAULT '0.00',
        "dispatch_status" varchar(30) NOT NULL DEFAULT 'pending',
        "notes" text NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_students" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_students_book_label"
      ON "students" ("book_label")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_students_dispatch_status"
      ON "students" ("dispatch_status")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_students_label_status_created"
      ON "students" (LOWER("book_label"), "dispatch_status", "created_at" ASC)
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "deliveries" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "invoice_no" varchar(80) NOT NULL,
        "student_id" uuid NOT NULL,
        "book_id" uuid NOT NULL,
        "scan_log_id" uuid NULL,
        "book_label" varchar(80) NOT NULL,
        "scanned_barcode" varchar(140) NULL,
        "courier_provider" varchar(40) NOT NULL,
        "consignment_id" varchar(120) NULL,
        "tracking_code" varchar(120) NULL,
        "courier_status" varchar(40) NOT NULL DEFAULT 'pending_api',
        "recipient_name" varchar(150) NOT NULL,
        "recipient_phone" varchar(30) NOT NULL,
        "recipient_address" text NOT NULL,
        "cod_amount" numeric(14,2) NOT NULL DEFAULT '0.00',
        "api_request_payload" jsonb NULL,
        "api_response_payload" jsonb NULL,
        "error_message" text NULL,
        "dispatched_at" timestamptz NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_deliveries" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_deliveries_invoice_no" UNIQUE ("invoice_no"),
        CONSTRAINT "FK_deliveries_student" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_deliveries_book" FOREIGN KEY ("book_id") REFERENCES "books"("id") ON DELETE RESTRICT
      )
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "idx_deliveries_invoice_no"
      ON "deliveries" ("invoice_no")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_deliveries_student"
      ON "deliveries" ("student_id")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_deliveries_book"
      ON "deliveries" ("book_id")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_deliveries_tracking_code"
      ON "deliveries" ("tracking_code")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_deliveries_status"
      ON "deliveries" ("courier_status")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_deliveries_status"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_deliveries_tracking_code"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_deliveries_book"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_deliveries_student"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_deliveries_invoice_no"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "deliveries"`);

    await queryRunner.query(`DROP INDEX IF EXISTS "idx_students_label_status_created"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_students_dispatch_status"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_students_book_label"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "students"`);

    await queryRunner.query(`DROP INDEX IF EXISTS "idx_book_scan_logs_book_serial"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_book_scan_logs_created_at"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_book_scan_logs_book"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "book_scan_logs"`);

    await queryRunner.query(`DROP INDEX IF EXISTS "idx_books_label_code"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "books"`);

    await queryRunner.query(`
      ALTER TABLE "company_settings"
      DROP COLUMN IF EXISTS "courier_configs",
      DROP COLUMN IF EXISTS "auto_dispatch_on_scan",
      DROP COLUMN IF EXISTS "active_courier_provider"
    `);
  }
}
