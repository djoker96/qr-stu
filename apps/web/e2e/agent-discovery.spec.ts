import { createHash } from "node:crypto";
import { expect, test } from "@playwright/test";

test("homepage advertises a working API catalog and publishes content signals", async ({ request }) => {
  for (const path of ["/", "/en"]) {
    const home = await request.get(path);
    expect(home.ok()).toBeTruthy();
    expect(home.headers()["content-type"]).toContain("text/html");
    expect(home.headers().link).toContain('</.well-known/api-catalog>; rel="api-catalog"');
    expect(home.headers().link).toContain('</docs/api.md>; rel="service-doc"');
    expect(home.headers()["content-signal"]).toBe("ai-train=no, search=yes, ai-input=no");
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
  expect(await (await request.get("/robots.txt")).text()).toContain("Content-Signal: ai-train=no, search=yes, ai-input=no");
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
