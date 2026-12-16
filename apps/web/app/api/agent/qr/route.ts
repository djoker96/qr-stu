import { and, eq, gt, asc } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@qr/db";
import { siteOrigin } from "@/lib/urls.ts";
import { canReadWorkspace } from "@/lib/agent-oauth/access.ts";
import { OAUTH_RESOURCE_METADATA_PATH, QR_LIST_SCOPE } from "@/lib/agent-oauth/paths.ts";
import { noStore, oauthError } from "@/lib/agent-oauth/protocol.ts";
import { rateLimit } from "@/lib/agent-oauth/rate.ts";
import { readAccessToken } from "@/lib/agent-oauth/tokens.ts";

function unauthorized(invalid: boolean) {
  const metadata = siteOrigin() + OAUTH_RESOURCE_METADATA_PATH;
  const error = invalid ? ', error="invalid_token"' : "";
  return oauthError(invalid ? "invalid_token" : "unauthorized", 401, {
    "WWW-Authenticate": `Bearer resource_metadata="${metadata}", scope="${QR_LIST_SCOPE}"${error}`,
  });
}

export async function GET(request: Request) {
  const authorization = request.headers.get("authorization");
  const token = authorization?.match(/^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/i)?.[1];
  if (!token || token.length > 2048) return unauthorized(authorization !== null);

  try {
    const grant = await readAccessToken(token);
    if (!grant || !await canReadWorkspace(grant.sub, grant.sid, grant.workspace_id)) return unauthorized(true);
    const limited = await rateLimit(request, "qr", 120, grant.sub);
    if (limited) return limited;
    const params = new URL(request.url).searchParams;
    const cursor = params.get("cursor");
    if ([...params.keys()].some((name) => name !== "cursor") || params.getAll("cursor").length > 1 ||
        (cursor !== null && !z.uuid().safeParse(cursor).success)) return oauthError("invalid_request");

    const pageSize = 50;
    const qr = schema.qrCodes;
    const rows = await getDb().select({
      id: qr.id, name: qr.name, type: qr.type, content_type: qr.contentType,
      status: qr.status, created_at: qr.createdAt, updated_at: qr.updatedAt,
    }).from(qr).where(and(eq(qr.workspaceId, grant.workspace_id), cursor ? gt(qr.id, cursor) : undefined))
      .orderBy(asc(qr.id)).limit(pageSize + 1);
    const items = rows.slice(0, pageSize);
    return Response.json({
      workspace_id: grant.workspace_id, items, next_cursor: rows.length > pageSize ? items.at(-1)?.id : null,
    }, { headers: noStore });
  } catch {
    console.error("agent_oauth.qr_list_unavailable");
    return oauthError("temporarily_unavailable", 503);
  }
}
