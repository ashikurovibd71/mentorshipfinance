import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/session";
import {
  deleteEmployeePayment,
  getEmployeePaymentById,
  updateEmployeePayment,
} from "@/services/employee.service";
import { handleApiError } from "@/services/errors";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireApiSession();
    const { id } = await context.params;
    const payment = await getEmployeePaymentById(id);
    return NextResponse.json({ payment });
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
    const updated = await updateEmployeePayment(id, body, session);
    return NextResponse.json({ payment: updated });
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
    const result = await deleteEmployeePayment(id, session);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
