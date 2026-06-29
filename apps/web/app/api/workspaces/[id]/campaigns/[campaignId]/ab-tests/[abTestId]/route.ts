import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { getAbTest, updateAbTest, deleteAbTest, declareWinner, listVariants, createVariant } from "@qr/qr-core";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";

export const runtime = "nodejs";

export async function GET(req: Request, { params }: { params: Promise<{ id: string; abTestId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id, abTestId } = await params;
  try { await requireMembership(user.id, id, "campaign:write"); } catch { return NextResponse.json({ error: "forbidden" }, { status: 403 }); }
  const db = getDb();
  const test = await getAbTest(db, abTestId);
  const variants = await listVariants(db, abTestId);
  return NextResponse.json({ test, variants });
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string; abTestId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id, abTestId } = await params;
  try { await requireMembership(user.id, id, "campaign:write"); } catch { return NextResponse.json({ error: "forbidden" }, { status: 403 }); }
  const body = await req.json().catch(() => ({}));
  const db = getDb();
  if (body.action === "declare_winner" && body.variantId) {
    const test = await declareWinner(db, abTestId, body.variantId, body.metric);
    return NextResponse.json({ test });
  }
  const test = await updateAbTest(db, abTestId, body);
  return NextResponse.json({ test });
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string; abTestId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id, abTestId } = await params;
  try { await requireMembership(user.id, id, "campaign:write"); } catch { return NextResponse.json({ error: "forbidden" }, { status: 403 }); }
  const body = (await req.json().catch(() => ({}))) as { name?: string; destination?: string; weight?: number };
  if (!body?.name || !body?.destination) return NextResponse.json({ error: "name and destination required" }, { status: 400 });
  const db = getDb();
  const variant = await createVariant(db, abTestId, body.name, body.destination, body.weight ?? 50);
  return NextResponse.json({ variant }, { status: 201 });
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string; abTestId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id, abTestId } = await params;
  try { await requireMembership(user.id, id, "campaign:write"); } catch { return NextResponse.json({ error: "forbidden" }, { status: 403 }); }
  const db = getDb();
  await deleteAbTest(db, abTestId);
  return NextResponse.json({ ok: true });
}
