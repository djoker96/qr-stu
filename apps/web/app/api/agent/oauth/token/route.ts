import { timingSafeEqual } from "node:crypto";
import { canReadWorkspace } from "@/lib/agent-oauth/access.ts";
import { QR_LIST_SCOPE } from "@/lib/agent-oauth/paths.ts";
import { clientName, noStore, oauthError, oauthForm, resourceUrl, secretString, sha256, verifierString } from "@/lib/agent-oauth/protocol.ts";
import { rateLimit } from "@/lib/agent-oauth/rate.ts";
import { issueAccessToken, TOKEN_TTL_SECONDS } from "@/lib/agent-oauth/tokens.ts";
import { getAuthorizationCode } from "@/lib/agent-oauth/transactions.ts";

export async function POST(request: Request) {
  const form = await oauthForm(request);
  if (!form?.has("grant_type")) return oauthError("invalid_request");
  if (form.get("grant_type") !== "authorization_code") return oauthError("unsupported_grant_type");
  if (request.headers.has("authorization") || form.has("client_secret")) return oauthError("invalid_client");
  const code = secretString.safeParse(form.get("code"));
  const verifier = verifierString.safeParse(form.get("code_verifier"));
  const clientId = form.get("client_id");
  const redirectUri = form.get("redirect_uri");
  if (!code.success || !verifier.success || !clientId || !redirectUri) return oauthError("invalid_request");
  if (form.has("resource") && form.get("resource") !== resourceUrl()) return oauthError("invalid_target");

  try {
    const limited = await rateLimit(request, "token", 60);
    if (limited) return limited;
    if (!clientName(clientId, redirectUri)) return oauthError("invalid_grant");
    const entry = await getAuthorizationCode(code.data);
    const grant = entry?.data;
    if (!entry || !grant || grant.clientId !== clientId || grant.redirectUri !== redirectUri ||
        !timingSafeEqual(Buffer.from(grant.challenge), Buffer.from(sha256(verifier.data)))) {
      return oauthError("invalid_grant");
    }
    if (!await entry.consume() || !await canReadWorkspace(grant.userId, grant.sessionId, grant.workspaceId)) {
      return oauthError("invalid_grant");
    }

    return Response.json({
      access_token: await issueAccessToken(grant),
      token_type: "Bearer",
      expires_in: TOKEN_TTL_SECONDS,
      scope: QR_LIST_SCOPE,
    }, { headers: noStore });
  } catch {
    console.error("agent_oauth.token_unavailable");
    return oauthError("temporarily_unavailable", 503);
  }
}
