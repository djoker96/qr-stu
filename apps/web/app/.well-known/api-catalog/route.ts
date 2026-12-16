import { OAUTH_DOC_PATH, OAUTH_QR_PATH } from "@/lib/agent-oauth/paths.ts";
import { API_DOC_PATH, API_GUIDES_PATH, OPENAPI_PATH } from "@/lib/discovery-paths.ts";
import { siteOrigin } from "@/lib/urls.ts";

export function GET() {
  const origin = siteOrigin();
  return Response.json({
    linkset: [{
      anchor: origin + API_GUIDES_PATH,
      "service-desc": [{ href: origin + OPENAPI_PATH, type: "application/vnd.oai.openapi+json" }],
      "service-doc": [{ href: origin + API_DOC_PATH, type: "text/markdown" }],
      status: [{ href: `${origin}/api/health`, type: "application/json" }],
    }, {
      anchor: origin + OAUTH_QR_PATH,
      "service-desc": [{ href: origin + OPENAPI_PATH, type: "application/vnd.oai.openapi+json" }],
      "service-doc": [{ href: origin + OAUTH_DOC_PATH, type: "text/markdown" }],
    }],
  }, { headers: { "Content-Type": "application/linkset+json" } });
}
