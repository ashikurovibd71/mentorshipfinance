import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiSession } from "@/lib/auth/session";
import { createEmployeeInviteToken } from "@/lib/auth/invite";
import { handleApiError } from "@/services/errors";

const inviteRequestSchema = z.object({
  roleScope: z.enum(["any", "teacher", "staff"]).default("any"),
  expiresInDays: z.coerce.number().int().min(1).max(365).default(30),
});

export async function POST(request: Request) {
  try {
    const session = await requireApiSession();
    const body = await request.json().catch(() => ({}));
    const { roleScope, expiresInDays } = inviteRequestSchema.parse(body);

    const { token, expiresAt } = await createEmployeeInviteToken({
      roleScope,
      expiresInDays,
      invitedBy: session.email,
    });

    const origin = new URL(request.url).origin;
    const enrollUrl = `${origin}/enroll?token=${encodeURIComponent(token)}`;

    return NextResponse.json({
      token,
      enrollUrl,
      roleScope,
      expiresAt,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
