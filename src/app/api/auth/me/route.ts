import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/session";
import { handleApiError } from "@/services/errors";

export async function GET() {
  try {
    const session = await requireApiSession();
    return NextResponse.json({ user: session });
  } catch (error) {
    return handleApiError(error);
  }
}
