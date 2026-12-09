import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/session";
import { testCourierConnection } from "@/lib/courier/providers";
import type { CourierProviderId } from "@/lib/courier/types";
import { getCompanySettings } from "@/services/settings.service";
import { handleApiError } from "@/services/errors";

const VALID_PROVIDERS = new Set<CourierProviderId>([
  "steadfast",
  "pathao",
  "redx",
  "paperfly",
]);

export async function POST(request: Request) {
  try {
    await requireApiSession();
    const body = await request.json().catch(() => ({}));
    const settings = await getCompanySettings();
    const rawProvider = body?.provider || settings.activeCourierProvider || "steadfast";
    const provider: CourierProviderId = VALID_PROVIDERS.has(rawProvider)
      ? rawProvider
      : "steadfast";

    const result = await testCourierConnection(provider, settings.courierConfigs);
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch (error) {
    return handleApiError(error);
  }
}
