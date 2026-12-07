import type { MigrationInterface, QueryRunner } from "typeorm";

export class AddAssetAssignmentsAndAudits1733570000000
  implements MigrationInterface
{
  name = "AddAssetAssignmentsAndAudits1733570000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "assets"
      ADD COLUMN IF NOT EXISTS "assigned_to_employee_id" uuid NULL,
      ADD COLUMN IF NOT EXISTS "assigned_to_name" varchar(150) NULL,
      ADD COLUMN IF NOT EXISTS "assigned_at" date NULL,
      ADD COLUMN IF NOT EXISTS "last_audited_at" date NULL
    `);

    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1
          FROM pg_constraint
          WHERE conname = 'FK_assets_assigned_employee'
        ) THEN
          ALTER TABLE "assets"
          ADD CONSTRAINT "FK_assets_assigned_employee"
          FOREIGN KEY ("assigned_to_employee_id")
          REFERENCES "employees"("id")
          ON DELETE SET NULL;
        END IF;
      END
      $$;
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_assets_assigned_employee"
      ON "assets" ("assigned_to_employee_id")
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "asset_audits" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "asset_id" uuid NOT NULL,
        "event_type" varchar(30) NOT NULL,
        "employee_id" uuid NULL,
        "holder_name" varchar(150) NULL,
        "previous_holder_name" varchar(150) NULL,
        "audit_date" date NOT NULL,
        "condition" varchar(20) NOT NULL DEFAULT 'good',
        "location" varchar(150) NULL,
        "notes" text NULL,
        "recorded_by_id" uuid NULL,
        "recorded_by_name" varchar(150) NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_asset_audits" PRIMARY KEY ("id"),
        CONSTRAINT "FK_asset_audits_asset" FOREIGN KEY ("asset_id") REFERENCES "assets"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_asset_audits_employee" FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE SET NULL
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_asset_audits_asset_date"
      ON "asset_audits" ("asset_id", "audit_date" DESC)
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_asset_audits_event_type"
      ON "asset_audits" ("event_type")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_asset_audits_employee"
      ON "asset_audits" ("employee_id")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_asset_audits_date"
      ON "asset_audits" ("audit_date" DESC)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_asset_audits_date"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_asset_audits_employee"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_asset_audits_event_type"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_asset_audits_asset_date"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "asset_audits"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_assets_assigned_employee"`);
    await queryRunner.query(`
      ALTER TABLE "assets"
      DROP CONSTRAINT IF EXISTS "FK_assets_assigned_employee"
    `);
    await queryRunner.query(`
      ALTER TABLE "assets"
      DROP COLUMN IF EXISTS "last_audited_at",
      DROP COLUMN IF EXISTS "assigned_at",
      DROP COLUMN IF EXISTS "assigned_to_name",
      DROP COLUMN IF EXISTS "assigned_to_employee_id"
    `);
  }
}
