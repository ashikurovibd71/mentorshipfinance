import { describe, expect, it } from "vitest";
import {
  getDhakaTodayIso,
  resolveDispatchReportRange,
  toDhakaDateKey,
} from "@/lib/books/dispatch-report";

describe("Book dispatch summary report date ranges (Asia/Dhaka)", () => {
  it("computes daily range in BDT (+06:00)", () => {
    const fixedNow = new Date("2026-12-08T20:00:00.000Z"); // 2026-12-09 02:00 BDT
    expect(getDhakaTodayIso(fixedNow)).toBe("2026-12-09");

    const range = resolveDispatchReportRange({
      period: "daily",
      now: fixedNow,
    });
    expect(range.startDate).toBe("2026-12-09");
    expect(range.endDate).toBe("2026-12-09");
    expect(range.startIso).toBe("2026-12-08T18:00:00.000Z");
    expect(range.endIso).toBe("2026-12-09T17:59:59.999Z");
  });

  it("computes 7-day weekly and full-month monthly ranges", () => {
    const weekly = resolveDispatchReportRange({
      period: "weekly",
      date: "2026-12-09",
    });
    expect(weekly.startDate).toBe("2026-12-03");
    expect(weekly.endDate).toBe("2026-12-09");

    const monthly = resolveDispatchReportRange({
      period: "monthly",
      date: "2026-02-15",
    });
    expect(monthly.startDate).toBe("2026-02-01");
    expect(monthly.endDate).toBe("2026-02-28");
  });

  it("normalizes custom reversed dates and maps timestamps to BDT date keys", () => {
    const custom = resolveDispatchReportRange({
      period: "custom",
      startDate: "2026-12-10",
      endDate: "2026-12-01",
    });
    expect(custom.startDate).toBe("2026-12-01");
    expect(custom.endDate).toBe("2026-12-10");

    expect(toDhakaDateKey("2026-12-08T19:00:00.000Z")).toBe("2026-12-09");
  });
});
