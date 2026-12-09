import { NextResponse } from "next/server";
import { verifyStudentInviteToken } from "@/lib/auth/invite";
import {
  listPublicActiveBooksForRegistration,
  registerStudentFromPublicLink,
} from "@/services/book-dispatch.service";
import { BadRequestError, handleApiError } from "@/services/errors";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const token = searchParams.get("token") || "";
    const invite = await verifyStudentInviteToken(token);
    if (!invite) {
      return NextResponse.json(
        {
          valid: false,
          error: "This registration link is invalid or has expired.",
        },
        { status: 400 }
      );
    }

    const books = await listPublicActiveBooksForRegistration(token);
    return NextResponse.json({
      valid: true,
      defaultBookId: invite.defaultBookId ?? null,
      books,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const raw = await request.json();
    const token = typeof raw?.token === "string" ? raw.token : "";
    const invite = await verifyStudentInviteToken(token);
    if (!invite) {
      throw new BadRequestError(
        "This registration link is invalid or has expired. Please request a new link."
      );
    }

    const result = await registerStudentFromPublicLink(raw, invite);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
