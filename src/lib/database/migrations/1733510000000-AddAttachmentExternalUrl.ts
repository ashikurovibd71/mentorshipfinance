import type { MigrationInterface, QueryRunner } from "typeorm";

export class AddAttachmentExternalUrl1733510000000
  implements MigrationInterface
{
  name = "AddAttachmentExternalUrl1733510000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "attachments"
      ADD COLUMN IF NOT EXISTS "storage_provider" varchar(30) NOT NULL DEFAULT 'database',
      ADD COLUMN IF NOT EXISTS "url" varchar(500) NULL,
      ADD COLUMN IF NOT EXISTS "delete_url" varchar(500) NULL
    `);

    await queryRunner.query(`
      ALTER TABLE "attachments"
      ALTER COLUMN "content_base64" DROP NOT NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "attachments"
      DROP COLUMN IF EXISTS "delete_url",
      DROP COLUMN IF EXISTS "url",
      DROP COLUMN IF EXISTS "storage_provider"
    `);
  }
}
