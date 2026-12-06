import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiSession } from "@/lib/auth/session";
import { getCompanySettings } from "@/services/settings.service";
import { sendTestSmtpEmail } from "@/lib/email/mailer";
import { handleApiError } from "@/services/errors";

const testEmailSchema = z.object({
  toEmail: z.string().trim().email("Enter a valid recipient email address"),
});

export async function POST(request: Request) {
  try {
    await requireApiSession();
    const body = await request.json();
    const { toEmail } = testEmailSchema.parse(body);
    const settings = await getCompanySettings();
    const result = await sendTestSmtpEmail({ toEmail, settings });
    return NextResponse.json({ success: true, result });
  } catch (error) {
    return handleApiError(error);
  }
}
