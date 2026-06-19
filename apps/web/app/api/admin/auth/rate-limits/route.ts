import { NextResponse } from "next/server";
import { requireMembership } from "@/lib/workspace-guard";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    await requireMembership("__admin__", "__admin__", "billing:write");
  } catch {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  try {
    const { resetAllRateLimits } = await import("@/lib/auth/deps");
    resetAllRateLimits();
    return NextResponse.json({ ok: true, message: "rate_limits_cleared" });
  } catch {
    return NextResponse.json({ error: "server_error" }, { status: 500 });
  }
}