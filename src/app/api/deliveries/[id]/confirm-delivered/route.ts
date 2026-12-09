import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/session";
import { confirmDeliveryDelivered } from "@/services/book-dispatch.service";
import { handleApiError } from "@/services/errors";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireApiSession();
    const { id } = await context.params;
    const delivery = await confirmDeliveryDelivered(id, session);
    return NextResponse.json({ delivery });
  } catch (error) {
    return handleApiError(error);
  }
}
