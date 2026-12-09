import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/session";
import { getBookDispatchSummaryReport } from "@/services/book-dispatch.service";
import { handleApiError } from "@/services/errors";

export async function GET(request: Request) {
  try {
    await requireApiSession();
    const { searchParams } = new URL(request.url);
    const report = await getBookDispatchSummaryReport({
      period: searchParams.get("period"),
      date: searchParams.get("date"),
      startDate: searchParams.get("startDate"),
      endDate: searchParams.get("endDate"),
    });
    return NextResponse.json(report);
  } catch (error) {
    return handleApiError(error);
  }
}
