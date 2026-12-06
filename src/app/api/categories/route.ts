import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/session";
import { createCategory, listCategories } from "@/services/settings.service";
import { handleApiError } from "@/services/errors";
import type { CategoryType } from "@/entities";

export async function GET(request: Request) {
  try {
    await requireApiSession();
    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type") as CategoryType | null;
    const categories = await listCategories(type || undefined);
    return NextResponse.json({ categories });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireApiSession();
    const body = await request.json();
    const category = await createCategory(body, session);
    return NextResponse.json({ category }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
