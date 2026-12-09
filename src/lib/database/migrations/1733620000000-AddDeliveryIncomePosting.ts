import type { MigrationInterface, QueryRunner } from "typeorm";

export class AddDeliveryIncomePosting1733620000000 implements MigrationInterface {
  name = "AddDeliveryIncomePosting1733620000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "deliveries"
      ADD COLUMN IF NOT EXISTS "income_posted_at" timestamptz NULL,
      ADD COLUMN IF NOT EXISTS "income_transaction_id" uuid NULL
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_deliveries_income_posted"
      ON "deliveries" ("income_posted_at")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS "idx_deliveries_income_posted"
    `);
    await queryRunner.query(`
      ALTER TABLE "deliveries"
      DROP COLUMN IF EXISTS "income_transaction_id",
      DROP COLUMN IF EXISTS "income_posted_at"
    `);
  }
}
