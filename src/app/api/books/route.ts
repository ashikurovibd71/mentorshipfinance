import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/session";
import { createBook, listBooks } from "@/services/book-dispatch.service";
import { handleApiError } from "@/services/errors";

export async function GET(request: Request) {
  try {
    await requireApiSession();
    const { searchParams } = new URL(request.url);
    const books = await listBooks(searchParams.get("search") || undefined);
    return NextResponse.json({ books });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireApiSession();
    const body = await request.json();
    const book = await createBook(body, session);
    return NextResponse.json({ book }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
