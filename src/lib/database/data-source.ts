import "reflect-metadata";
import { DataSource } from "typeorm";
import {
  User,
  FinancialAccount,
  TransactionCategory,
  Employee,
  Transaction,
  EmployeePayment,
  Purchase,
  Asset,
  AssetAudit,
  Attachment,
  AuditLog,
  CompanySetting,
  Book,
  BookScanLog,
  Student,
  Delivery,
} from "@/entities";
import { InitialSchema1733500000000 } from "./migrations/1733500000000-InitialSchema";
import { AddAttachmentExternalUrl1733510000000 } from "./migrations/1733510000000-AddAttachmentExternalUrl";
import { AddSmtpSettings1733520000000 } from "./migrations/1733520000000-AddSmtpSettings";
import { EnableCascadeDeletes1733530000000 } from "./migrations/1733530000000-EnableCascadeDeletes";
import { AddCategoryCodesAndLineItems1733540000000 } from "./migrations/1733540000000-AddCategoryCodesAndLineItems";
import { AddPerformanceIndexes1733550000000 } from "./migrations/1733550000000-AddPerformanceIndexes";
import { AddBackupSettings1733560000000 } from "./migrations/1733560000000-AddBackupSettings";
import { AddAssetAssignmentsAndAudits1733570000000 } from "./migrations/1733570000000-AddAssetAssignmentsAndAudits";
import { AddBooksStudentsAndDeliveries1733580000000 } from "./migrations/1733580000000-AddBooksStudentsAndDeliveries";
import { AddBookImageUrl1733590000000 } from "./migrations/1733590000000-AddBookImageUrl";
import { AddStudentEmail1733600000000 } from "./migrations/1733600000000-AddStudentEmail";
import { AddBookAuthor1733610000000 } from "./migrations/1733610000000-AddBookAuthor";
import { AddDeliveryIncomePosting1733620000000 } from "./migrations/1733620000000-AddDeliveryIncomePosting";

const ENTITY_NAME_MAP: ReadonlyArray<[abstract new (...args: never[]) => unknown, string]> = [
  [User, "User"],
  [FinancialAccount, "FinancialAccount"],
  [TransactionCategory, "TransactionCategory"],
  [Employee, "Employee"],
  [Transaction, "Transaction"],
  [EmployeePayment, "EmployeePayment"],
  [Purchase, "Purchase"],
  [Asset, "Asset"],
  [AssetAudit, "AssetAudit"],
  [Attachment, "Attachment"],
  [AuditLog, "AuditLog"],
  [CompanySetting, "CompanySetting"],
  [Book, "Book"],
  [BookScanLog, "BookScanLog"],
  [Student, "Student"],
  [Delivery, "Delivery"],
];

/**
 * Next.js/SWC production minification shrinks entity class `.name` values to
 * single letters (e.g. "l", "h"). TypeORM's SubjectTopologicalSorter uses
 * `EntityMetadata.targetName` (derived from `target.name`) as graph node keys,
 * so two minified entities sharing a letter trigger `Cyclic dependency: "l"`.
 * Restoring canonical class names before DataSource initialization prevents that.
 */
function restoreCanonicalEntityNames() {
  for (const [EntityClass, canonicalName] of ENTITY_NAME_MAP) {
    if (EntityClass.name !== canonicalName) {
      Object.defineProperty(EntityClass, "name", {
        value: canonicalName,
        configurable: true,
      });
    }
  }
}

const entities = ENTITY_NAME_MAP.map(([EntityClass]) => EntityClass);

function normalizeDatabaseUrl(rawUrl?: string): string | undefined {
  if (!rawUrl) return rawUrl;
  try {
    const parsed = new URL(rawUrl);
    const sslmode = parsed.searchParams.get("sslmode");
    if (
      sslmode &&
      ["prefer", "require", "verify-ca"].includes(sslmode.toLowerCase()) &&
      !parsed.searchParams.has("uselibpqcompat")
    ) {
      parsed.searchParams.set("sslmode", "verify-full");
    }
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

function createDataSource(): DataSource {
  restoreCanonicalEntityNames();
  const databaseUrl = normalizeDatabaseUrl(process.env.DATABASE_URL);
  const isLocal =
    !databaseUrl ||
    databaseUrl.includes("localhost") ||
    databaseUrl.includes("127.0.0.1");

  return new DataSource({
    type: "postgres",
    url: databaseUrl,
    ssl: isLocal ? false : { rejectUnauthorized: false },
    synchronize: false,
    logging: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
    entities,
    migrations: [
      InitialSchema1733500000000,
      AddAttachmentExternalUrl1733510000000,
      AddSmtpSettings1733520000000,
      EnableCascadeDeletes1733530000000,
      AddCategoryCodesAndLineItems1733540000000,
      AddPerformanceIndexes1733550000000,
      AddBackupSettings1733560000000,
      AddAssetAssignmentsAndAudits1733570000000,
      AddBooksStudentsAndDeliveries1733580000000,
      AddBookImageUrl1733590000000,
      AddStudentEmail1733600000000,
      AddBookAuthor1733610000000,
      AddDeliveryIncomePosting1733620000000,
    ],
    extra: {
      max: 10,
      min: 1,
      idleTimeoutMillis: 60000,
      connectionTimeoutMillis: 10000,
      keepAlive: true,
    },
  });
}

const SCHEMA_VERSION = "2026-12-09-delivery-income-v14";

const globalForDb = globalThis as unknown as {
  __mentorshipDataSource?: DataSource;
  __mentorshipInitPromise?: Promise<DataSource>;
  __mentorshipSchemaVersion?: string;
};

export function getAppDataSource(): DataSource {
  if (!globalForDb.__mentorshipDataSource) {
    globalForDb.__mentorshipDataSource = createDataSource();
  }
  return globalForDb.__mentorshipDataSource;
}

export async function getDataSource(): Promise<DataSource> {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL environment variable is not configured. Please add your Neon PostgreSQL connection string to .env."
    );
  }

  if (
    url.includes("ep-your-project.us-east-2.aws.neon.tech") ||
    url.includes("postgresql://user:password@")
  ) {
    throw new Error(
      "DATABASE_URL in .env still uses the example placeholder. Replace it with your real Neon PostgreSQL connection string from console.neon.tech."
    );
  }

  if (
    globalForDb.__mentorshipDataSource &&
    globalForDb.__mentorshipSchemaVersion !== SCHEMA_VERSION
  ) {
    const stale = globalForDb.__mentorshipDataSource;
    globalForDb.__mentorshipDataSource = undefined;
    globalForDb.__mentorshipInitPromise = undefined;
    if (stale.isInitialized) {
      await stale.destroy().catch(() => undefined);
    }
  }

  const ds = getAppDataSource();
  globalForDb.__mentorshipSchemaVersion = SCHEMA_VERSION;
  if (ds.isInitialized) {
    return ds;
  }

  if (!globalForDb.__mentorshipInitPromise) {
    restoreCanonicalEntityNames();
    globalForDb.__mentorshipInitPromise = ds.initialize().catch((err) => {
      globalForDb.__mentorshipInitPromise = undefined;
      globalForDb.__mentorshipDataSource = undefined;
      throw err;
    });
  }

  return globalForDb.__mentorshipInitPromise;
}
