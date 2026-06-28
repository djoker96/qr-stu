import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { sql } from "drizzle-orm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/health
 *
 * Health check endpoint for load balancers and monitoring.
 * Returns:
 *   - status: "ok" | "degraded" | "down"
 *   - checks: individual component status
 *   - uptime: server uptime in seconds
 */
export async function GET() {
  const start = Date.now();
  const checks: Record<string, { status: string; latencyMs: number; error?: string }> = {};

  // 1) Database connectivity
  try {
    const dbStart = Date.now();
    const db = getDb();
    await db.execute(sql`SELECT 1`);
    checks.database = { status: "ok", latencyMs: Date.now() - dbStart };
  } catch (e) {
    checks.database = {
      status: "down",
      latencyMs: Date.now() - start,
      error: e instanceof Error ? e.message : "unknown",
    };
  }

  // 2) Determine overall status
  const allOk = Object.values(checks).every((c) => c.status === "ok");
  const anyDown = Object.values(checks).some((c) => c.status === "down");
  const status = allOk ? "ok" : anyDown ? "down" : "degraded";

  return NextResponse.json(
    {
      status,
      checks,
      totalLatencyMs: Date.now() - start,
      timestamp: new Date().toISOString(),
      version: process.env.npm_package_version ?? "0.0.0",
    },
    {
      status: status === "down" ? 503 : 200,
      headers: {
        "Cache-Control": "no-cache, no-store, must-revalidate",
      },
    },
  );
}
