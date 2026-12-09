import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/session";
import { listRecentScans, scanBookBarcode } from "@/services/book-dispatch.service";
import { handleApiError } from "@/services/errors";

export async function GET(request: Request) {
  try {
    await requireApiSession();
    const { searchParams } = new URL(request.url);
    const limit = Number(searchParams.get("limit") || 50);
    const scans = await listRecentScans(Number.isFinite(limit) ? limit : 50);
    return NextResponse.json({ scans });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireApiSession();
    const body = await request.json();
    const result = await scanBookBarcode(body, session);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
