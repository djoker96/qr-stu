import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { listSsoProviders, createSsoProvider } from "@qr/auth";
import { recordAudit } from "@qr/workspace";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";
import { ssoErrorStatus } from "@/lib/sso/deps.ts";
import { featureGate } from "@/lib/plan-guard.ts";

export const runtime = "nodejs";

/**
 * GET /api/workspaces/:id/sso — list SSO providers
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { id } = await params;
  try {
    await requireMembership(user.id, id, "workspace:rename");
  } catch {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  try {
    const db = getDb();
    const providers = await listSsoProviders(db, id);
    // Mask secrets
    const masked = providers.map((p) => ({
      ...p,
      clientSecret: p.clientSecret.slice(0, 8) + "••••••••",
    }));
    return NextResponse.json({ providers: masked });
  } catch (e) {
    const m = ssoErrorStatus(e);
    if (m) return NextResponse.json({ error: m.error }, { status: m.status });
    throw e;
  }
}

/**
 * POST /api/workspaces/:id/sso — create SSO provider
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { id } = await params;
  try {
    await requireMembership(user.id, id, "workspace:rename");
  } catch {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const denied = await featureGate(id, "integrations");
  if (denied) return denied;

  const body = (await req.json().catch(() => ({}))) as {
    providerType?: string;
    label?: string;
    issuer?: string;
    clientId?: string;
    clientSecret?: string;
    scopes?: string;
    domains?: string[];
  };

  if (!body.label || !body.issuer || !body.clientId || !body.clientSecret) {
    return NextResponse.json({ error: "label, issuer, clientId, clientSecret required" }, { status: 400 });
  }

  if (body.providerType !== "oidc" && body.providerType !== "saml") {
    return NextResponse.json({ error: "providerType must be 'oidc' or 'saml'" }, { status: 400 });
  }

  try {
    const db = getDb();
    const provider = await createSsoProvider(db, id, {
      providerType: body.providerType,
      label: body.label.trim(),
      issuer: body.issuer.trim(),
      clientId: body.clientId.trim(),
      clientSecret: body.clientSecret,
      scopes: body.scopes,
      domains: body.domains,
    });
    recordAudit(db, { workspaceId: id, actorUserId: user.id, action: "sso:create", targetType: "sso", targetId: provider.id, metadata: { label: provider.label, providerType: provider.providerType } }).catch(() => {});
    return NextResponse.json({ provider }, { status: 201 });
  } catch (e) {
    const m = ssoErrorStatus(e);
    if (m) return NextResponse.json({ error: m.error }, { status: m.status });
    throw e;
  }
}
