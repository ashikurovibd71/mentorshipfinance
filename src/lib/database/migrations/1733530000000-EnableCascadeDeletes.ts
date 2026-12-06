import type { MigrationInterface, QueryRunner } from "typeorm";

export class EnableCascadeDeletes1733530000000 implements MigrationInterface {
  name = "EnableCascadeDeletes1733530000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Transactions -> Financial Accounts & Employees: CASCADE
    await queryRunner.query(`
      ALTER TABLE "transactions"
      DROP CONSTRAINT IF EXISTS "FK_transactions_account",
      DROP CONSTRAINT IF EXISTS "FK_transactions_target_account",
      DROP CONSTRAINT IF EXISTS "FK_transactions_employee"
    `);
    await queryRunner.query(`
      ALTER TABLE "transactions"
      ADD CONSTRAINT "FK_transactions_account" FOREIGN KEY ("account_id") REFERENCES "financial_accounts"("id") ON DELETE CASCADE,
      ADD CONSTRAINT "FK_transactions_target_account" FOREIGN KEY ("target_account_id") REFERENCES "financial_accounts"("id") ON DELETE CASCADE,
      ADD CONSTRAINT "FK_transactions_employee" FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE CASCADE
    `);

    // Employee Payments -> Employees, Financial Accounts & Transactions: CASCADE
    await queryRunner.query(`
      ALTER TABLE "employee_payments"
      DROP CONSTRAINT IF EXISTS "FK_ep_employee",
      DROP CONSTRAINT IF EXISTS "FK_ep_account",
      DROP CONSTRAINT IF EXISTS "FK_ep_transaction"
    `);
    await queryRunner.query(`
      ALTER TABLE "employee_payments"
      ADD CONSTRAINT "FK_ep_employee" FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE CASCADE,
      ADD CONSTRAINT "FK_ep_account" FOREIGN KEY ("account_id") REFERENCES "financial_accounts"("id") ON DELETE CASCADE,
      ADD CONSTRAINT "FK_ep_transaction" FOREIGN KEY ("transaction_id") REFERENCES "transactions"("id") ON DELETE CASCADE
    `);

    // Purchases -> Financial Accounts & Transactions: CASCADE
    await queryRunner.query(`
      ALTER TABLE "purchases"
      DROP CONSTRAINT IF EXISTS "FK_purchases_account",
      DROP CONSTRAINT IF EXISTS "FK_purchases_transaction"
    `);
    await queryRunner.query(`
      ALTER TABLE "purchases"
      ADD CONSTRAINT "FK_purchases_account" FOREIGN KEY ("account_id") REFERENCES "financial_accounts"("id") ON DELETE CASCADE,
      ADD CONSTRAINT "FK_purchases_transaction" FOREIGN KEY ("transaction_id") REFERENCES "transactions"("id") ON DELETE CASCADE
    `);

    // Assets -> Purchases: CASCADE
    await queryRunner.query(`
      ALTER TABLE "assets"
      DROP CONSTRAINT IF EXISTS "FK_assets_purchase"
    `);
    await queryRunner.query(`
      ALTER TABLE "assets"
      ADD CONSTRAINT "FK_assets_purchase" FOREIGN KEY ("purchase_id") REFERENCES "purchases"("id") ON DELETE CASCADE
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "assets"
      DROP CONSTRAINT IF EXISTS "FK_assets_purchase",
      ADD CONSTRAINT "FK_assets_purchase" FOREIGN KEY ("purchase_id") REFERENCES "purchases"("id") ON DELETE SET NULL
    `);

    await queryRunner.query(`
      ALTER TABLE "purchases"
      DROP CONSTRAINT IF EXISTS "FK_purchases_account",
      DROP CONSTRAINT IF EXISTS "FK_purchases_transaction",
      ADD CONSTRAINT "FK_purchases_account" FOREIGN KEY ("account_id") REFERENCES "financial_accounts"("id") ON DELETE RESTRICT,
      ADD CONSTRAINT "FK_purchases_transaction" FOREIGN KEY ("transaction_id") REFERENCES "transactions"("id") ON DELETE SET NULL
    `);

    await queryRunner.query(`
      ALTER TABLE "employee_payments"
      DROP CONSTRAINT IF EXISTS "FK_ep_employee",
      DROP CONSTRAINT IF EXISTS "FK_ep_account",
      DROP CONSTRAINT IF EXISTS "FK_ep_transaction",
      ADD CONSTRAINT "FK_ep_employee" FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE RESTRICT,
      ADD CONSTRAINT "FK_ep_account" FOREIGN KEY ("account_id") REFERENCES "financial_accounts"("id") ON DELETE RESTRICT,
      ADD CONSTRAINT "FK_ep_transaction" FOREIGN KEY ("transaction_id") REFERENCES "transactions"("id") ON DELETE SET NULL
    `);

    await queryRunner.query(`
      ALTER TABLE "transactions"
      DROP CONSTRAINT IF EXISTS "FK_transactions_account",
      DROP CONSTRAINT IF EXISTS "FK_transactions_target_account",
      DROP CONSTRAINT IF EXISTS "FK_transactions_employee",
      ADD CONSTRAINT "FK_transactions_account" FOREIGN KEY ("account_id") REFERENCES "financial_accounts"("id") ON DELETE RESTRICT,
      ADD CONSTRAINT "FK_transactions_target_account" FOREIGN KEY ("target_account_id") REFERENCES "financial_accounts"("id") ON DELETE RESTRICT,
      ADD CONSTRAINT "FK_transactions_employee" FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE SET NULL
    `);
  }
}
