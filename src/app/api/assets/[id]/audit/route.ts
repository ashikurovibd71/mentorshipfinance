import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/session";
import { listAssetAudits, recordAssetAudit } from "@/services/asset.service";
import { handleApiError } from "@/services/errors";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireApiSession();
    const { id } = await context.params;
    const data = await listAssetAudits({ assetId: id });
    return NextResponse.json(data);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireApiSession();
    const { id } = await context.params;
    const body = await request.json();
    const result = await recordAssetAudit(id, body, session);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
