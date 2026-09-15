import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { consumeMagicLink } from "@qr/auth";
import { requestContext } from "@/lib/auth/deps";
import { acceptSession, requireSecondFactor } from "@/lib/auth/complete";
import { readAuthBody, authString } from "@/lib/auth/input";
export const runtime = "nodejs";
export async function POST(req: Request) {
  const body = await readAuthBody(req);
  if (!authString(body?.token, 256)) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  try {
    const result = await consumeMagicLink(getDb(), body.token, requestContext(req));
    if (result.status === "ok") { await acceptSession(result.session); return NextResponse.json({ status: "ok" }); }
    return NextResponse.json({ status: result.status }, { status: 400 });
  } catch (error) {
    if (await requireSecondFactor(error, "magic_link")) return NextResponse.json({ status: "needs_2fa" });
    return NextResponse.json({ status: "invalid" }, { status: 400 });
  }
}
