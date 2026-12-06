import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/session";
import { createPurchase, listPurchases } from "@/services/purchase.service";
import { handleApiError } from "@/services/errors";
import { parseBodyWithOptionalAttachment } from "@/lib/http/parse-request";

export async function GET(request: Request) {
  try {
    await requireApiSession();
    const { searchParams } = new URL(request.url);
    const purchases = await listPurchases({
      purchaseType: (searchParams.get("purchaseType") || "all") as "regular" | "asset" | "all",
      startDate: searchParams.get("startDate") || undefined,
      endDate: searchParams.get("endDate") || undefined,
      search: searchParams.get("search") || undefined,
    });
    return NextResponse.json({ purchases });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireApiSession();
    const { data, attachment } = await parseBodyWithOptionalAttachment(request);
    const created = await createPurchase(
      data as Parameters<typeof createPurchase>[0],
      session,
      attachment
    );
    return NextResponse.json({ purchase: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
