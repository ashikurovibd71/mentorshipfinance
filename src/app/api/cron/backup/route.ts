import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentSession, type SessionPayload } from "@/lib/auth/session";
import { handleApiError } from "@/services/errors";
import { runScheduledDatabaseBackup } from "@/services/backup.service";

export const dynamic = "force-dynamic";

function safeCompareSecret(provided: string, expected: string): boolean {
  const providedBuf = Buffer.from(provided, "utf8");
  const expectedBuf = Buffer.from(expected, "utf8");
  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

async function authorizeCronOrSession(
  request: Request
): Promise<{ authorized: boolean; actor: SessionPayload | null }> {
  const authHeader = request.headers.get("authorization") || "";
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  const bearerToken = match?.[1]?.trim();

  if (bearerToken) {
    const candidates = [process.env.CRON_SECRET, process.env.AUTH_SECRET].filter(
      (v): v is string => Boolean(v && v.trim().length > 0)
    );
    for (const secret of candidates) {
      if (safeCompareSecret(bearerToken, secret.trim())) {
        return { authorized: true, actor: null };
      }
    }
  }

  const session = await getCurrentSession();
  if (session && session.role === "admin") {
    return { authorized: true, actor: session };
  }

  return { authorized: false, actor: null };
}

async function handleCronBackup(request: Request) {
  try {
    const { authorized, actor } = await authorizeCronOrSession(request);
    if (!authorized) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const url = new URL(request.url);
    const force = url.searchParams.get("force") === "true" && actor !== null;

    const result = await runScheduledDatabaseBackup({
      force,
      actor,
    });

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function GET(request: Request) {
  return handleCronBackup(request);
}

export async function POST(request: Request) {
  return handleCronBackup(request);
}
