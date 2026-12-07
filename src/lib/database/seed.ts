import { loadLocalEnv } from "./env-loader";

loadLocalEnv();

import bcrypt from "bcryptjs";
import { getDataSource } from "./data-source";
import { TABLES } from "./tables";
import type {
  User,
  FinancialAccount,
  TransactionCategory,
  CompanySetting,
} from "@/entities";

const DEFAULT_INCOME_CATEGORIES = [
  { code: "1001", name: "Course Enrollment", color: "#059669", description: "Student course fees and enrollments" },
  { code: "1002", name: "Mentorship Fee", color: "#950d4d", description: "1-on-1 and cohort mentorship programs" },
  { code: "1003", name: "Workshop & Bootcamp", color: "#0284c7", description: "Live workshops and intensive bootcamps" },
  { code: "1004", name: "Corporate Training", color: "#2563eb", description: "B2B and institutional training contracts" },
  { code: "1005", name: "Consulting", color: "#7c3aed", description: "Educational consulting revenue" },
  { code: "1006", name: "Other Income", color: "#475569", description: "Miscellaneous operational income" },
];

const DEFAULT_EXPENSE_CATEGORIES = [
  { code: "3001", name: "Teacher Payment", color: "#d97706", description: "Instructor and mentor honorariums" },
  { code: "3002", name: "Personal Hygiene", color: "#0284c7", description: "Toiletries, hygiene, and office sanitation" },
  { code: "3003", name: "Travel Cost", color: "#0891b2", description: "Conveyance, travel, and field transport" },
  { code: "3004", name: "Staff Food", color: "#65a30d", description: "Staff meals, snacks, and refreshments" },
  { code: "3005", name: "Software Payment", color: "#7c3aed", description: "SaaS subscriptions, tools, and software licenses" },
  { code: "3006", name: "Office Rent", color: "#dc2626", description: "Monthly office lease and facility rent" },
  { code: "3007", name: "Employee Salary", color: "#ea580c", description: "Staff and full-time employee payroll" },
  { code: "3008", name: "Marketing", color: "#db2777", description: "Digital ads, campaigns, and promotions" },
  { code: "3009", name: "Food & Refreshments", color: "#65a30d", description: "Tea, snacks, sugar, jaggery, and meals" },
  { code: "3010", name: "Internet & Server", color: "#0284c7", description: "Cloud hosting, broadband, and SaaS tools" },
  { code: "3011", name: "Office Supplies", color: "#4f46e5", description: "Stationery, printing, and consumables" },
  { code: "3012", name: "Transportation", color: "#0891b2", description: "Travel, courier, and conveyance" },
  { code: "3013", name: "Equipment", color: "#9333ea", description: "Hardware, electronics, and office gear" },
  { code: "3014", name: "Miscellaneous", color: "#64748b", description: "Other general business expenses" },
];

const DEFAULT_PURCHASE_CATEGORIES = [
  { code: "2001", name: "Office Supplies", color: "#4f46e5", description: "Everyday office consumables and stationery" },
  { code: "2002", name: "Food & Refreshments", color: "#65a30d", description: "Pantry items like sugar, jaggery, tea, coffee" },
  { code: "2003", name: "Computer Equipment", color: "#0284c7", description: "Laptops, monitors, cameras, mics" },
  { code: "2004", name: "Furniture", color: "#b45309", description: "Desks, chairs, whiteboards, cabinets" },
  { code: "2005", name: "Books & Study Materials", color: "#059669", description: "Reference books and printed modules" },
  { code: "2006", name: "Other Office Purchases", color: "#64748b", description: "General company purchases" },
];

async function seed() {
  const ds = await getDataSource();

  // 1. Company Settings
  const settingsRepo = ds.getRepository<CompanySetting>(TABLES.CompanySetting);
  const existingSettings = await settingsRepo.findOne({ where: {} });
  if (!existingSettings) {
    await settingsRepo.save(
      settingsRepo.create({
        companyName: process.env.NEXT_PUBLIC_APP_NAME || "Mentorship Finance",
        tagline: "EdTech Accounting & Financial Management",
        currencySymbol: process.env.NEXT_PUBLIC_CURRENCY_SYMBOL || "৳",
        currencyCode: "BDT",
        preventNegativeBalance: true,
        fiscalYearStartMonth: 1,
        smtpEnabled: true,
        smtpHost: process.env.SMTP_HOST || "smtp.gmail.com",
        smtpPort: Number(process.env.SMTP_PORT || 465),
        smtpUser: process.env.SMTP_USER || "nexoviasoftinfo@gmail.com",
        smtpPass: (process.env.SMTP_PASS || "").replace(/\s+/g, "") || null,
        smtpFromName:
          process.env.SMTP_FROM_NAME ||
          process.env.NEXT_PUBLIC_APP_NAME ||
          "Mentorship Finance",
      })
    );
    console.log("Created default company settings.");
  } else if (!existingSettings.smtpUser && process.env.SMTP_USER) {
    existingSettings.smtpEnabled = true;
    existingSettings.smtpHost = process.env.SMTP_HOST || "smtp.gmail.com";
    existingSettings.smtpPort = Number(process.env.SMTP_PORT || 465);
    existingSettings.smtpUser = process.env.SMTP_USER;
    if (process.env.SMTP_PASS) {
      existingSettings.smtpPass = process.env.SMTP_PASS.replace(/\s+/g, "");
    }
    existingSettings.smtpFromName =
      process.env.SMTP_FROM_NAME || existingSettings.companyName;
    await settingsRepo.save(existingSettings);
    console.log("Updated SMTP defaults in company settings.");
  }

  // 2. Admin Users
  const userRepo = ds.getRepository<User>(TABLES.User);
  const ensureAdminUser = async (email: string, name: string, password: string) => {
    const normalized = email.toLowerCase();
    const existing = await userRepo.findOne({ where: { email: normalized } });
    const passwordHash = await bcrypt.hash(password, 12);
    if (!existing) {
      await userRepo.save(
        userRepo.create({
          name,
          email: normalized,
          passwordHash,
          role: "admin",
          isActive: true,
        })
      );
      console.log(`Created admin user: ${normalized}`);
    } else {
      existing.role = "admin";
      existing.isActive = true;
      await userRepo.save(existing);
      console.log(`Verified admin user: ${normalized}`);
    }
  };

  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    await ensureAdminUser(
      process.env.ADMIN_EMAIL,
      process.env.ADMIN_NAME || "Admin User",
      process.env.ADMIN_PASSWORD
    );
  }

  await ensureAdminUser("zanna@gmail.com", "Zanna", "123456");

  // 3. Default Financial Accounts (Cash & Primary Bank)
  const accountRepo = ds.getRepository<FinancialAccount>(TABLES.FinancialAccount);
  const accountCount = await accountRepo.count();
  if (accountCount === 0) {
    await accountRepo.save([
      accountRepo.create({
        name: "Main Cash Account",
        accountType: "cash",
        openingBalance: "0.00",
        currentBalance: "0.00",
        currency: "BDT",
        isDefault: true,
        isActive: true,
        notes: "Primary petty cash and cash-in-hand account",
      }),
      accountRepo.create({
        name: "Primary Bank Account",
        accountType: "bank",
        bankName: "Company Bank",
        openingBalance: "0.00",
        currentBalance: "0.00",
        currency: "BDT",
        isDefault: false,
        isActive: true,
        notes: "Primary EdTech corporate bank account",
      }),
    ]);
    console.log("Created default Cash and Bank accounts.");
  }

  // 4. Default Categories
  const categoryRepo = ds.getRepository<TransactionCategory>(TABLES.TransactionCategory);
  const upsertCategories = async (
    items: Array<{ code: string; name: string; color: string; description: string }>,
    type: "income" | "expense" | "purchase"
  ) => {
    for (const item of items) {
      const exists = await categoryRepo.findOne({
        where: { name: item.name, type },
      });
      if (!exists) {
        await categoryRepo.save(
          categoryRepo.create({
            code: item.code,
            name: item.name,
            type,
            color: item.color,
            description: item.description,
            isSystem: true,
            isActive: true,
          })
        );
      }
    }
  };

  await upsertCategories(DEFAULT_INCOME_CATEGORIES, "income");
  await upsertCategories(DEFAULT_EXPENSE_CATEGORIES, "expense");
  await upsertCategories(DEFAULT_PURCHASE_CATEGORIES, "purchase");
  console.log("Verified default transaction categories.");

  await ds.destroy();
  console.log("Database seed completed successfully.");
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
