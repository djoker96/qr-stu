import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import {
  AbTestNotFoundError,
  AbTestInputError,
  VariantNotFoundError,
  createVariant,
  declareWinner,
  deleteAbTest,
  getAbTest,
  getCampaign,
  listVariants,
  updateAbTest,
} from "@qr/qr-core";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";

export const runtime = "nodejs";

type RouteParams = { id: string; campaignId: string; abTestId: string };

async function hasScopedTest(
  db: ReturnType<typeof getDb>,
  workspaceId: string,
  campaignId: string,
  abTestId: string,
): Promise<boolean> {
  if (!await getCampaign(db, campaignId, workspaceId)) return false;
  try {
    return (await getAbTest(db, abTestId)).campaignId === campaignId;
  } catch (error) {
    if (error instanceof AbTestNotFoundError) return false;
    throw error;
  }
}

function notFound() {
  return NextResponse.json({ error: "not_found" }, { status: 404 });
}

export async function GET(req: Request, { params }: { params: Promise<RouteParams> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id, campaignId, abTestId } = await params;
  try { await requireMembership(user.id, id, "campaign:write"); } catch { return NextResponse.json({ error: "forbidden" }, { status: 403 }); }
  const db = getDb();
  if (!await hasScopedTest(db, id, campaignId, abTestId)) return notFound();
  const test = await getAbTest(db, abTestId);
  const variants = await listVariants(db, abTestId);
  return NextResponse.json({ test, variants });
}

export async function PATCH(req: Request, { params }: { params: Promise<RouteParams> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id, campaignId, abTestId } = await params;
  try { await requireMembership(user.id, id, "campaign:write"); } catch { return NextResponse.json({ error: "forbidden" }, { status: 403 }); }
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  }
  const db = getDb();
  if (!await hasScopedTest(db, id, campaignId, abTestId)) return notFound();
  const scope = { workspaceId: id, campaignId, testId: abTestId };
  try {
    if (Object.hasOwn(body, "action")) {
      if (body.action !== "declare_winner" || typeof body.variantId !== "string"
        || (body.metric !== undefined && typeof body.metric !== "string")
        || Object.keys(body).some((key) => !["action", "variantId", "metric"].includes(key))) {
        throw new AbTestInputError();
      }
      const test = await declareWinner(db, scope, body.variantId, body.metric);
      return NextResponse.json({ test });
    }
    const test = await updateAbTest(db, scope, body);
    return NextResponse.json({ test });
  } catch (error) {
    if (error instanceof VariantNotFoundError || error instanceof AbTestNotFoundError) return notFound();
    if (error instanceof AbTestInputError) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
    throw error;
  }
}

export async function POST(req: Request, { params }: { params: Promise<RouteParams> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id, campaignId, abTestId } = await params;
  try { await requireMembership(user.id, id, "campaign:write"); } catch { return NextResponse.json({ error: "forbidden" }, { status: 403 }); }
  const body = (await req.json().catch(() => ({}))) as { name?: string; destination?: string; weight?: number };
  if (!body?.name || !body?.destination) return NextResponse.json({ error: "name and destination required" }, { status: 400 });
  const db = getDb();
  if (!await hasScopedTest(db, id, campaignId, abTestId)) return notFound();
  const variant = await createVariant(db, abTestId, body.name, body.destination, body.weight ?? 50);
  return NextResponse.json({ variant }, { status: 201 });
}

export async function DELETE(req: Request, { params }: { params: Promise<RouteParams> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id, campaignId, abTestId } = await params;
  try { await requireMembership(user.id, id, "campaign:write"); } catch { return NextResponse.json({ error: "forbidden" }, { status: 403 }); }
  const db = getDb();
  if (!await hasScopedTest(db, id, campaignId, abTestId)) return notFound();
  await deleteAbTest(db, abTestId);
  return NextResponse.json({ ok: true });
}
