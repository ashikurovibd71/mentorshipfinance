import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/session";
import { AppError, handleApiError } from "@/services/errors";
import {
  buildDatabaseBackupSnapshot,
  runScheduledDatabaseBackup,
} from "@/services/backup.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireApiSession();
    if (session.role !== "admin") {
      throw new AppError(
        "Only administrators can download full database backups.",
        403,
        "FORBIDDEN"
      );
    }

    const snapshot = await buildDatabaseBackupSnapshot();
    const json = JSON.stringify(snapshot, null, 2);
    const fileName = `mentorship-finance-backup-${snapshot.dhakaDate}.json`;

    return new NextResponse(json, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${fileName}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST() {
  try {
    const session = await requireApiSession();
    if (session.role !== "admin") {
      throw new AppError(
        "Only administrators can trigger a database backup.",
        403,
        "FORBIDDEN"
      );
    }

    const result = await runScheduledDatabaseBackup({
      force: true,
      actor: session,
    });

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
