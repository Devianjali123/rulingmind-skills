import { NextResponse } from "next/server";
import { query } from "@/lib/db";

/** GET /api/health — uptime monitoring. Reveals no configuration details. */
export async function GET() {
  let database: "up" | "down" = "down";
  try {
    await query("SELECT 1");
    database = "up";
  } catch {
    database = "down";
  }
  return NextResponse.json(
    { status: database === "up" ? "ok" : "degraded", database },
    { status: database === "up" ? 200 : 503, headers: { "Cache-Control": "no-store" } }
  );
}
