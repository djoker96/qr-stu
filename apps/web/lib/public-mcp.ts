import { MCP_PATH } from "./discovery-paths.ts";
import { siteOrigin } from "./urls.ts";

export const MCP_SERVER = { name: "com.qr-stu/guides", version: "1.0.0" };

export function mcpEndpoint() {
  return siteOrigin() + MCP_PATH;
}
