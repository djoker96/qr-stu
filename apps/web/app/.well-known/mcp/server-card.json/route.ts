import { mcpEndpoint, MCP_SERVER } from "@/lib/public-mcp.ts";

export function GET() {
  return Response.json({
    serverInfo: MCP_SERVER,
    transport: { type: "streamable-http", endpoint: mcpEndpoint() },
    capabilities: { tools: {} },
  });
}
