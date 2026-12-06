import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/session";
import { deleteAsset, getAssetById, updateAsset } from "@/services/asset.service";
import { handleApiError } from "@/services/errors";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireApiSession();
    const { id } = await context.params;
    const asset = await getAssetById(id);
    return NextResponse.json({ asset });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireApiSession();
    const { id } = await context.params;
    const body = await request.json();
    const updated = await updateAsset(id, body, session);
    return NextResponse.json({ asset: updated });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireApiSession();
    const { id } = await context.params;
    const result = await deleteAsset(id, session);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
