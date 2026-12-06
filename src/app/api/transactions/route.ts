import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/session";
import {
  createIncomeOrExpense,
  listTransactions,
} from "@/services/transaction.service";
import { handleApiError } from "@/services/errors";
import { parseBodyWithOptionalAttachment } from "@/lib/http/parse-request";
import type { TransactionType } from "@/entities";

export async function GET(request: Request) {
  try {
    await requireApiSession();
    const { searchParams } = new URL(request.url);
    const type = (searchParams.get("type") || "all") as TransactionType | "all";
    const source = (searchParams.get("source") || "all") as
      | "all"
      | "income"
      | "expense"
      | "employee"
      | "purchase"
      | "transfer";
    const result = await listTransactions({
      type,
      source,
      search: searchParams.get("search") || undefined,
      startDate: searchParams.get("startDate") || undefined,
      endDate: searchParams.get("endDate") || undefined,
      month: searchParams.get("month") || undefined,
      categoryId: searchParams.get("categoryId") || undefined,
      paymentMethod: searchParams.get("paymentMethod") || undefined,
      accountId: searchParams.get("accountId") || undefined,
      limit: searchParams.get("limit") ? Number(searchParams.get("limit")) : undefined,
      offset: searchParams.get("offset") ? Number(searchParams.get("offset")) : undefined,
    });
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireApiSession();
    const { data, attachment } = await parseBodyWithOptionalAttachment(request);
    const created = await createIncomeOrExpense(
      data as Parameters<typeof createIncomeOrExpense>[0],
      session,
      attachment
    );
    return NextResponse.json({ transaction: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
