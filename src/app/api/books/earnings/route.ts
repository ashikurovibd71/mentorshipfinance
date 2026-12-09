import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/session";
import { getCourierEarningsSummary } from "@/services/book-dispatch.service";
import { handleApiError } from "@/services/errors";

export async function GET() {
  try {
    await requireApiSession();
    const earnings = await getCourierEarningsSummary();
    return NextResponse.json({ earnings });
  } catch (error) {
    return handleApiError(error);
  }
}
