import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { bulkDelete, bulkTag, bulkPause, bulkArchive } from "@qr/qr-core";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";
import { getQrCache, qrErrorStatus } from "@/lib/qr/deps.ts";

export const runtime = "nodejs";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as {
    action?: "delete" | "tag" | "pause" | "archive";
    ids?: string[];
    tags?: string[];
  };
  if (!body.action || !Array.isArray(body.ids)) {
    return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  }
  try {
    await requireMembership(user.id, id, "qr:write");
    const db = getDb();
    const cache = getQrCache();
    let result;
    switch (body.action) {
      case "delete":
        result = await bulkDelete(db, cache, id, body.ids);
        break;
      case "tag":
        result = await bulkTag(db, id, body.ids, body.tags ?? []);
        break;
      case "pause":
        result = await bulkPause(db, cache, id, body.ids);
        break;
      case "archive":
        result = await bulkArchive(db, cache, id, body.ids);
        break;
      default:
        return NextResponse.json({ error: "invalid_action" }, { status: 400 });
    }
    return NextResponse.json(result);
  } catch (e) {
    const m = qrErrorStatus(e);
    if (m) return NextResponse.json({ error: m.error }, { status: m.status });
    throw e;
  }
}
