import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/session";
import { createAccount, listAccounts } from "@/services/account.service";
import { handleApiError } from "@/services/errors";

export async function GET(request: Request) {
  try {
    await requireApiSession();
    const { searchParams } = new URL(request.url);
    const includeInactive = searchParams.get("includeInactive") === "true";
    const accounts = await listAccounts(includeInactive);
    return NextResponse.json({ accounts });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireApiSession();
    const body = await request.json();
    const created = await createAccount(body, session);
    return NextResponse.json({ account: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
