import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/session";
import {
  bulkImportStudents,
  createStudent,
  listStudents,
} from "@/services/book-dispatch.service";
import { handleApiError } from "@/services/errors";

export async function GET(request: Request) {
  try {
    await requireApiSession();
    const { searchParams } = new URL(request.url);
    const students = await listStudents({
      status: searchParams.get("status") || undefined,
      bookLabel: searchParams.get("bookLabel") || undefined,
      search: searchParams.get("search") || undefined,
    });
    return NextResponse.json({ students });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireApiSession();
    const body = await request.json();
    if (Array.isArray(body?.students)) {
      const result = await bulkImportStudents(body, session);
      return NextResponse.json(result, { status: 201 });
    }
    const student = await createStudent(body, session);
    return NextResponse.json({ student }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
