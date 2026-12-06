import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/session";
import {
  deleteAccount,
  getAccountStatement,
  updateAccount,
} from "@/services/account.service";
import { handleApiError } from "@/services/errors";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireApiSession();
    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const statement = await getAccountStatement(id, {
      startDate: searchParams.get("startDate") || undefined,
      endDate: searchParams.get("endDate") || undefined,
    });
    return NextResponse.json(statement);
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
    const updated = await updateAccount(id, body, session);
    return NextResponse.json({ account: updated });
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
    const result = await deleteAccount(id, session);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
