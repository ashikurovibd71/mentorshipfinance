import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/session";
import { syncAllActiveDeliveries } from "@/services/book-dispatch.service";
import { handleApiError } from "@/services/errors";

export async function POST() {
  try {
    const session = await requireApiSession();
    const result = await syncAllActiveDeliveries(session);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
