import { MCP_CARD_PATH, OPENAPI_PATH } from "@/lib/discovery-paths.ts";
import { siteOrigin } from "@/lib/urls.ts";

export function GET() {
  const origin = siteOrigin();
  const domain = new URL(origin).hostname;
  return Response.json({
    specVersion: "1.0",
    host: { displayName: "QR-Stu", identifier: domain },
    entries: [
      {
        identifier: `urn:air:${domain}:guides:mcp-server`,
        displayName: "QR-Stu Guides MCP Server",
        type: "application/mcp-server-card+json",
        url: origin + MCP_CARD_PATH,
        representativeQueries: ["How do I update a printed QR code's destination?", "Where are the QR-Stu guides in Vietnamese?"],
      },
      {
        identifier: `urn:air:${domain}:guides:http-api`,
        displayName: "QR-Stu Public Guides API",
        type: "application/vnd.oai.openapi+json",
        url: origin + OPENAPI_PATH,
        representativeQueries: ["List QR-Stu guides in English", "Get links to QR code scan tracking guides"],
      },
    ],
  }, { headers: { "Access-Control-Allow-Origin": "*" } });
}
