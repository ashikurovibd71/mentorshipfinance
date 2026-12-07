import type { MigrationInterface, QueryRunner } from "typeorm";

export class AddPerformanceIndexes1733550000000 implements MigrationInterface {
  name = "AddPerformanceIndexes1733550000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_tx_active_date_sort"
      ON "transactions" ("transaction_date" DESC, "created_at" DESC)
      WHERE "deleted_at" IS NULL
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_tx_type_active_date"
      ON "transactions" ("type", "transaction_date")
      WHERE "deleted_at" IS NULL
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_ep_active_date_sort"
      ON "employee_payments" ("payment_date" DESC, "created_at" DESC)
      WHERE "deleted_at" IS NULL
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_purchases_active_date_sort"
      ON "purchases" ("purchase_date" DESC, "created_at" DESC)
      WHERE "deleted_at" IS NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_purchases_active_date_sort"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_ep_active_date_sort"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_tx_type_active_date"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_tx_active_date_sort"`);
  }
}
