import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/session";
import { deleteCategory, updateCategory } from "@/services/settings.service";
import { handleApiError } from "@/services/errors";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireApiSession();
    const { id } = await context.params;
    const body = await request.json();
    const category = await updateCategory(id, body, session);
    return NextResponse.json({ category });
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
    const result = await deleteCategory(id, session);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
