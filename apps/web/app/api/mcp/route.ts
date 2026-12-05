import { createMcpHandler, McpServer, originValidationResponse } from "@modelcontextprotocol/server";
import { z } from "zod";
import { GUIDE_TOOL } from "@/lib/discovery-paths.ts";
import { listPublicGuides } from "@/lib/public-guides.ts";
import { MCP_SERVER } from "@/lib/public-mcp.ts";
import { requestOrigin } from "@/lib/urls.ts";

const handler = createMcpHandler(() => {
  const server = new McpServer(MCP_SERVER);
  server.registerTool(GUIDE_TOOL.name, {
    description: GUIDE_TOOL.description,
    inputSchema: { locale: z.enum(["en", "vi"]).optional() },
    annotations: { readOnlyHint: true, openWorldHint: false },
  }, ({ locale = "en" }) => {
    const data = listPublicGuides(locale);
    return { content: [{ type: "text", text: JSON.stringify(data) }], structuredContent: data };
  });
  return server;
}, { maxRequestBodySize: 16 * 1024, maxSubscriptions: 0 });

export function POST(request: Request) {
  return originValidationResponse(request, [requestOrigin(request)]) ?? handler.fetch(request);
}
