import type { MigrationInterface, QueryRunner } from "typeorm";

export class AddBookAuthor1733610000000 implements MigrationInterface {
  name = "AddBookAuthor1733610000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "books"
      ADD COLUMN IF NOT EXISTS "author" varchar(150) NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "books"
      DROP COLUMN IF EXISTS "author"
    `);
  }
}
