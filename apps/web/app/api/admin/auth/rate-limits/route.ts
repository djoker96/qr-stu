import { NextResponse } from "next/server";
import { adminAccessResponse, getAdminAccess } from "@/lib/admin-guard";

export const dynamic = "force-dynamic";

export async function POST() {
  const access = await getAdminAccess();
  if (!access.ok) return adminAccessResponse(access);

  try {
    const { resetAllRateLimits } = await import("@/lib/auth/deps");
    resetAllRateLimits();
    return NextResponse.json({ ok: true, message: "rate_limits_cleared" });
  } catch {
    return NextResponse.json({ error: "server_error" }, { status: 500 });
  }
}
