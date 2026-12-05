import { negotiateLocale } from "@/i18n/config.ts";
import { findPublicPages } from "@/lib/agent-search.ts";
import { MARKDOWN_CONTENT_TYPE, PUBLIC_CONTENT_SIGNAL } from "@/lib/discovery-paths.ts";
import { siteOrigin } from "@/lib/urls.ts";

const headers = {
  "Content-Type": MARKDOWN_CONTENT_TYPE,
  "Content-Signal": PUBLIC_CONTENT_SIGNAL,
  "Cache-Control": "no-store",
  Vary: "Accept-Language",
};

function markdownText(value: string) {
  return value.replace(/[\s\p{C}]+/gu, " ").trim().replace(/[&<>"\\`*_{}\[\]()#!|]/g, "\\$&");
}

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (!query || query.length > 240 || !/[\p{L}\p{N}]/u.test(query)) {
    return new Response("Provide a search query of 1–240 characters in the `q` parameter.\n", { status: 400, headers });
  }

  const matches = await findPublicPages(query, negotiateLocale(request.headers.get("accept-language")));
  const origin = siteOrigin();
  const results = matches.map(({ title, path, excerpt }) =>
    `## [${markdownText(title)}](${origin}${path})\n\n${markdownText(excerpt)}`,
  );
  return new Response(
    [`# Search results for: "${markdownText(query)}"`, ...(results.length ? results : ["No matching public pages."])].join("\n\n") + "\n",
    { headers },
  );
}
