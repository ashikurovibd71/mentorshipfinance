import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/session";
import { getDashboardData } from "@/services/dashboard.service";
import { handleApiError } from "@/services/errors";

export async function GET(request: Request) {
  try {
    await requireApiSession();
    const { searchParams } = new URL(request.url);
    const data = await getDashboardData({
      month: searchParams.get("month") || undefined,
      startDate: searchParams.get("startDate") || undefined,
      endDate: searchParams.get("endDate") || undefined,
    });
    return NextResponse.json(data);
  } catch (error) {
    return handleApiError(error);
  }
}
