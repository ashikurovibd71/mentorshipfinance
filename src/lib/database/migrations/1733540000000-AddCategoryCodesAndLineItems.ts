import type { MigrationInterface, QueryRunner } from "typeorm";

export class AddCategoryCodesAndLineItems1733540000000
  implements MigrationInterface
{
  name = "AddCategoryCodesAndLineItems1733540000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "transaction_categories"
      ADD COLUMN IF NOT EXISTS "code" varchar(30) NULL
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_category_code" ON "transaction_categories" ("code")
    `);

    await queryRunner.query(`
      ALTER TABLE "transactions"
      ADD COLUMN IF NOT EXISTS "line_items" jsonb NULL
    `);

    // Seed / update Debit (expense) category codes matching 3001+ voucher layout
    const expenseCategories: Array<[string, string, string, string, boolean]> = [
      ["3001", "Teacher Payment", "#d97706", "Instructor and mentor honorariums", true],
      ["3002", "Personal Hygiene", "#0284c7", "Toiletries, hygiene, and office sanitation", false],
      ["3003", "Travel Cost", "#0891b2", "Conveyance, travel, and field transport", false],
      ["3004", "Staff Food", "#65a30d", "Staff meals, snacks, and refreshments", false],
      ["3005", "Software Payment", "#7c3aed", "SaaS subscriptions, tools, and software licenses", false],
      ["3006", "Office Rent", "#dc2626", "Monthly office lease and facility rent", true],
      ["3007", "Employee Salary", "#ea580c", "Staff and full-time employee payroll", true],
      ["3008", "Marketing", "#db2777", "Digital ads, campaigns, and promotions", false],
      ["3009", "Food & Refreshments", "#65a30d", "Tea, snacks, sugar, jaggery, and meals", false],
      ["3010", "Internet & Server", "#0284c7", "Cloud hosting, broadband, and servers", false],
      ["3011", "Office Supplies", "#4f46e5", "Stationery, printing, and consumables", false],
      ["3012", "Transportation", "#0891b2", "Travel, courier, and conveyance", false],
      ["3013", "Equipment", "#9333ea", "Hardware, electronics, and office gear", false],
      ["3014", "Miscellaneous", "#64748b", "Other general business expenses", false],
    ];

    for (const [code, name, color, description, isSystem] of expenseCategories) {
      await queryRunner.query(
        `
        INSERT INTO "transaction_categories" ("name", "type", "code", "color", "description", "is_system", "is_active")
        VALUES ($1, 'expense', $2, $3, $4, $5, true)
        ON CONFLICT ("name", "type")
        DO UPDATE SET "code" = COALESCE("transaction_categories"."code", EXCLUDED."code")
        `,
        [name, code, color, description, isSystem]
      );
      await queryRunner.query(
        `UPDATE "transaction_categories" SET "code" = $1 WHERE "name" = $2 AND "type" = 'expense'`,
        [code, name]
      );
    }

    // Credit (income) categories (1001+)
    const incomeCategories: Array<[string, string, string, string]> = [
      ["1001", "Course Enrollment", "#059669", "Student course fees and enrollments"],
      ["1002", "Mentorship Fee", "#950d4d", "1-on-1 and cohort mentorship programs"],
      ["1003", "Workshop & Bootcamp", "#0284c7", "Live workshops and intensive bootcamps"],
      ["1004", "Corporate Training", "#2563eb", "B2B and institutional training contracts"],
      ["1005", "Consulting", "#7c3aed", "Educational consulting revenue"],
      ["1006", "Other Income", "#475569", "Miscellaneous operational credit"],
    ];

    for (const [code, name, color, description] of incomeCategories) {
      await queryRunner.query(
        `
        INSERT INTO "transaction_categories" ("name", "type", "code", "color", "description", "is_system", "is_active")
        VALUES ($1, 'income', $2, $3, $4, false, true)
        ON CONFLICT ("name", "type")
        DO UPDATE SET "code" = COALESCE("transaction_categories"."code", EXCLUDED."code")
        `,
        [name, code, color, description]
      );
      await queryRunner.query(
        `UPDATE "transaction_categories" SET "code" = $1 WHERE "name" = $2 AND "type" = 'income'`,
        [code, name]
      );
    }

    // Purchase categories (2001+)
    const purchaseCategories: Array<[string, string, string, string]> = [
      ["2001", "Office Supplies", "#4f46e5", "Everyday office consumables and stationery"],
      ["2002", "Food & Refreshments", "#65a30d", "Pantry items like sugar, jaggery, tea, coffee"],
      ["2003", "Computer Equipment", "#0284c7", "Laptops, monitors, cameras, mics"],
      ["2004", "Furniture", "#b45309", "Desks, chairs, whiteboards, cabinets"],
      ["2005", "Books & Study Materials", "#059669", "Reference books and printed modules"],
      ["2006", "Other Office Purchases", "#64748b", "General company purchases"],
    ];

    for (const [code, name] of purchaseCategories) {
      await queryRunner.query(
        `UPDATE "transaction_categories" SET "code" = $1 WHERE "name" = $2 AND "type" = 'purchase' AND "code" IS NULL`,
        [code, name]
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "transactions" DROP COLUMN IF EXISTS "line_items"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_category_code"`);
    await queryRunner.query(`ALTER TABLE "transaction_categories" DROP COLUMN IF EXISTS "code"`);
  }
}
