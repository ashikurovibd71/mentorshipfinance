import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/session";
import { createAsset, listAssets } from "@/services/asset.service";
import { handleApiError } from "@/services/errors";

export async function GET(request: Request) {
  try {
    await requireApiSession();
    const { searchParams } = new URL(request.url);
    const data = await listAssets({
      status: searchParams.get("status") || undefined,
      category: searchParams.get("category") || undefined,
      assignment: searchParams.get("assignment") || undefined,
      employeeId: searchParams.get("employeeId") || undefined,
      search: searchParams.get("search") || undefined,
    });
    return NextResponse.json(data);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireApiSession();
    const body = await request.json();
    const created = await createAsset(body, session);
    return NextResponse.json({ asset: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
