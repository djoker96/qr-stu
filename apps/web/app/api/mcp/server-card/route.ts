import { mcpEndpoint, MCP_SERVER } from "@/lib/public-mcp.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET",
  "Access-Control-Allow-Headers": "Content-Type, If-None-Match",
  "Access-Control-Expose-Headers": "ETag",
};

export function GET() {
  return Response.json({
    $schema: "https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json",
    ...MCP_SERVER,
    title: "QR-Stu Guides",
    description: "Read public QR-Stu guides in English or Vietnamese.",
    remotes: [{ type: "streamable-http", url: mcpEndpoint() }],
  }, { headers: { ...corsHeaders, "Content-Type": "application/mcp-server-card+json" } });
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: corsHeaders });
}
