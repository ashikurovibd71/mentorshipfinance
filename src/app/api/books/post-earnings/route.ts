import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/session";
import { postCourierEarningsToIncome } from "@/services/book-dispatch.service";
import { handleApiError } from "@/services/errors";

export async function POST(request: Request) {
  try {
    const session = await requireApiSession();
    const body = await request.json();
    const result = await postCourierEarningsToIncome(body, session);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
