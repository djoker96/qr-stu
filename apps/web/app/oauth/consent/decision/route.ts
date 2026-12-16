import { z } from "zod";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { appOrigin } from "@/lib/urls.ts";
import { canReadWorkspace } from "@/lib/agent-oauth/access.ts";
import { authorizationCallback, clientName, noStore, oauthError, oauthForm, secretString } from "@/lib/agent-oauth/protocol.ts";
import { createAuthorizationCode, getConsentRequest } from "@/lib/agent-oauth/transactions.ts";

export async function POST(request: Request) {
  if (request.headers.get("origin") !== appOrigin()) return oauthError("access_denied", 403);
  const form = await oauthForm(request);
  const id = secretString.safeParse(form?.get("request"));
  const decision = form?.get("decision");
  if (!id.success || (decision !== "allow" && decision !== "deny")) return oauthError("invalid_request");

  try {
    const user = await getCurrentUser();
    if (!user?.emailVerifiedAt) return oauthError("access_denied", 403);
    const pending = await getConsentRequest(id.data);
    const grant = pending?.data;
    if (!pending || !grant || grant.userId !== user.id || grant.sessionId !== user.sessionId ||
        !clientName(grant.clientId, grant.redirectUri)) return oauthError("access_denied", 403);
    if (decision === "deny") {
      if (!await pending.consume()) return oauthError("invalid_request");
      return Response.json({ redirect_uri: authorizationCallback(grant.redirectUri, grant.state, { error: "access_denied" }).href }, { headers: noStore });
    }

    const workspace = z.uuid().safeParse(form?.get("workspace_id"));
    if (!workspace.success) return oauthError("invalid_request");
    if (!await canReadWorkspace(user.id, user.sessionId, workspace.data)) return oauthError("access_denied", 403);
    if (!await pending.consume()) return oauthError("invalid_request");
    const { userId, sessionId, clientId, redirectUri, challenge } = grant;
    const code = await createAuthorizationCode({ userId, sessionId, clientId, redirectUri, challenge, workspaceId: workspace.data });
    return Response.json({ redirect_uri: authorizationCallback(redirectUri, grant.state, { code }).href }, { headers: noStore });
  } catch {
    console.error("agent_oauth.consent_unavailable");
    return oauthError("temporarily_unavailable", 503);
  }
}
