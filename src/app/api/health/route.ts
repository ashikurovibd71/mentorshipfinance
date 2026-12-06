import { NextResponse } from "next/server";
import { getDataSource } from "@/lib/database/data-source";

export async function GET() {
  try {
    const ds = await getDataSource();
    await ds.query("SELECT 1");
    return NextResponse.json({ status: "ok", database: "connected" });
  } catch (error) {
    return NextResponse.json(
      {
        status: "error",
        database: "disconnected",
        message: error instanceof Error ? error.message : "Connection failed",
      },
      { status: 500 }
    );
  }
}
