import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/session";
import {
  deleteEmployee,
  getEmployeeLedger,
  updateEmployee,
} from "@/services/employee.service";
import { handleApiError } from "@/services/errors";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireApiSession();
    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const ledger = await getEmployeeLedger(id, {
      paymentMonth: searchParams.get("paymentMonth") || undefined,
    });
    return NextResponse.json(ledger);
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
    const updated = await updateEmployee(id, body, session);
    return NextResponse.json({ employee: updated });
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
    const result = await deleteEmployee(id, session);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
