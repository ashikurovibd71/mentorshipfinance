import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/session";
import { createEmployee, listEmployees } from "@/services/employee.service";
import { handleApiError } from "@/services/errors";

export async function GET(request: Request) {
  try {
    await requireApiSession();
    const { searchParams } = new URL(request.url);
    const employees = await listEmployees({
      roleType: (searchParams.get("roleType") || "all") as "teacher" | "staff" | "all",
      status: (searchParams.get("status") || "all") as "active" | "inactive" | "all",
      search: searchParams.get("search") || undefined,
    });
    return NextResponse.json({ employees });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireApiSession();
    const body = await request.json();
    const created = await createEmployee(body, session);
    return NextResponse.json({ employee: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
