import { createHash } from "node:crypto";
import { expect, test } from "@playwright/test";
import { parse } from "node-html-parser";

test("homepage advertises a working API catalog and publishes content signals", async ({ request }) => {
  for (const path of ["/", "/en"]) {
    const home = await request.get(path);
    expect(home.ok()).toBeTruthy();
    expect(home.headers()["content-type"]).toContain("text/html");
    expect(home.headers().link).toContain('</.well-known/api-catalog>; rel="api-catalog"');
    expect(home.headers().link).toContain('</docs/api.md>; rel="service-doc"');
    expect(home.headers()["content-signal"]).toBe("ai-train=no, search=yes, ai-input=yes");
  }
  const catalog = await request.get("/.well-known/api-catalog");
  expect(catalog.headers()["content-type"]).toBe("application/linkset+json");
  const { linkset: [api] } = await catalog.json();
  const guides = await request.get(`${new URL(api.anchor).pathname}?locale=vi`);
  expect(guides.ok()).toBeTruthy();
  const data = await guides.json();
  expect(data.locale).toBe("vi");
  expect(data.guides).toContainEqual(expect.objectContaining({ title: expect.any(String), url: expect.stringContaining("/guides/") }));
  expect((await request.get("/api/guides?locale=fr")).status()).toBe(400);
  const spec = await request.get(new URL(api["service-desc"][0].href).pathname);
  expect((await spec.json()).paths["/api/guides"].get.operationId).toBe("listQrGuides");
  const docs = await request.get(new URL(api["service-doc"][0].href).pathname);
  expect(docs.headers()["content-type"]).toContain("text/markdown");
  expect(new URL(api.status[0].href).pathname).toBe("/api/health");
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("User-Agent: *\nAllow: /\nContent-Signal: ai-train=no, search=yes, ai-input=yes");
  expect(robots).toMatch(/User-Agent: ClaudeBot\nUser-Agent: Google-Extended\nUser-Agent: GPTBot\nDisallow: \/\n/);
});

test("agent manifests resolve and the MCP server runs the advertised tool", async ({ request }) => {
  const index = await request.get("/.well-known/agent-skills/index.json");
  const { skills: [skill] } = await index.json();
  const artifact = await request.get(skill.url);
  expect(artifact.ok()).toBeTruthy();
  expect(`sha256:${createHash("sha256").update(await artifact.body()).digest("hex")}`).toBe(skill.digest);

  const manifest = await request.get("/.well-known/ai-catalog.json");
  expect(manifest.headers()["access-control-allow-origin"]).toBe("*");
  const { entries } = await manifest.json();
  const mcpEntry = entries.find((entry: { type: string }) => entry.type === "application/mcp-server-card+json");
  const cardResponse = await request.get(new URL(mcpEntry.url).pathname);
  expect(cardResponse.headers()["content-type"]).toBe(mcpEntry.type);
  const card = await cardResponse.json();
  const wellKnownCard = await (await request.get("/.well-known/mcp/server-card.json")).json();
  expect(card.remotes[0].url).toBe(wellKnownCard.transport.endpoint);
  const endpoint = new URL(wellKnownCard.transport.endpoint).pathname;
  const call = async (method: string, params: object = {}) => {
    const response = await request.post(endpoint, {
      headers: { accept: "application/json, text/event-stream", "mcp-protocol-version": "2025-11-25" },
      data: { jsonrpc: "2.0", id: 1, method, params },
    });
    expect(response.ok()).toBeTruthy();
    const body = await response.text();
    const event = body.split("\n").find((line) => line.startsWith("data: "));
    return JSON.parse(event ? event.slice(6) : body);
  };
  const init = await call("initialize", { protocolVersion: "2025-11-25", capabilities: {}, clientInfo: { name: "Test", version: "1" } });
  expect(init.result.serverInfo).toMatchObject(wellKnownCard.serverInfo);
  const listed = await call("tools/list");
  expect(listed.result.tools.map((tool: { name: string }) => tool.name)).toContain("list_qr_guides");
  const executed = await call("tools/call", { name: "list_qr_guides", arguments: { locale: "vi" } });
  expect(executed.result.structuredContent).toMatchObject({ locale: "vi", guides: expect.any(Array) });
});

test("homepage registers a working WebMCP tool", async ({ page }) => {
  await page.addInitScript(() => {
    const tools: Array<{ name: string; execute(input: object): Promise<unknown> }> = [];
    Object.defineProperty(document, "modelContext", { value: {
      registerTool(tool: typeof tools[number], { signal }: { signal: AbortSignal }) {
        tools.push(tool);
        signal.addEventListener("abort", () => tools.splice(tools.indexOf(tool), 1), { once: true });
      },
    } });
    Object.assign(window, { webMcpTools: tools });
  });
  await page.goto("/");
  const registered = await page.evaluateHandle(() => (window as unknown as { webMcpTools: Array<{
    name: string; execute(input: object): Promise<{ content: Array<{ text: string }> }>;
  }> }).webMcpTools);
  await expect.poll(() => registered.evaluate((items) => items.map((item) => item.name))).toContain("list_qr_guides");
  const result = await registered.evaluate(async (items) => (await items[0]!.execute({ locale: "en" })).content[0]!.text);
  expect(JSON.parse(result)).toMatchObject({ locale: "en", guides: expect.any(Array) });
});

test("marketing pages negotiate Markdown while browsers still receive HTML", async ({ request }) => {
  const markdown = { accept: "text/markdown" };
  const home = await request.get("/", { headers: markdown });
  expect(home.status(), await home.text()).toBe(200);
  expect(home.headers()["content-type"]).toContain("text/markdown");
  expect(home.headers()["content-language"]).toBe("vi");
  expect((home.headers().vary ?? "").toLowerCase().split(",").map((value) => value.trim())).toContain("accept");
  expect(home.headers()["cache-control"]).toContain("no-store");
  expect(home.headers().link).toContain('rel="api-catalog"');
  expect(home.headers()["content-signal"]).toContain("ai-train=no");
  const homeMarkdown = await home.text();
  expect(homeMarkdown).not.toContain("<script");

  const guide = await request.get("/en/guides/change-qr-code-destination", {
    headers: { accept: "text/markdown; charset=utf-8, text/html;q=0.5" },
  });
  expect(guide.ok()).toBeTruthy();
  expect(guide.headers()["content-type"]).toContain("text/markdown");
  expect(guide.headers()["content-language"]).toBe("en");
  const guideMarkdown = await guide.text();
  expect(guideMarkdown).toContain("# Change a QR destination after printing");
  expect(guideMarkdown).toMatch(/\(https?:\/\/[^)]+\/en\/dynamic-qr-code\)/);
  expect(guideMarkdown).toContain("1. Sign in and open the workspace");

  const head = await request.head("/", { headers: markdown });
  expect(head.headers()["content-type"]).toContain("text/markdown");
  expect(await head.body()).toHaveLength(0);

  for (const accept of ["*/*", "text/*", "text/markdown;q=0, */*", "text/html;q=1, text/markdown;q=0.5"]) {
    const browser = await request.get("/", { headers: { accept } });
    expect(browser.headers()["content-type"]).toContain("text/html");
    expect(browser.headers()["cache-control"]).toContain("no-store");
    const heading = parse(await browser.text()).querySelector("main h1")?.textContent.trim();
    expect(heading).toBeTruthy();
    expect(homeMarkdown).toContain(`# ${heading}`);
  }
  const unsupportedLocale = await request.get("/fr/privacy", { headers: markdown, maxRedirects: 0 });
  expect(unsupportedLocale.status()).toBe(308);
  expect(unsupportedLocale.headers().location).toMatch(/\/en\/privacy$/);
  expect((await request.get("/blog/event-check-in-qr-code", { headers: markdown })).status()).toBe(404);
});

test("agents discover search on marketing pages and retrieve relevant Markdown results", async ({ page, request }) => {
  await page.goto("/");
  const metadata: Record<string, string> = {};
  for (const key of ["endpoint", "instructions", "method", "documentation"]) {
    const meta = page.locator(`head meta[name="agent:${key}"]`);
    await expect(meta).toHaveAttribute("content", /\S/);
    metadata[key] = (await meta.getAttribute("content"))!;
  }
  expect(metadata.endpoint).toMatch(/\/.well-known\/search\?q=\{query\}$/);
  expect(metadata.method).toBe("GET");
  expect((await request.get(new URL(metadata.documentation!).pathname)).status()).toBe(200);

  const guide = await request.get("/en/guides/change-qr-code-destination", { headers: { accept: "text/markdown" } });
  const frontMatter = (await guide.text()).split("---\n")[1];
  expect(frontMatter?.startsWith("agent:\n")).toBeTruthy();
  for (const [key, value] of Object.entries(metadata)) expect(frontMatter).toContain(`  ${key}: ${JSON.stringify(value)}\n`);

  const searchPath = new URL(metadata.endpoint!).pathname;
  const example = "How do I change a QR destination after printing?";
  const results = await request.get(searchPath, { params: { q: example }, headers: { "accept-language": "en" } });
  expect(results.status()).toBe(200);
  expect(results.headers()["content-type"]).toContain("text/markdown");
  const body = await results.text();
  expect(body.startsWith(`# Search results for: "${example}"\n`)).toBeTruthy();
  expect(body.match(/^## \[.*$/m)?.[0]).toContain("/en/guides/change-qr-code-destination)");
  expect(body).toContain("Only a dynamic QR");

  const vietnamese = await request.get(searchPath, { params: { q: "doi duong dan QR sau khi in" } });
  expect((await vietnamese.text()).match(/^## \[.*$/m)?.[0]).toContain("/guides/change-qr-code-destination)");
  const legal = await request.get(searchPath, { params: { q: "refundable" }, headers: { "accept-language": "en" } });
  expect(await legal.text()).toContain("/en/terms)");
  expect((await request.get(searchPath, { params: { q: "   " } })).status()).toBe(400);
  expect((await request.get(searchPath, { params: { q: "a".repeat(241) } })).status()).toBe(400);
  const empty = await request.get(searchPath, { params: { q: "qxvzw52091" } });
  expect(await empty.text()).toContain("No matching public pages.");
  const escaped = await request.get(searchPath, { params: { q: "qxvzw52091\n# <script>" } });
  expect(await escaped.text()).toContain('qxvzw52091 \\# \\<script\\>');
});
