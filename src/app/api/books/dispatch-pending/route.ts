import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/session";
import { dispatchAvailableStock } from "@/services/book-dispatch.service";
import { handleApiError } from "@/services/errors";

export async function POST(request: Request) {
  try {
    const session = await requireApiSession();
    const body = await request.json().catch(() => ({}));
    const bookId = typeof body?.bookId === "string" ? body.bookId : undefined;
    const result = await dispatchAvailableStock(session, bookId);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
