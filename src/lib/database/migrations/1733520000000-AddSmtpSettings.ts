import type { MigrationInterface, QueryRunner } from "typeorm";

export class AddSmtpSettings1733520000000 implements MigrationInterface {
  name = "AddSmtpSettings1733520000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "company_settings"
      ADD COLUMN IF NOT EXISTS "smtp_enabled" boolean NOT NULL DEFAULT true,
      ADD COLUMN IF NOT EXISTS "smtp_host" varchar(160) NOT NULL DEFAULT 'smtp.gmail.com',
      ADD COLUMN IF NOT EXISTS "smtp_port" integer NOT NULL DEFAULT 465,
      ADD COLUMN IF NOT EXISTS "smtp_user" varchar(180) NULL,
      ADD COLUMN IF NOT EXISTS "smtp_pass" varchar(255) NULL,
      ADD COLUMN IF NOT EXISTS "smtp_from_name" varchar(160) NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "company_settings"
      DROP COLUMN IF EXISTS "smtp_from_name",
      DROP COLUMN IF EXISTS "smtp_pass",
      DROP COLUMN IF EXISTS "smtp_user",
      DROP COLUMN IF EXISTS "smtp_port",
      DROP COLUMN IF EXISTS "smtp_host",
      DROP COLUMN IF EXISTS "smtp_enabled"
    `);
  }
}
