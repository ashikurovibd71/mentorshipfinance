import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/session";
import {
  getCompanySettings,
  listCategories,
  listRecentAuditLogs,
  listUsers,
  sanitizeSettingsForClient,
  updateCompanySettings,
} from "@/services/settings.service";
import { handleApiError } from "@/services/errors";

export async function GET() {
  try {
    await requireApiSession();
    const [settings, categories, users, auditLogs] = await Promise.all([
      getCompanySettings(),
      listCategories(),
      listUsers(),
      listRecentAuditLogs(40),
    ]);
    return NextResponse.json({
      settings: sanitizeSettingsForClient(settings),
      categories,
      users,
      auditLogs,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await requireApiSession();
    const body = await request.json();
    const settings = await updateCompanySettings(body, session);
    return NextResponse.json({ settings: sanitizeSettingsForClient(settings) });
  } catch (error) {
    return handleApiError(error);
  }
}
