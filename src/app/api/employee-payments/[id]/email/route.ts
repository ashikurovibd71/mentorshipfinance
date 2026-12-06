import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/session";
import { sendPaymentInvoiceEmailById } from "@/services/employee.service";
import { BadRequestError, handleApiError } from "@/services/errors";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireApiSession();
    const { id } = await context.params;
    const result = await sendPaymentInvoiceEmailById(id, true);
    if (!result.sent) {
      throw new BadRequestError(
        result.reason || "Could not send invoice email to this employee"
      );
    }
    return NextResponse.json({ success: true, result });
  } catch (error) {
    return handleApiError(error);
  }
}
