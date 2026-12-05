import { NodeHtmlMarkdown } from "node-html-markdown";
import { parse } from "node-html-parser";
import { DEFAULT_LOCALE, getPublicRoute, localizedPath, stripLocalePrefix, type Locale } from "@/i18n/config.ts";
import { MARKDOWN_CONTENT_TYPE } from "@/lib/discovery-paths.ts";
import { siteOrigin } from "@/lib/urls.ts";

function sourcePage(request: Request) {
  const path = request.headers.get("x-markdown-source");
  if (!path) return null;
  const page = getPublicRoute(path);
  const locale = stripLocalePrefix(path)?.locale ?? DEFAULT_LOCALE;
  if (!page?.published || page.surface !== "marketing" || !page.locales.includes(locale) || localizedPath(locale, page.pathname) !== path) {
    return null;
  }
  return { path, locale };
}

function markdownHeaders(locale: Locale): HeadersInit {
  return {
    "Content-Type": MARKDOWN_CONTENT_TYPE,
    Vary: "Accept",
    "Content-Language": locale,
    "Cache-Control": "private, no-store",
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
  return markdown + "\n";
}

export async function GET(request: Request) {
  const page = sourcePage(request);
  if (!page) return new Response(null, { status: 404 });
  const canonical = new URL(page.path, siteOrigin());

  try {
    // Re-render the public page without the incoming cookies, headers, or query string.
    const origin = new URL(page.path, `http://127.0.0.1:${process.env.PORT ?? "4000"}`);
    const html = await fetch(origin, {
      headers: { Accept: "text/html", Host: canonical.host },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });
    if (!html.ok || !html.headers.get("content-type")?.startsWith("text/html")) {
      throw new Error(`Unexpected HTML response (${html.status})`);
    }
    return new Response(convertPage(await html.text(), canonical), { headers: markdownHeaders(page.locale) });
  } catch (error) {
    console.error("Public Markdown conversion failed", page.path, error);
    return new Response("Markdown temporarily unavailable.\n", { status: 503, headers: markdownHeaders(page.locale) });
  }
}

export function HEAD(request: Request) {
  const page = sourcePage(request);
  return page
    ? new Response(null, { headers: markdownHeaders(page.locale) })
    : new Response(null, { status: 404 });
}
