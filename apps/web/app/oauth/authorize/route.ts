import { getCurrentUser } from "@/lib/auth-guard.ts";
import { appOrigin } from "@/lib/urls.ts";
import { OAUTH_AUTHORIZE_PATH, OAUTH_CONSENT_PATH, QR_LIST_SCOPE } from "@/lib/agent-oauth/paths.ts";
import {
  authorizationCallback, clientName, oauthError, redirectResponse, resourceUrl, secretString, stateString,
} from "@/lib/agent-oauth/protocol.ts";
import { rateLimit } from "@/lib/agent-oauth/rate.ts";
import { createConsentRequest } from "@/lib/agent-oauth/transactions.ts";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const params = url.searchParams;
  const clientId = params.get("client_id") ?? "";
  const redirectUri = params.get("redirect_uri") ?? "";
  if (url.search.length > 1_800 || params.getAll("client_id").length !== 1 || params.getAll("redirect_uri").length !== 1) {
    return oauthError("invalid_request");
  }

  try {
    if (!clientName(clientId, redirectUri)) return oauthError("invalid_request");
    const state = stateString.safeParse(params.get("state"));
    const replyError = (error: string) => redirectResponse(authorizationCallback(redirectUri, state.success && params.getAll("state").length === 1 ? state.data : null, { error }));
    const challenge = secretString.safeParse(params.get("code_challenge"));
    if (new Set(params.keys()).size !== [...params.keys()].length || !state.success || !challenge.success ||
        params.get("code_challenge_method") !== "S256") {
      return replyError("invalid_request");
    }
    if (params.get("response_type") !== "code") {
      return replyError(params.has("response_type") ? "unsupported_response_type" : "invalid_request");
    }
    if (params.has("response_mode") && params.get("response_mode") !== "query") return replyError("invalid_request");
    if (params.get("scope") !== QR_LIST_SCOPE) return replyError("invalid_scope");
    if (params.has("resource") && params.get("resource") !== resourceUrl()) return replyError("invalid_target");

    const user = await getCurrentUser();
    if (!user) {
      const login = new URL("/login", appOrigin());
      login.searchParams.set("next", OAUTH_AUTHORIZE_PATH + url.search);
      return redirectResponse(login);
    }
    if (!user.emailVerifiedAt) return replyError("access_denied");
    const limited = await rateLimit(request, "authorize", 30, user.id);
    if (limited) return limited;
    const consent = new URL(OAUTH_CONSENT_PATH, appOrigin());
    consent.searchParams.set("request", await createConsentRequest({
      userId: user.id, sessionId: user.sessionId, clientId, redirectUri, state: state.data, challenge: challenge.data,
    }));
    return redirectResponse(consent);
  } catch {
    console.error("agent_oauth.authorization_unavailable");
    return oauthError("temporarily_unavailable", 503);
  }
}

export function HEAD() {
  return new Response(null, { status: 405, headers: { Allow: "GET" } });
}
