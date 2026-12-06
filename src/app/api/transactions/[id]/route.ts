import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/session";
import {
  getTransactionById,
  softDeleteTransaction,
  updateAccountMovementOrTransfer,
  updateIncomeOrExpense,
} from "@/services/transaction.service";
import { handleApiError } from "@/services/errors";
import { parseBodyWithOptionalAttachment } from "@/lib/http/parse-request";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireApiSession();
    const { id } = await context.params;
    const tx = await getTransactionById(id);
    return NextResponse.json({ transaction: tx });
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
    const current = await getTransactionById(id);
    const updated =
      current.type === "income" || current.type === "expense"
        ? await updateIncomeOrExpense(
            id,
            data as Parameters<typeof updateIncomeOrExpense>[1],
            session,
            attachment
          )
        : await updateAccountMovementOrTransfer(id, data, session);
    return NextResponse.json({ transaction: updated });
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
    const result = await softDeleteTransaction(id, session);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
