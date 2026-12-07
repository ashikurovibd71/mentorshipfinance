import { describe, expect, it } from "vitest";
import {
  BACKUP_SCHEDULE_HOUR_BDT,
  getDhakaDateTimeParts,
  shouldRunDhakaDailyBackup,
} from "../backup/schedule";

describe("Asia/Dhaka 10:00 PM daily backup schedule", () => {
  it("converts 16:00 UTC cleanly to 22:00 Asia/Dhaka", () => {
    const utcAt10PmBdt = new Date("2026-12-07T16:00:00.000Z");
    const parts = getDhakaDateTimeParts(utcAt10PmBdt);

    expect(parts.dateStr).toBe("2026-12-07");
    expect(parts.hour).toBe(BACKUP_SCHEDULE_HOUR_BDT);
    expect(parts.minute).toBe(0);
    expect(parts.timestampBdt).toContain("2026-12-07 22:00:00 BDT");
  });

  it("skips execution before 10:00 PM BDT (e.g. 9:59 PM BDT / 15:59 UTC)", () => {
    const result = shouldRunDhakaDailyBackup({
      backupEnabled: true,
      lastBackupAt: new Date("2026-12-06T16:00:05.000Z"),
      now: new Date("2026-12-07T15:59:00.000Z"),
    });

    expect(result.shouldRun).toBe(false);
    expect(result.dhakaDate).toBe("2026-12-07");
  });

  it("triggers execution at 10:00 PM BDT (16:00 UTC) when not yet backed up that BDT day", () => {
    const result = shouldRunDhakaDailyBackup({
      backupEnabled: true,
      lastBackupAt: new Date("2026-12-06T16:00:05.000Z"),
      now: new Date("2026-12-07T16:00:00.000Z"),
    });

    expect(result.shouldRun).toBe(true);
    expect(result.dhakaDate).toBe("2026-12-07");
  });

  it("skips duplicate execution when a backup already ran today in BDT", () => {
    const result = shouldRunDhakaDailyBackup({
      backupEnabled: true,
      lastBackupAt: new Date("2026-12-07T16:00:05.000Z"),
      now: new Date("2026-12-07T17:30:00.000Z"),
    });

    expect(result.shouldRun).toBe(false);
  });

  it("respects disabled flag", () => {
    const result = shouldRunDhakaDailyBackup({
      backupEnabled: false,
      lastBackupAt: null,
      now: new Date("2026-12-07T16:05:00.000Z"),
    });

    expect(result.shouldRun).toBe(false);
  });
});
