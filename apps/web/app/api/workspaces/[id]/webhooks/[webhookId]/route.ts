import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import {
  getWebhookEndpoint,
  updateWebhookEndpoint,
  deleteWebhookEndpoint,
  testWebhookEndpoint,
  rotateWebhookSecret,
  listWebhookDeliveries,
} from "@qr/qr-core";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";
import { webhookErrorStatus } from "@/lib/webhook/deps.ts";

export const runtime = "nodejs";

/**
 * GET /api/workspaces/:id/webhooks/:webhookId
 *
 * Get webhook endpoint details + recent deliveries.
 * Query: ?deliveries=1 to include delivery log.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string; webhookId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { id, webhookId } = await params;
  try {
    await requireMembership(user.id, id, "qr:write");
  } catch {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  try {
    const db = getDb();
    const endpoint = await getWebhookEndpoint(db, id, webhookId);
    const url = new URL(req.url);
    const includeDeliveries = url.searchParams.get("deliveries") === "1";
    const deliveries = includeDeliveries ? await listWebhookDeliveries(db, webhookId, 20) : [];

    return NextResponse.json({
      endpoint: {
        ...endpoint,
        secret: endpoint.secret.slice(0, 12) + "••••••••",
      },
      deliveries,
    });
  } catch (e) {
    const m = webhookErrorStatus(e);
    if (m) return NextResponse.json({ error: m.error }, { status: m.status });
    throw e;
  }
}

/**
 * PATCH /api/workspaces/:id/webhooks/:webhookId
 *
 * Update a webhook endpoint.
 * Body: { name?, url?, events?, status? }
 */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string; webhookId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { id, webhookId } = await params;
  try {
    await requireMembership(user.id, id, "qr:write");
  } catch {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    name?: string;
    url?: string;
    events?: string[];
    status?: "active" | "paused";
  };

  try {
    const db = getDb();
    const endpoint = await updateWebhookEndpoint(db, id, webhookId, {
      name: body.name?.trim(),
      url: body.url?.trim(),
      events: body.events,
      status: body.status,
    });
    return NextResponse.json({ endpoint });
  } catch (e) {
    const m = webhookErrorStatus(e);
    if (m) return NextResponse.json({ error: m.error }, { status: m.status });
    throw e;
  }
}

/**
 * DELETE /api/workspaces/:id/webhooks/:webhookId
 *
 * Delete a webhook endpoint.
 */
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string; webhookId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { id, webhookId } = await params;
  try {
    await requireMembership(user.id, id, "qr:write");
  } catch {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  try {
    const db = getDb();
    await deleteWebhookEndpoint(db, id, webhookId);
    return NextResponse.json({ ok: true });
  } catch (e) {
    const m = webhookErrorStatus(e);
    if (m) return NextResponse.json({ error: m.error }, { status: m.status });
    throw e;
  }
}

/**
 * POST /api/workspaces/:id/webhooks/:webhookId
 *
 * Actions via query param:
 *   ?action=test    — send test webhook
 *   ?action=rotate  — rotate signing secret
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string; webhookId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { id, webhookId } = await params;
  try {
    await requireMembership(user.id, id, "qr:write");
  } catch {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const url = new URL(req.url);
  const action = url.searchParams.get("action");

  try {
    const db = getDb();

    if (action === "test") {
      const delivery = await testWebhookEndpoint(db, id, webhookId);
      return NextResponse.json({ delivery });
    }

    if (action === "rotate") {
      const newSecret = await rotateWebhookSecret(db, id, webhookId);
      return NextResponse.json({ secret: newSecret });
    }

    return NextResponse.json({ error: "unknown action, use ?action=test or ?action=rotate" }, { status: 400 });
  } catch (e) {
    const m = webhookErrorStatus(e);
    if (m) return NextResponse.json({ error: m.error }, { status: m.status });
    throw e;
  }
}
