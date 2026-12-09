import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiSession } from "@/lib/auth/session";
import { createStudentInviteToken } from "@/lib/auth/invite";
import { handleApiError } from "@/services/errors";

const studentInviteSchema = z.object({
  defaultBookId: z.string().uuid().optional().nullable(),
  expiresInDays: z.coerce.number().int().min(1).max(365).default(30),
});

export async function POST(request: Request) {
  try {
    const session = await requireApiSession();
    const body = await request.json().catch(() => ({}));
    const { defaultBookId, expiresInDays } = studentInviteSchema.parse(body);

    const { token, expiresAt } = await createStudentInviteToken({
      defaultBookId: defaultBookId || null,
      expiresInDays,
      invitedBy: session.email,
    });

    const origin = new URL(request.url).origin;
    const registerUrl = `${origin}/student-register?token=${encodeURIComponent(token)}`;

    return NextResponse.json({
      token,
      registerUrl,
      defaultBookId: defaultBookId || null,
      expiresAt,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
