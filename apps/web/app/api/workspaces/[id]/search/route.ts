import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { searchWorkspace } from "@qr/qr-core";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";

export const runtime = "nodejs";

// Gợi ý cho thanh tìm kiếm header: QR + chiến dịch + link trong 1 workspace.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const currentUser = await getCurrentUser();
  if (!currentUser) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    await requireMembership(currentUser.id, id, "qr:read");
  } catch {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const q = (new URL(req.url).searchParams.get("q") ?? "").trim();
  // < 2 ký tự thì mọi thứ đều match — không đáng query
  if (q.length < 2) return NextResponse.json({ qr: [], campaigns: [], links: [] });

  const result = await searchWorkspace(getDb(), id, q.slice(0, 100));
  return NextResponse.json(result);
}
