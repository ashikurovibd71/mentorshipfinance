import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/session";
import { createAccountMovement } from "@/services/transaction.service";
import { handleApiError } from "@/services/errors";

export async function POST(request: Request) {
  try {
    const session = await requireApiSession();
    const body = await request.json();
    const tx = await createAccountMovement(body, session);
    return NextResponse.json({ transaction: tx }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
