import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/session";
import type { CourierProviderId } from "@/lib/courier/types";
import { retryDeliveryCourier } from "@/services/book-dispatch.service";
import { handleApiError } from "@/services/errors";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireApiSession();
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const provider =
      typeof body?.provider === "string"
        ? (body.provider as CourierProviderId)
        : undefined;
    const { delivery, result } = await retryDeliveryCourier(id, session, provider);
    return NextResponse.json({ delivery, result });
  } catch (error) {
    return handleApiError(error);
  }
}
