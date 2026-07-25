import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { createWebhookEndpoint, listWebhookEndpoints } from "@qr/qr-core";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";
import { webhookErrorStatus } from "@/lib/webhook/deps.ts";
import { featureGate } from "@/lib/plan-guard.ts";

export const runtime = "nodejs";

/**
 * GET /api/workspaces/:id/webhooks
 *
 * List all webhook endpoints for the workspace.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { id } = await params;
  try {
    await requireMembership(user.id, id, "qr:write");
  } catch {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  try {
    const db = getDb();
    const endpoints = await listWebhookEndpoints(db, id);
    // Mask secrets
    const masked = endpoints.map((ep) => ({
      ...ep,
      secret: ep.secret.slice(0, 12) + "••••••••",
    }));
    return NextResponse.json({ endpoints: masked });
  } catch (e) {
    const m = webhookErrorStatus(e);
    if (m) return NextResponse.json({ error: m.error }, { status: m.status });
    throw e;
  }
}

/**
 * POST /api/workspaces/:id/webhooks
 *
 * Create a new webhook endpoint.
 * Body: { name: string, url: string, events: string[] }
 *
 * Returns the endpoint with the raw secret (shown once).
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { id } = await params;
  try {
    await requireMembership(user.id, id, "qr:write");
  } catch {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const denied = await featureGate(id, "integrations");
  if (denied) return denied;

  const body = (await req.json().catch(() => ({}))) as {
    name?: string;
    url?: string;
    events?: string[];
  };

  if (!body.name || !body.url || !Array.isArray(body.events) || body.events.length === 0) {
    return NextResponse.json({ error: "name, url, and events are required" }, { status: 400 });
  }

  try {
    const db = getDb();
    const endpoint = await createWebhookEndpoint(db, id, {
      name: body.name.trim(),
      url: body.url.trim(),
      events: body.events,
    });
    return NextResponse.json({ endpoint }, { status: 201 });
  } catch (e) {
    const m = webhookErrorStatus(e);
    if (m) return NextResponse.json({ error: m.error }, { status: m.status });
    throw e;
  }
}
