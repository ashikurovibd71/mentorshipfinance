import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/session";
import {
  generateFinancialReport,
  type ReportType,
} from "@/services/report.service";
import { handleApiError } from "@/services/errors";

export async function GET(request: Request) {
  try {
    await requireApiSession();
    const { searchParams } = new URL(request.url);
    const reportType = (searchParams.get("reportType") ||
      "monthly_pnl") as ReportType;
    const data = await generateFinancialReport({
      reportType,
      startDate: searchParams.get("startDate") || undefined,
      endDate: searchParams.get("endDate") || undefined,
      month: searchParams.get("month") || undefined,
      year: searchParams.get("year") || undefined,
      accountId: searchParams.get("accountId") || undefined,
      search: searchParams.get("search") || undefined,
    });
    return NextResponse.json(data);
  } catch (error) {
    return handleApiError(error);
  }
}
