export const DHAKA_TIME_ZONE = "Asia/Dhaka";
export const BACKUP_SCHEDULE_HOUR_BDT = 22; // 10:00 PM Bangladesh Standard Time (UTC+6)

export interface DhakaDateTimeParts {
  dateStr: string;
  hour: number;
  minute: number;
  second: number;
  timestampBdt: string;
}

const dhakaPartsFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: DHAKA_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

export function getDhakaDateTimeParts(date: Date = new Date()): DhakaDateTimeParts {
  const parts = dhakaPartsFormatter.formatToParts(date);
  const byType: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== "literal") {
      byType[part.type] = part.value;
    }
  }

  const year = byType.year || "1970";
  const month = byType.month || "01";
  const day = byType.day || "01";
  const hourStr = byType.hour || "00";
  const minuteStr = byType.minute || "00";
  const secondStr = byType.second || "00";

  const dateStr = `${year}-${month}-${day}`;
  return {
    dateStr,
    hour: Number(hourStr),
    minute: Number(minuteStr),
    second: Number(secondStr),
    timestampBdt: `${dateStr} ${hourStr}:${minuteStr}:${secondStr} BDT (UTC+6)`,
  };
}

export interface BackupDueEvaluation {
  shouldRun: boolean;
  dhakaDate: string;
  reason: string;
}

export function shouldRunDhakaDailyBackup({
  backupEnabled,
  lastBackupAt,
  now = new Date(),
  targetHour = BACKUP_SCHEDULE_HOUR_BDT,
}: {
  backupEnabled: boolean;
  lastBackupAt?: Date | string | null;
  now?: Date;
  targetHour?: number;
}): BackupDueEvaluation {
  const nowDhaka = getDhakaDateTimeParts(now);

  if (!backupEnabled) {
    return {
      shouldRun: false,
      dhakaDate: nowDhaka.dateStr,
      reason: "Automatic daily backup is disabled in settings.",
    };
  }

  if (lastBackupAt) {
    const parsedLast = lastBackupAt instanceof Date ? lastBackupAt : new Date(lastBackupAt);
    if (!Number.isNaN(parsedLast.getTime())) {
      const lastDhaka = getDhakaDateTimeParts(parsedLast);
      if (lastDhaka.dateStr === nowDhaka.dateStr) {
        return {
          shouldRun: false,
          dhakaDate: nowDhaka.dateStr,
          reason: `Daily backup already completed for ${nowDhaka.dateStr} (BDT).`,
        };
      }
    }
  }

  if (nowDhaka.hour < targetHour) {
    return {
      shouldRun: false,
      dhakaDate: nowDhaka.dateStr,
      reason: `Waiting for 10:00 PM BDT (${targetHour}:00). Current BDT time is ${String(nowDhaka.hour).padStart(2, "0")}:${String(nowDhaka.minute).padStart(2, "0")}.`,
    };
  }

  return {
    shouldRun: true,
    dhakaDate: nowDhaka.dateStr,
    reason: `Daily 10:00 PM BDT backup is due for ${nowDhaka.dateStr}.`,
  };
}
