import { NodeHtmlMarkdown } from "node-html-markdown";
import { parse } from "node-html-parser";
import type { Locale } from "../i18n/config.ts";
import { agentSearchMetadata } from "./agent-search-metadata.ts";
import { MARKDOWN_CONTENT_TYPE } from "./discovery-paths.ts";

function markdownHeaders(locale: Locale): HeadersInit {
  return {
    "Content-Type": MARKDOWN_CONTENT_TYPE,
    Vary: "Accept",
    "Content-Language": locale,
  };
}

function convertPage(html: string, canonical: URL): string {
  const main = parse(html).querySelector("main");
  if (!main) throw new Error("Marketing page is missing its main content");

  for (const element of main.querySelectorAll("script, style, noscript, template, svg, form, [aria-hidden='true'], [data-markdown-exclude]")) {
    element.remove();
  }
  for (const element of main.querySelectorAll("a + a, label + label")) element.insertAdjacentHTML("beforebegin", " ");
  for (const element of main.querySelectorAll("a[href], img[src]")) {
    const attribute = element.tagName === "A" ? "href" : "src";
    const resolved = URL.parse(element.getAttribute(attribute) ?? "", canonical);
    if (resolved && ["https:", "http:", "mailto:", "tel:"].includes(resolved.protocol)) {
      element.setAttribute(attribute, resolved.href);
    } else {
      element.removeAttribute(attribute);
    }
  }

  const markdown = NodeHtmlMarkdown.translate(main.innerHTML).trim();
  if (!markdown) throw new Error("Marketing page produced empty Markdown");
  const entries = Object.entries(agentSearchMetadata()).map(([key, value]) => `  ${key}: ${JSON.stringify(value)}`);
  return `---\nagent:\n${entries.join("\n")}\n---\n\n${markdown}\n`;
}

export async function marketingMarkdown(canonical: URL, locale: Locale, method: string) {
  const headers = markdownHeaders(locale);
  if (method === "HEAD") return new Response(null, { headers });

  try {
    // Re-render the public page without the incoming cookies, headers, or query string.
    const origin = new URL(canonical.pathname, `http://127.0.0.1:${process.env.PORT ?? "4000"}`);
    const html = await fetch(origin.href, {
      headers: { Accept: "text/html", Host: canonical.host },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });
    if (!html.ok || !html.headers.get("content-type")?.startsWith("text/html")) {
      throw new Error(`Unexpected HTML response (${html.status})`);
    }
    return new Response(convertPage(await html.text(), canonical), { headers });
  } catch (error) {
    console.error("Public Markdown conversion failed", canonical.pathname, error);
    return new Response("Markdown temporarily unavailable.\n", { status: 503, headers });
  }
}
