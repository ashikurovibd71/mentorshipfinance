import fs from "node:fs/promises";
import path from "node:path";
import type {
  Asset,
  AssetAudit,
  Attachment,
  AuditLog,
  Book,
  BookScanLog,
  CompanySetting,
  Delivery,
  Employee,
  EmployeePayment,
  FinancialAccount,
  Purchase,
  Student,
  Transaction,
  TransactionCategory,
  User,
} from "@/entities";
import type { SessionPayload } from "@/lib/auth/session";
import { getDataSource } from "@/lib/database/data-source";
import { TABLES } from "@/lib/database/tables";
import { sendDatabaseBackupEmail, type EmailSendResult } from "@/lib/email/mailer";
import { getDhakaDateTimeParts, shouldRunDhakaDailyBackup } from "@/lib/backup/schedule";
import { recordAuditLog } from "./audit.service";
import { getCompanySettings, invalidateSettingsCache } from "./settings.service";

export interface DatabaseBackupSnapshot {
  version: "1.0";
  app: string;
  generatedAtIso: string;
  generatedAtBdt: string;
  dhakaDate: string;
  counts: Record<string, number>;
  totalRecords: number;
  tables: {
    companySettings: Array<
      Omit<CompanySetting, "smtpPass" | "courierConfigs"> & {
        hasSmtpPass: boolean;
        hasCourierConfigs: boolean;
      }
    >;
    users: Array<Omit<User, "passwordHash">>;
    accounts: FinancialAccount[];
    categories: TransactionCategory[];
    employees: Employee[];
    transactions: Transaction[];
    employeePayments: EmployeePayment[];
    purchases: Purchase[];
    assets: Asset[];
    assetAudits: AssetAudit[];
    books: Book[];
    bookScanLogs: BookScanLog[];
    students: Student[];
    deliveries: Delivery[];
    attachments: Array<Omit<Attachment, "contentBase64">>;
    auditLogs: AuditLog[];
  };
}

export interface BackupRunResult {
  executed: boolean;
  skipped?: boolean;
  reason: string;
  dhakaDate: string;
  fileName?: string;
  localPath?: string | null;
  totalRecords?: number;
  counts?: Record<string, number>;
  emailResult?: EmailSendResult;
}

const globalBackupState = globalThis as unknown as {
  __mfActiveBackupPromise?: Promise<BackupRunResult>;
};

export async function buildDatabaseBackupSnapshot(
  now: Date = new Date()
): Promise<DatabaseBackupSnapshot> {
  const ds = await getDataSource();
  const dhakaNow = getDhakaDateTimeParts(now);

  const [
    rawSettings,
    rawUsers,
    accounts,
    categories,
    employees,
    transactions,
    employeePayments,
    purchases,
    assets,
    assetAudits,
    books,
    bookScanLogs,
    students,
    deliveries,
    attachments,
    auditLogs,
  ] = await Promise.all([
    ds.getRepository<CompanySetting>(TABLES.CompanySetting).find(),
    ds.getRepository<User>(TABLES.User).find({ order: { createdAt: "ASC" } }),
    ds
      .getRepository<FinancialAccount>(TABLES.FinancialAccount)
      .find({ order: { createdAt: "ASC" } }),
    ds
      .getRepository<TransactionCategory>(TABLES.TransactionCategory)
      .find({ order: { code: "ASC", name: "ASC" } }),
    ds.getRepository<Employee>(TABLES.Employee).find({ order: { createdAt: "ASC" } }),
    ds
      .getRepository<Transaction>(TABLES.Transaction)
      .find({ order: { transactionDate: "DESC", createdAt: "DESC" } }),
    ds
      .getRepository<EmployeePayment>(TABLES.EmployeePayment)
      .find({ order: { paymentDate: "DESC", createdAt: "DESC" } }),
    ds
      .getRepository<Purchase>(TABLES.Purchase)
      .find({ order: { purchaseDate: "DESC", createdAt: "DESC" } }),
    ds
      .getRepository<Asset>(TABLES.Asset)
      .find({ order: { purchaseDate: "DESC", createdAt: "DESC" } }),
    ds
      .getRepository<AssetAudit>(TABLES.AssetAudit)
      .find({ order: { auditDate: "DESC", createdAt: "DESC" } }),
    ds.getRepository<Book>(TABLES.Book).find({ order: { labelCode: "ASC" } }),
    ds
      .getRepository<BookScanLog>(TABLES.BookScanLog)
      .find({ order: { createdAt: "DESC" } }),
    ds.getRepository<Student>(TABLES.Student).find({ order: { createdAt: "DESC" } }),
    ds.getRepository<Delivery>(TABLES.Delivery).find({ order: { createdAt: "DESC" } }),
    ds
      .getRepository<Attachment>(TABLES.Attachment)
      .createQueryBuilder("a")
      .select([
        "a.id",
        "a.entityType",
        "a.entityId",
        "a.fileName",
        "a.mimeType",
        "a.fileSize",
        "a.storageProvider",
        "a.url",
        "a.deleteUrl",
        "a.uploadedById",
        "a.createdAt",
      ])
      .orderBy("a.createdAt", "DESC")
      .getMany(),
    ds
      .getRepository<AuditLog>(TABLES.AuditLog)
      .find({ order: { createdAt: "DESC" } }),
  ]);

  const companySettings = rawSettings.map(
    ({ smtpPass, courierConfigs, ...rest }) => ({
      ...rest,
      hasSmtpPass: Boolean(smtpPass),
      hasCourierConfigs: Boolean(courierConfigs),
    })
  );

  const users = rawUsers.map((user) => ({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  }));

  const counts: Record<string, number> = {
    companySettings: companySettings.length,
    users: users.length,
    accounts: accounts.length,
    categories: categories.length,
    employees: employees.length,
    transactions: transactions.length,
    employeePayments: employeePayments.length,
    purchases: purchases.length,
    assets: assets.length,
    assetAudits: assetAudits.length,
    books: books.length,
    bookScanLogs: bookScanLogs.length,
    students: students.length,
    deliveries: deliveries.length,
    attachments: attachments.length,
    auditLogs: auditLogs.length,
  };

  const totalRecords = Object.values(counts).reduce((sum, count) => sum + count, 0);

  return {
    version: "1.0",
    app: companySettings[0]?.companyName || "Mentorship Finance",
    generatedAtIso: now.toISOString(),
    generatedAtBdt: dhakaNow.timestampBdt,
    dhakaDate: dhakaNow.dateStr,
    counts,
    totalRecords,
    tables: {
      companySettings,
      users,
      accounts,
      categories,
      employees,
      transactions,
      employeePayments,
      purchases,
      assets,
      assetAudits,
      books,
      bookScanLogs,
      students,
      deliveries,
      attachments,
      auditLogs,
    },
  };
}

async function writeLocalBackupFile(
  fileName: string,
  content: string
): Promise<string | null> {
  try {
    const dir = path.join(process.cwd(), "backups");
    await fs.mkdir(dir, { recursive: true });
    const fullPath = path.join(dir, fileName);
    await fs.writeFile(fullPath, content, "utf8");
    return fullPath;
  } catch {
    // Serverless environments like Vercel (/var/task) have a read-only filesystem.
    return null;
  }
}

async function executeBackupPipeline({
  force = false,
  actor = null,
}: {
  force?: boolean;
  actor?: SessionPayload | null;
}): Promise<BackupRunResult> {
  const now = new Date();
  invalidateSettingsCache();
  const settings = await getCompanySettings();

  if (!force) {
    const evaluation = shouldRunDhakaDailyBackup({
      backupEnabled: settings.backupEnabled ?? true,
      lastBackupAt: settings.lastBackupAt ?? null,
      now,
    });
    if (!evaluation.shouldRun) {
      return {
        executed: false,
        skipped: true,
        reason: evaluation.reason,
        dhakaDate: evaluation.dhakaDate,
      };
    }
  }

  const snapshot = await buildDatabaseBackupSnapshot(now);
  const backupJson = JSON.stringify(snapshot, null, 2);
  const fileName = `mentorship-finance-backup-${snapshot.dhakaDate}.json`;
  const localPath = await writeLocalBackupFile(fileName, backupJson);

  const recipient = (
    settings.backupEmail ||
    settings.smtpUser ||
    settings.email ||
    process.env.SMTP_USER ||
    ""
  ).trim();

  let emailResult: EmailSendResult;
  if (!recipient) {
    emailResult = {
      sent: false,
      skipped: true,
      reason: "No backup recipient email configured in Settings.",
    };
  } else {
    try {
      emailResult = await sendDatabaseBackupEmail({
        toEmail: recipient,
        fileName,
        backupJson,
        summary: {
          dhakaDate: snapshot.dhakaDate,
          generatedAtBdt: snapshot.generatedAtBdt,
          totalRecords: snapshot.totalRecords,
          counts: snapshot.counts,
        },
        settings,
      });
    } catch (error) {
      emailResult = {
        sent: false,
        recipient,
        reason:
          error instanceof Error
            ? error.message
            : "Failed to deliver backup email via SMTP.",
      };
    }
  }

  const ds = await getDataSource();
  await ds.transaction(async (manager) => {
    const settingsRepo = manager.getRepository<CompanySetting>(
      TABLES.CompanySetting
    );
    const current = await settingsRepo.findOne({ where: {} });
    if (current) {
      current.lastBackupAt = now;
      await settingsRepo.save(current);
    }

    await recordAuditLog(manager, {
      actor,
      action: "BACKUP",
      entityType: "database",
      entityId: snapshot.dhakaDate,
      summary: `Database backup completed (${snapshot.totalRecords} records)${
        emailResult.sent && emailResult.recipient
          ? ` and emailed to ${emailResult.recipient}`
          : ""
      }`,
      newData: {
        fileName,
        totalRecords: snapshot.totalRecords,
        counts: snapshot.counts,
        localPath,
        emailSent: emailResult.sent,
        recipient: emailResult.recipient || null,
        emailReason: emailResult.reason || null,
      },
    });
  });

  invalidateSettingsCache();

  return {
    executed: true,
    reason: force
      ? "Manual database backup completed."
      : `Automated 10:00 PM BDT backup completed for ${snapshot.dhakaDate}.`,
    dhakaDate: snapshot.dhakaDate,
    fileName,
    localPath,
    totalRecords: snapshot.totalRecords,
    counts: snapshot.counts,
    emailResult,
  };
}

export async function runScheduledDatabaseBackup(
  options: {
    force?: boolean;
    actor?: SessionPayload | null;
  } = {}
): Promise<BackupRunResult> {
  if (globalBackupState.__mfActiveBackupPromise) {
    return globalBackupState.__mfActiveBackupPromise;
  }

  const promise = executeBackupPipeline(options).finally(() => {
    globalBackupState.__mfActiveBackupPromise = undefined;
  });

  globalBackupState.__mfActiveBackupPromise = promise;
  return promise;
}
