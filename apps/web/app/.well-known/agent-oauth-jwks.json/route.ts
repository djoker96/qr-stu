import { oauthError } from "@/lib/agent-oauth/protocol.ts";
import { publicJwks } from "@/lib/agent-oauth/tokens.ts";

export async function GET() {
  try {
    return Response.json(await publicJwks(), { headers: { "Cache-Control": "public, max-age=60", "Access-Control-Allow-Origin": "*" } });
  } catch {
    console.error("agent_oauth.jwks_unavailable");
    return oauthError("temporarily_unavailable", 503);
  }
}
