import type { MigrationInterface, QueryRunner } from "typeorm";

export class AddBookImageUrl1733590000000 implements MigrationInterface {
  name = "AddBookImageUrl1733590000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "books"
      ADD COLUMN IF NOT EXISTS "image_url" varchar(500) NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "books"
      DROP COLUMN IF EXISTS "image_url"
    `);
  }
}
