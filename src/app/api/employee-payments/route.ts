import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/session";
import {
  listEmployeePayments,
  recordEmployeePayment,
  sendPaymentInvoiceEmailById,
} from "@/services/employee.service";
import { handleApiError } from "@/services/errors";

export async function GET(request: Request) {
  try {
    await requireApiSession();
    const { searchParams } = new URL(request.url);
    const payments = await listEmployeePayments({
      employeeId: searchParams.get("employeeId") || undefined,
      paymentMonth: searchParams.get("paymentMonth") || undefined,
      roleType: (searchParams.get("roleType") || "all") as "teacher" | "staff" | "all",
      startDate: searchParams.get("startDate") || undefined,
      endDate: searchParams.get("endDate") || undefined,
      search: searchParams.get("search") || undefined,
    });
    return NextResponse.json({ payments });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireApiSession();
    const body = await request.json();
    const payment = await recordEmployeePayment(body, session);

    let emailResult: {
      sent: boolean;
      skipped?: boolean;
      recipient?: string | null;
      reason?: string;
    } = { sent: false, skipped: true };

    if (body?.sendEmail !== false) {
      try {
        emailResult = await sendPaymentInvoiceEmailById(payment.id, false);
      } catch (err) {
        emailResult = {
          sent: false,
          reason:
            err instanceof Error
              ? err.message
              : "SMTP email could not be delivered",
        };
      }
    }

    return NextResponse.json({ payment, emailResult }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
