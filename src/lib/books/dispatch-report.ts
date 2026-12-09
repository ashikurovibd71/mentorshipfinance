export type DispatchReportPeriod = "daily" | "weekly" | "monthly" | "custom";

export interface DispatchReportDateRange {
  period: DispatchReportPeriod;
  startDate: string; // YYYY-MM-DD (Asia/Dhaka)
  endDate: string; // YYYY-MM-DD (Asia/Dhaka)
  startIso: string; // UTC ISO for >= query
  endIso: string; // UTC ISO for <= query
  label: string;
}

/**
 * Returns today's YYYY-MM-DD string in Asia/Dhaka (UTC+6).
 */
export function getDhakaTodayIso(now: Date = new Date()): string {
  const bdtMs = now.getTime() + 6 * 60 * 60 * 1000;
  return new Date(bdtMs).toISOString().slice(0, 10);
}

function addDaysToIsoDate(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function getMonthBounds(dateStr: string): { first: string; last: string } {
  const [y, m] = dateStr.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1)).toISOString().slice(0, 10);
  const last = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  return { first, last };
}

export function resolveDispatchReportRange(params: {
  period?: string | null;
  date?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  now?: Date;
}): DispatchReportDateRange {
  const period: DispatchReportPeriod =
    params.period === "weekly" ||
    params.period === "monthly" ||
    params.period === "custom"
      ? params.period
      : "daily";

  const today = getDhakaTodayIso(params.now);
  const anchor =
    params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date)
      ? params.date
      : today;

  let startDate = anchor;
  let endDate = anchor;
  let label = `Daily (${anchor})`;

  if (period === "weekly") {
    startDate = addDaysToIsoDate(anchor, -6);
    endDate = anchor;
    label = `Weekly (${startDate} to ${endDate})`;
  } else if (period === "monthly") {
    const bounds = getMonthBounds(anchor);
    startDate = bounds.first;
    endDate = bounds.last;
    label = `Monthly (${anchor.slice(0, 7)})`;
  } else if (period === "custom") {
    const s =
      params.startDate && /^\d{4}-\d{2}-\d{2}$/.test(params.startDate)
        ? params.startDate
        : anchor;
    const e =
      params.endDate && /^\d{4}-\d{2}-\d{2}$/.test(params.endDate)
        ? params.endDate
        : s;
    startDate = s <= e ? s : e;
    endDate = s <= e ? e : s;
    label = `Custom (${startDate} to ${endDate})`;
  }

  // Convert Asia/Dhaka (+06:00) boundaries to exact UTC ISO instants
  const startIso = new Date(`${startDate}T00:00:00.000+06:00`).toISOString();
  const endIso = new Date(`${endDate}T23:59:59.999+06:00`).toISOString();

  return {
    period,
    startDate,
    endDate,
    startIso,
    endIso,
    label,
  };
}

export function toDhakaDateKey(value: Date | string): string {
  const dt = typeof value === "string" ? new Date(value) : value;
  const bdtMs = dt.getTime() + 6 * 60 * 60 * 1000;
  return new Date(bdtMs).toISOString().slice(0, 10);
}
