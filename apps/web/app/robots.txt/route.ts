import { marketingUrl } from "@/lib/seo.ts";
import { PUBLIC_CONTENT_SIGNAL } from "@/lib/discovery-paths.ts";

export function GET() {
  return new Response([
    "User-Agent: *",
    "Allow: /",
    `Content-Signal: ${PUBLIC_CONTENT_SIGNAL}`,
    "",
    "User-Agent: Applebot-Extended",
    "User-Agent: Bytespider",
    "User-Agent: CCBot",
    "User-Agent: ClaudeBot",
    "User-Agent: Google-Extended",
    "User-Agent: GPTBot",
    "Disallow: /",
    "",
    `Sitemap: ${marketingUrl("/sitemap.xml")}`,
    "",
  ].join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
