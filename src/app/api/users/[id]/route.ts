import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/session";
import { deleteUserAccount, updateUserAccount } from "@/services/settings.service";
import { BadRequestError, handleApiError } from "@/services/errors";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireApiSession();
    if (session.role !== "admin") {
      throw new BadRequestError("Only administrators can manage users");
    }
    const { id } = await context.params;
    const body = await request.json();
    const user = await updateUserAccount(id, body, session);
    return NextResponse.json({ user });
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
    if (session.role !== "admin") {
      throw new BadRequestError("Only administrators can delete users");
    }
    const { id } = await context.params;
    const result = await deleteUserAccount(id, session);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
