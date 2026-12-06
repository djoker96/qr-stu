import { siteOrigin } from "@/lib/urls.ts";
import { OAUTH_DOC_PATH, QR_LIST_SCOPE } from "@/lib/agent-oauth/paths.ts";
import { resourceUrl } from "@/lib/agent-oauth/protocol.ts";

export function GET() {
  const issuer = siteOrigin();
  return Response.json({
    resource: resourceUrl(),
    authorization_servers: [issuer],
    scopes_supported: [QR_LIST_SCOPE],
    bearer_methods_supported: ["header"],
    resource_documentation: issuer + OAUTH_DOC_PATH,
  }, { headers: { "Cache-Control": "public, max-age=300", "Access-Control-Allow-Origin": "*" } });
}
