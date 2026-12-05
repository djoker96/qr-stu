import { AGENT_SEARCH_DOC_PATH, AGENT_SEARCH_PATH } from "./discovery-paths.ts";
import { siteOrigin } from "./urls.ts";

export function agentSearchMetadata() {
  const origin = siteOrigin();
  return {
    endpoint: `${origin}${AGENT_SEARCH_PATH}?q={query}`,
    instructions: "Search public QR STUDIO pages with keywords or a question. Results include Markdown excerpts and source links.",
    method: "GET",
    documentation: origin + AGENT_SEARCH_DOC_PATH,
  };
}
