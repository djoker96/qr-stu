import { OAUTH_QR_PATH, QR_LIST_SCOPE } from "@/lib/agent-oauth/paths.ts";
import { authorizationMetadata } from "@/lib/agent-oauth/protocol.ts";
import { API_GUIDES_PATH } from "@/lib/discovery-paths.ts";
import { siteOrigin } from "@/lib/urls.ts";

export function GET() {
  const auth = authorizationMetadata();
  return Response.json({
    openapi: "3.1.0",
    info: { title: "QR-Stu Agent API", version: "1.1.0" },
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
      [OAUTH_QR_PATH]: {
        get: {
          operationId: "listWorkspaceQrCodes",
          summary: "List QR codes in the workspace selected during authorization",
          security: [{ agentOAuth: [QR_LIST_SCOPE] }],
          parameters: [{ in: "query", name: "cursor", schema: { type: "string", format: "uuid" } }],
          responses: {
            "200": {
              description: "A page of QR code metadata",
              content: { "application/json": { schema: {
                type: "object",
                required: ["workspace_id", "items", "next_cursor"],
                properties: {
                  workspace_id: { type: "string", format: "uuid" },
                  next_cursor: { type: ["string", "null"], format: "uuid" },
                  items: {
                    type: "array",
                    items: {
                      type: "object",
                      required: ["id", "name", "type", "content_type", "status", "created_at", "updated_at"],
                      properties: {
                        id: { type: "string", format: "uuid" },
                        name: { type: "string" },
                        type: { type: "string", enum: ["static", "dynamic"] },
                        content_type: { type: ["string", "null"] },
                        status: { type: "string" },
                        created_at: { type: "string", format: "date-time" },
                        updated_at: { type: "string", format: "date-time" },
                      },
                    },
                  },
                },
              } } },
            },
            "400": { description: "Invalid cursor or query parameter" },
            "401": {
              description: "Missing or invalid bearer token",
              headers: { "WWW-Authenticate": { schema: { type: "string" } } },
            },
            "429": { description: "Request limit reached" },
          },
        },
      },
    },
    components: { securitySchemes: { agentOAuth: {
      type: "oauth2",
      description: "Use Authorization Code with PKCE S256. See the OAuth service documentation for client registration.",
      flows: { authorizationCode: {
        authorizationUrl: auth.authorization_endpoint,
        tokenUrl: auth.token_endpoint,
        scopes: { [QR_LIST_SCOPE]: "Read the QR code list of one selected workspace" },
      } },
    } } },
  }, { headers: { "Content-Type": "application/vnd.oai.openapi+json", "Access-Control-Allow-Origin": "*" } });
}
