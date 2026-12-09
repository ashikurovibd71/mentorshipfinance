import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/session";
import { listDeliveries } from "@/services/book-dispatch.service";
import { handleApiError } from "@/services/errors";

export async function GET(request: Request) {
  try {
    await requireApiSession();
    const { searchParams } = new URL(request.url);
    const deliveries = await listDeliveries({
      status: searchParams.get("status") || undefined,
      provider: searchParams.get("provider") || undefined,
      search: searchParams.get("search") || undefined,
    });
    return NextResponse.json({ deliveries });
  } catch (error) {
    return handleApiError(error);
  }
}
