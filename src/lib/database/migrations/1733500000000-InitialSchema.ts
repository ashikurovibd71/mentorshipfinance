import type { MigrationInterface, QueryRunner } from "typeorm";

export class InitialSchema1733500000000 implements MigrationInterface {
  name = "InitialSchema1733500000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "pgcrypto"`);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "users" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "name" varchar(120) NOT NULL,
        "email" varchar(180) NOT NULL,
        "password_hash" varchar(255) NOT NULL,
        "role" varchar(30) NOT NULL DEFAULT 'admin',
        "is_active" boolean NOT NULL DEFAULT true,
        "last_login_at" timestamptz NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_users" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_users_email" UNIQUE ("email")
      )
    `);
    await queryRunner.query(`CREATE UNIQUE INDEX IF NOT EXISTS "idx_users_email" ON "users" ("email")`);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "financial_accounts" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "name" varchar(120) NOT NULL,
        "account_type" varchar(20) NOT NULL,
        "bank_name" varchar(120) NULL,
        "account_number" varchar(80) NULL,
        "branch" varchar(120) NULL,
        "opening_balance" numeric(14,2) NOT NULL DEFAULT 0.00,
        "current_balance" numeric(14,2) NOT NULL DEFAULT 0.00,
        "currency" varchar(10) NOT NULL DEFAULT 'BDT',
        "is_default" boolean NOT NULL DEFAULT false,
        "is_active" boolean NOT NULL DEFAULT true,
        "notes" text NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_financial_accounts" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_financial_accounts_name" ON "financial_accounts" ("name")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_financial_accounts_type" ON "financial_accounts" ("account_type")`);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "transaction_categories" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "name" varchar(100) NOT NULL,
        "type" varchar(20) NOT NULL,
        "description" varchar(255) NULL,
        "color" varchar(20) NOT NULL DEFAULT '#0f766e',
        "is_system" boolean NOT NULL DEFAULT false,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_transaction_categories" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`CREATE UNIQUE INDEX IF NOT EXISTS "idx_category_name_type" ON "transaction_categories" ("name", "type")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_category_type" ON "transaction_categories" ("type")`);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "employees" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "employee_code" varchar(40) NOT NULL,
        "name" varchar(150) NOT NULL,
        "role_type" varchar(20) NOT NULL DEFAULT 'teacher',
        "designation" varchar(120) NOT NULL,
        "department" varchar(120) NULL,
        "email" varchar(180) NULL,
        "phone" varchar(40) NULL,
        "address" text NULL,
        "monthly_salary" numeric(14,2) NOT NULL DEFAULT 0.00,
        "joining_date" date NULL,
        "status" varchar(20) NOT NULL DEFAULT 'active',
        "notes" text NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_employees" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_employees_code" UNIQUE ("employee_code")
      )
    `);
    await queryRunner.query(`CREATE UNIQUE INDEX IF NOT EXISTS "idx_employees_code" ON "employees" ("employee_code")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_employees_name" ON "employees" ("name")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_employees_role_type" ON "employees" ("role_type")`);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "transactions" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "reference_number" varchar(60) NOT NULL,
        "type" varchar(20) NOT NULL,
        "title" varchar(200) NOT NULL,
        "description" text NULL,
        "amount" numeric(14,2) NOT NULL,
        "transaction_date" date NOT NULL,
        "payment_method" varchar(30) NOT NULL DEFAULT 'cash',
        "account_id" uuid NOT NULL,
        "target_account_id" uuid NULL,
        "category_id" uuid NULL,
        "party_name" varchar(160) NULL,
        "employee_id" uuid NULL,
        "purchase_id" uuid NULL,
        "notes" text NULL,
        "created_by_id" uuid NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz NULL,
        CONSTRAINT "PK_transactions" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_transactions_ref" UNIQUE ("reference_number"),
        CONSTRAINT "FK_transactions_account" FOREIGN KEY ("account_id") REFERENCES "financial_accounts"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_transactions_target_account" FOREIGN KEY ("target_account_id") REFERENCES "financial_accounts"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_transactions_category" FOREIGN KEY ("category_id") REFERENCES "transaction_categories"("id") ON DELETE SET NULL,
        CONSTRAINT "FK_transactions_employee" FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE SET NULL,
        CONSTRAINT "FK_transactions_created_by" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(`CREATE UNIQUE INDEX IF NOT EXISTS "idx_transactions_reference_number" ON "transactions" ("reference_number")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_transactions_type" ON "transactions" ("type")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_transactions_date" ON "transactions" ("transaction_date")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_transactions_account_id" ON "transactions" ("account_id")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_transactions_target_account_id" ON "transactions" ("target_account_id")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_transactions_category_id" ON "transactions" ("category_id")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_transactions_employee_id" ON "transactions" ("employee_id")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_transactions_deleted_at" ON "transactions" ("deleted_at")`);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "employee_payments" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "voucher_number" varchar(60) NOT NULL,
        "employee_id" uuid NOT NULL,
        "payment_month" varchar(7) NOT NULL,
        "payment_date" date NOT NULL,
        "amount" numeric(14,2) NOT NULL,
        "payment_method" varchar(30) NOT NULL DEFAULT 'bank_transfer',
        "purpose" varchar(180) NOT NULL,
        "description" text NULL,
        "account_id" uuid NOT NULL,
        "transaction_id" uuid NULL,
        "created_by_id" uuid NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz NULL,
        CONSTRAINT "PK_employee_payments" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_employee_payments_voucher" UNIQUE ("voucher_number"),
        CONSTRAINT "FK_ep_employee" FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_ep_account" FOREIGN KEY ("account_id") REFERENCES "financial_accounts"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_ep_transaction" FOREIGN KEY ("transaction_id") REFERENCES "transactions"("id") ON DELETE SET NULL,
        CONSTRAINT "FK_ep_created_by" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(`CREATE UNIQUE INDEX IF NOT EXISTS "idx_employee_payments_voucher" ON "employee_payments" ("voucher_number")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_employee_payments_employee_id" ON "employee_payments" ("employee_id")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_employee_payments_month" ON "employee_payments" ("payment_month")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_employee_payments_date" ON "employee_payments" ("payment_date")`);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "purchases" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "reference_number" varchar(60) NOT NULL,
        "item_name" varchar(180) NOT NULL,
        "purchase_type" varchar(20) NOT NULL DEFAULT 'regular',
        "quantity" numeric(12,2) NOT NULL DEFAULT 1.00,
        "unit_price" numeric(14,2) NOT NULL,
        "total_amount" numeric(14,2) NOT NULL,
        "purchase_date" date NOT NULL,
        "vendor_name" varchar(160) NOT NULL,
        "payment_method" varchar(30) NOT NULL DEFAULT 'cash',
        "account_id" uuid NOT NULL,
        "category_id" uuid NULL,
        "transaction_id" uuid NULL,
        "description" text NULL,
        "created_by_id" uuid NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz NULL,
        CONSTRAINT "PK_purchases" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_purchases_ref" UNIQUE ("reference_number"),
        CONSTRAINT "FK_purchases_account" FOREIGN KEY ("account_id") REFERENCES "financial_accounts"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_purchases_category" FOREIGN KEY ("category_id") REFERENCES "transaction_categories"("id") ON DELETE SET NULL,
        CONSTRAINT "FK_purchases_transaction" FOREIGN KEY ("transaction_id") REFERENCES "transactions"("id") ON DELETE SET NULL,
        CONSTRAINT "FK_purchases_created_by" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(`CREATE UNIQUE INDEX IF NOT EXISTS "idx_purchases_reference" ON "purchases" ("reference_number")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_purchases_type" ON "purchases" ("purchase_type")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_purchases_date" ON "purchases" ("purchase_date")`);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "assets" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "asset_code" varchar(60) NOT NULL,
        "name" varchar(180) NOT NULL,
        "category" varchar(100) NOT NULL,
        "purchase_date" date NOT NULL,
        "purchase_value" numeric(14,2) NOT NULL,
        "current_value" numeric(14,2) NOT NULL,
        "quantity" int NOT NULL DEFAULT 1,
        "location" varchar(150) NULL,
        "condition" varchar(20) NOT NULL DEFAULT 'new',
        "status" varchar(20) NOT NULL DEFAULT 'active',
        "serial_number" varchar(120) NULL,
        "description" text NULL,
        "purchase_id" uuid NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz NULL,
        CONSTRAINT "PK_assets" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_assets_code" UNIQUE ("asset_code"),
        CONSTRAINT "FK_assets_purchase" FOREIGN KEY ("purchase_id") REFERENCES "purchases"("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(`CREATE UNIQUE INDEX IF NOT EXISTS "idx_assets_code" ON "assets" ("asset_code")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_assets_category" ON "assets" ("category")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_assets_status" ON "assets" ("status")`);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "attachments" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "file_name" varchar(255) NOT NULL,
        "mime_type" varchar(120) NOT NULL,
        "file_size" int NOT NULL,
        "content_base64" text NOT NULL,
        "entity_type" varchar(40) NOT NULL,
        "entity_id" uuid NOT NULL,
        "uploaded_by_id" uuid NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_attachments" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_attachments_entity" ON "attachments" ("entity_type", "entity_id")`);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "audit_logs" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NULL,
        "user_email" varchar(180) NULL,
        "action" varchar(30) NOT NULL,
        "entity_type" varchar(60) NOT NULL,
        "entity_id" varchar(80) NULL,
        "summary" varchar(400) NOT NULL,
        "previous_data" jsonb NULL,
        "new_data" jsonb NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_audit_logs" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_audit_entity" ON "audit_logs" ("entity_type", "entity_id")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_audit_action" ON "audit_logs" ("action")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_audit_created_at" ON "audit_logs" ("created_at")`);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "company_settings" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "company_name" varchar(160) NOT NULL DEFAULT 'Mentorship Finance',
        "tagline" varchar(240) NOT NULL DEFAULT 'EdTech Financial Management',
        "currency_symbol" varchar(10) NOT NULL DEFAULT '৳',
        "currency_code" varchar(10) NOT NULL DEFAULT 'BDT',
        "address" text NULL,
        "phone" varchar(40) NULL,
        "email" varchar(180) NULL,
        "prevent_negative_balance" boolean NOT NULL DEFAULT true,
        "fiscal_year_start_month" int NOT NULL DEFAULT 1,
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_company_settings" PRIMARY KEY ("id")
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "company_settings"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "audit_logs"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "attachments"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "assets"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "purchases"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "employee_payments"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "transactions"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "employees"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "transaction_categories"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "financial_accounts"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "users"`);
  }
}
