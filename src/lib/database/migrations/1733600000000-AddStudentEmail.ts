import type { MigrationInterface, QueryRunner } from "typeorm";

export class AddStudentEmail1733600000000 implements MigrationInterface {
  name = "AddStudentEmail1733600000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "students"
      ADD COLUMN IF NOT EXISTS "email" varchar(180) NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "students"
      DROP COLUMN IF EXISTS "email"
    `);
  }
}
