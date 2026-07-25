import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { createConnection, listConnections, type IntegrationProvider } from "@qr/qr-core";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";
import { integrationErrorStatus } from "@/lib/integration/deps.ts";
import { featureGate } from "@/lib/plan-guard.ts";

export const runtime = "nodejs";

const VALID_PROVIDERS = ["gsheets", "slack", "discord", "zapier"] as const satisfies readonly IntegrationProvider[];

function isIntegrationProvider(value: string): value is IntegrationProvider {
  return VALID_PROVIDERS.some((provider) => provider === value);
}

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  try { await requireMembership(user.id, id, "qr:write"); }
  catch { return NextResponse.json({ error: "forbidden" }, { status: 403 }); }

  try {
    const db = getDb();
    const connections = await listConnections(db, id);
    // Mask tokens in config
    const masked = connections.map((c) => ({
      ...c,
      config: { ...c.config, accessToken: c.config.accessToken ? "[REDACTED]" : undefined, refreshToken: c.config.refreshToken ? "[REDACTED]" : undefined },
    }));
    return NextResponse.json({ connections: masked });
  } catch (e) {
    const m = integrationErrorStatus(e);
    if (m) return NextResponse.json({ error: m.error }, { status: m.status });
    throw e;
  }
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  try { await requireMembership(user.id, id, "qr:write"); }
  catch { return NextResponse.json({ error: "forbidden" }, { status: 403 }); }

  const denied = await featureGate(id, "integrations");
  if (denied) return denied;

  const body = (await req.json().catch(() => ({}))) as {
    provider?: string; label?: string; webhookUrl?: string;
  };

  if (!body.provider || !body.label) {
    return NextResponse.json({ error: "provider and label required" }, { status: 400 });
  }
  if (!isIntegrationProvider(body.provider)) {
    return NextResponse.json({ error: `provider must be: ${VALID_PROVIDERS.join(", ")}` }, { status: 400 });
  }

  const config: Record<string, unknown> = {};
  if (body.webhookUrl) config.webhookUrl = body.webhookUrl;

  try {
    const db = getDb();
    const conn = await createConnection(db, id, body.provider, body.label.trim(), config);
    return NextResponse.json({ connection: conn }, { status: 201 });
  } catch (e) {
    const m = integrationErrorStatus(e);
    if (m) return NextResponse.json({ error: m.error }, { status: m.status });
    throw e;
  }
}
