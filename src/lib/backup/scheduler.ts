import { shouldRunDhakaDailyBackup } from "./schedule";
import { getCompanySettings } from "@/services/settings.service";
import { runScheduledDatabaseBackup } from "@/services/backup.service";

const CHECK_INTERVAL_MS = 60_000; // Check every minute for 10:00 PM Asia/Dhaka

const globalScheduler = globalThis as unknown as {
  __mfBackupSchedulerStarted?: boolean;
  __mfBackupSchedulerTimer?: ReturnType<typeof setInterval>;
};

async function checkAndRunDailyBackup() {
  try {
    const settings = await getCompanySettings();
    const evaluation = shouldRunDhakaDailyBackup({
      backupEnabled: settings.backupEnabled ?? true,
      lastBackupAt: settings.lastBackupAt ?? null,
    });

    if (!evaluation.shouldRun) {
      return;
    }

    const result = await runScheduledDatabaseBackup({ force: false });
    if (result.executed) {
      console.info(
        `[Backup Scheduler] ${result.reason} (records=${result.totalRecords ?? 0}, emailSent=${Boolean(result.emailResult?.sent)})`
      );
    }
  } catch (error) {
    console.error("[Backup Scheduler] Automated daily backup check failed:", error);
  }
}

export function startDailyBackupScheduler() {
  if (globalScheduler.__mfBackupSchedulerStarted) {
    return;
  }
  globalScheduler.__mfBackupSchedulerStarted = true;

  // Run an initial non-blocking check shortly after server startup
  // so missed 10:00 PM BDT backups on self-hosted Node servers catch up right away.
  const initialTimer = setTimeout(() => {
    void checkAndRunDailyBackup();
  }, 15_000);
  if (typeof initialTimer.unref === "function") {
    initialTimer.unref();
  }

  const interval = setInterval(() => {
    void checkAndRunDailyBackup();
  }, CHECK_INTERVAL_MS);
  if (typeof interval.unref === "function") {
    interval.unref();
  }

  globalScheduler.__mfBackupSchedulerTimer = interval;
}
