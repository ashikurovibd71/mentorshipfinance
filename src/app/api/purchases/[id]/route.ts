import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/session";
import {
  deletePurchase,
  getPurchaseById,
  updatePurchase,
} from "@/services/purchase.service";
import { handleApiError } from "@/services/errors";
import { parseBodyWithOptionalAttachment } from "@/lib/http/parse-request";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireApiSession();
    const { id } = await context.params;
    const purchase = await getPurchaseById(id);
    return NextResponse.json({ purchase });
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
    const { data, attachment } = await parseBodyWithOptionalAttachment(request);
    const updated = await updatePurchase(
      id,
      data as Parameters<typeof updatePurchase>[1],
      session,
      attachment
    );
    return NextResponse.json({ purchase: updated });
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
    const result = await deletePurchase(id, session);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
