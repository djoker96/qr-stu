import { authorizationMetadata } from "@/lib/agent-oauth/protocol.ts";

export function GET() {
  return Response.json(authorizationMetadata(), { headers: { "Cache-Control": "public, max-age=300", "Access-Control-Allow-Origin": "*" } });
}
