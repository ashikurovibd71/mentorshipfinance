import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/session";
import { listAssetAudits } from "@/services/asset.service";
import { handleApiError } from "@/services/errors";

export async function GET(request: Request) {
  try {
    await requireApiSession();
    const { searchParams } = new URL(request.url);
    const data = await listAssetAudits({
      assetId: searchParams.get("assetId") || undefined,
      employeeId: searchParams.get("employeeId") || undefined,
      eventType: searchParams.get("eventType") || undefined,
      search: searchParams.get("search") || undefined,
      startDate: searchParams.get("startDate") || undefined,
      endDate: searchParams.get("endDate") || undefined,
      limit: searchParams.get("limit")
        ? Number(searchParams.get("limit"))
        : undefined,
    });
    return NextResponse.json(data);
  } catch (error) {
    return handleApiError(error);
  }
}
