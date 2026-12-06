import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/session";
import {
  changeOwnPassword,
  createUserAccount,
} from "@/services/settings.service";
import { BadRequestError, handleApiError } from "@/services/errors";

export async function POST(request: Request) {
  try {
    const session = await requireApiSession();
    if (session.role !== "admin") {
      throw new BadRequestError("Only administrators can create new users");
    }
    const body = await request.json();
    const user = await createUserAccount(body, session);
    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await requireApiSession();
    const body = await request.json();
    const result = await changeOwnPassword(body, session);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
