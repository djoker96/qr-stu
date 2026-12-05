import { API_GUIDES_PATH } from "@/lib/discovery-paths.ts";
import { siteOrigin } from "@/lib/urls.ts";

export function GET() {
  return Response.json({
    openapi: "3.1.0",
    info: { title: "QR-Stu Public Guides API", version: "1.0.0" },
    servers: [{ url: siteOrigin() }],
    paths: {
      [API_GUIDES_PATH]: {
        get: {
          operationId: "listQrGuides",
          summary: "List published QR-Stu guides",
          parameters: [{
            in: "query", name: "locale", schema: { type: "string", enum: ["en", "vi"], default: "en" },
          }],
          responses: {
            "200": {
              description: "Public guide titles, descriptions and links",
              content: { "application/json": { schema: {
                type: "object",
                required: ["locale", "guides"],
                properties: {
                  locale: { type: "string", enum: ["en", "vi"] },
                  guides: { type: "array", items: {
                    type: "object",
                    required: ["title", "description", "url"],
                    properties: {
                      title: { type: "string" }, description: { type: "string" }, url: { type: "string", format: "uri" },
                    },
                  } },
                },
              } } },
            },
            "400": { description: "Unsupported locale" },
          },
        },
      },
    },
  }, { headers: { "Content-Type": "application/vnd.oai.openapi+json", "Access-Control-Allow-Origin": "*" } });
}
