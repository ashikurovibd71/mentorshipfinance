import type { MigrationInterface, QueryRunner } from "typeorm";

export class AddBackupSettings1733560000000 implements MigrationInterface {
  name = "AddBackupSettings1733560000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "company_settings"
      ADD COLUMN IF NOT EXISTS "backup_enabled" boolean NOT NULL DEFAULT true,
      ADD COLUMN IF NOT EXISTS "backup_email" varchar(180) NULL,
      ADD COLUMN IF NOT EXISTS "last_backup_at" timestamptz NULL
    `);

    await queryRunner.query(`
      UPDATE "company_settings"
      SET "backup_email" = COALESCE("backup_email", "smtp_user", "email")
      WHERE "backup_email" IS NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "company_settings"
      DROP COLUMN IF EXISTS "last_backup_at",
      DROP COLUMN IF EXISTS "backup_email",
      DROP COLUMN IF EXISTS "backup_enabled"
    `);
  }
}
