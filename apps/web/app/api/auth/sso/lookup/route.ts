import { NextResponse } from "next/server";
import { getDb, schema } from "@qr/db";
import { and, eq, arrayContains } from "drizzle-orm";

export const runtime = "nodejs";

/**
 * POST /api/auth/sso/lookup
 *
 * Public endpoint: resolve email domain → active SSO providers.
 * Returns only { id, label } to avoid leaking provider config.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { email?: string };
  const email = (body.email ?? "").trim().toLowerCase();
  const at = email.lastIndexOf("@");
  const domain = at > 0 ? email.slice(at + 1) : "";

  if (!domain || !domain.includes(".")) {
    return NextResponse.json({ providers: [] });
  }

  const db = getDb();
  const rows = await db
    .select({ id: schema.ssoProviders.id, label: schema.ssoProviders.label })
    .from(schema.ssoProviders)
    .where(
      and(
        eq(schema.ssoProviders.status, "active"),
        arrayContains(schema.ssoProviders.domains, [domain]),
      ),
    )
    .limit(5);

  return NextResponse.json({ providers: rows });
}
