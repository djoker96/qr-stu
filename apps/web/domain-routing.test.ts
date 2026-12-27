import { afterEach, beforeEach, expect, test } from "bun:test";
import { NextRequest } from "next/server";
import { proxy } from "./proxy";
import { appHref, siteHref } from "./lib/urls";

const previous = { ...process.env };
beforeEach(() => {
  process.env.NEXT_PUBLIC_SITE_URL = "https://qr-stu.com";
  process.env.NEXT_PUBLIC_APP_URL = process.env.PUBLIC_APP_URL = "https://dashboard.qr-stu.com";
  process.env.REDIRECT_BASE_URL = "https://scan.qr-stu.com";
});
afterEach(() => { process.env = { ...previous }; });
const request = (url: string, init?: ConstructorParameters<typeof NextRequest>[1]) => proxy(new NextRequest(url, init));

test("old application and localized auth links keep their query on dashboard", async () => {
  for (const path of ["/workspaces/123?resumeQr=1", "/en/reset?token=abc", "/admin/users"]) {
    expect((await request(`https://qr-stu.com${path}`)).headers.get("location")).toBe(`https://dashboard.qr-stu.com${path}`);
  }
  expect((await request("https://dashboard.qr-stu.com/dashboard?x=1")).headers.get("location")).toBe("https://dashboard.qr-stu.com/?x=1");
});

test("dashboard root rewrites internally without redirecting authenticated visitors", async () => {
  const response = await request("https://dashboard.qr-stu.com/", { headers: { cookie: "qr_session=existing" } });
  expect(response.headers.get("x-middleware-rewrite")).toBe("https://dashboard.qr-stu.com/dashboard");
  expect(response.headers.get("x-middleware-request-x-surface")).toBe("app");
  expect(response.headers.get("x-robots-tag")).toContain("noindex");
});

test("agent discovery stays on the marketing host", async () => {
  for (const path of ["/api/guides", "/api/mcp", "/api/mcp/server-card", "/docs/api.md", "/.well-known/api-catalog", "/.well-known/ai-catalog.json", "/.well-known/agent-skills/index.json", "/.well-known/search", "/docs/agent-search.md"]) {
    expect((await request(`https://qr-stu.com${path}`)).status).toBe(200);
    expect((await request(`https://dashboard.qr-stu.com${path}`)).status).toBe(404);
    expect((await request(`https://scan.qr-stu.com${path}`)).status).toBe(404);
  }
  expect((await request("https://dashboard.qr-stu.com/", { headers: { cookie: "qr_session=existing" } })).headers.get("Link")).toBeNull();
  expect((await request("https://qr-stu.com/api/mcp", { method: "POST", headers: { origin: "https://example.com" } })).status).toBe(403);
});

test("agent OAuth metadata and API stay on the site and consent stays on the dashboard", async () => {
  const site = "https://qr-stu.com";
  const app = "https://dashboard.qr-stu.com";
  for (const path of ["/.well-known/oauth-authorization-server", "/.well-known/agent-oauth-jwks.json",
    "/.well-known/oauth-protected-resource/api/agent/qr", "/api/agent/oauth/token", "/api/agent/qr", "/docs/agent-oauth.md"]) {
    expect((await request(site + path)).status).toBe(200);
    expect((await request(app + path)).status).toBe(404);
    expect((await request("https://scan.qr-stu.com" + path)).status).toBe(404);
  }
  for (const path of ["/oauth/authorize", "/oauth/consent", "/oauth/consent/decision"]) {
    expect((await request(site + path)).status).toBe(404);
    const dashboard = await request(app + path);
    expect(dashboard.status).toBe(200);
    expect(dashboard.headers.get("cache-control")).toContain("no-store");
    expect(dashboard.headers.get("referrer-policy")).toBe("no-referrer");
    expect(dashboard.headers.get("content-security-policy")).not.toContain("googletagmanager");
  }
});

test("anonymous visitor attempts migration once, without a redirect loop", async () => {
  expect((await request("https://dashboard.qr-stu.com/settings")).headers.get("location")).toContain("/api/handoff/start?next=%2Fsettings");
  expect((await request("https://dashboard.qr-stu.com/settings", { headers: { cookie: "qr_handoff_checked=1" } })).headers.get("location")).toBeNull();
});

test("marketing, content and private APIs stay on their assigned hosts", async () => {
  expect((await request("https://dashboard.qr-stu.com/en/terms")).headers.get("location")).toBe("https://qr-stu.com/en/terms");
  expect((await request("https://qr-stu.com/p/123?download=1")).headers.get("location")).toBe("https://scan.qr-stu.com/p/123?download=1");
  expect((await request("https://scan.qr-stu.com/api/auth/login")).status).toBe(404);
  const page = await request("https://scan.qr-stu.com/p/123", { method: "POST", body: "password=test" });
  expect(page.status).toBe(200);
  expect(page.headers.get("content-security-policy")).toBeNull();
  expect((await request("https://scan.qr-stu.com/api/public/qr/id/files/file")).status).toBe(200);
});

test("marketing URL decides locale without changing the dashboard preference", async () => {
  const headers = {
    cookie: "NEXT_LOCALE=en",
    "accept-language": "fr-FR,fr;q=0.9",
    "x-locale": "en",
  };
  const vietnamese = await request("https://qr-stu.com/", { headers });
  expect(vietnamese.status).toBe(200);
  expect(vietnamese.headers.get("location")).toBeNull();
  expect(vietnamese.headers.get("x-middleware-request-x-locale")).toBe("vi");
  expect(vietnamese.headers.get("set-cookie")).toBeNull();

  const english = await request("https://qr-stu.com/en", { headers });
  expect(english.headers.get("x-middleware-rewrite")).toBe("https://qr-stu.com/");
  expect(english.headers.get("x-middleware-request-x-locale")).toBe("en");
  expect(english.headers.get("set-cookie")).toBeNull();

  const rewritten = await request("https://qr-stu.com/", {
    headers: { ...headers, "x-pathname": "/en" },
  });
  expect(rewritten.headers.get("x-middleware-request-x-locale")).toBe("en");

  const auth = await request("https://dashboard.qr-stu.com/login", {
    headers: { cookie: "qr_handoff_checked=1", "accept-language": "en-US" },
  });
  expect(auth.headers.get("location")).toBe("https://dashboard.qr-stu.com/en/login");
});

test("legal locale redirects stay on the site host without loops", async () => {
  for (const pathname of ["/privacy", "/terms"]) {
    const moved = await request(`https://dashboard.qr-stu.com/fr${pathname}?from=t05`);
    expect(moved.status).toBe(307);
    expect(moved.headers.get("location")).toBe(`https://qr-stu.com/fr${pathname}?from=t05`);

    const fallback = await request(`https://qr-stu.com/fr${pathname}?from=t05`);
    expect(fallback.status).toBe(308);
    expect(fallback.headers.get("location")).toBe(`https://qr-stu.com/en${pathname}?from=t05`);

    const english = await request(`https://qr-stu.com/en${pathname}?from=t05`);
    expect(english.status).toBe(200);
    expect(english.headers.get("location")).toBeNull();
    expect(english.headers.get("x-middleware-request-x-locale")).toBe("en");
  }
});

test("same-site siblings cannot POST into the authenticated API", async () => {
  expect((await request("https://dashboard.qr-stu.com/api/checkout", { method: "POST", headers: { origin: "https://qr-stu.com", "sec-fetch-site": "same-site" } })).status).toBe(403);
  expect((await request("https://qr-stu.com/api/webhooks/sepay", { method: "POST", headers: { origin: "https://sepay.vn" } })).status).toBe(200);
});

test("public entry transfers drafts explicitly and legal links use the site", () => {
  expect(appHref("/login?next=%2Fworkspaces", true)).toContain("draft=1");
  expect(siteHref("/terms")).toBe("https://qr-stu.com/terms");
  process.env.NEXT_PUBLIC_SITE_URL = process.env.PUBLIC_APP_URL;
  expect(appHref("/login")).toBe("/login");
  expect(siteHref("/terms")).toBe("/terms");
});

test("Tunnel Host selects a configured public origin while rewrites stay internal", async () => {
  const headers = { host: "dashboard.qr-stu.com", cookie: "qr_session=existing" };
  const response = await request("https://0.0.0.0:4000/", { headers });
  expect(response.headers.get("x-middleware-rewrite")).toBe("https://0.0.0.0:4000/dashboard");
  const legacy = await request("http://0.0.0.0:4000/en/login?next=%2Fsettings", { headers: { host: "qr-stu.com" } });
  expect(legacy.headers.get("location")).toBe("https://dashboard.qr-stu.com/en/login?next=%2Fsettings");
  expect((await request("http://0.0.0.0:4000/api/checkout", { method: "POST", headers: { ...headers, origin: "https://dashboard.qr-stu.com" } })).status).toBe(200);
});

test("Markdown negotiation is restricted to published marketing pages on the site host", async () => {
  const agent = { method: "HEAD", headers: { accept: "text/markdown" } };
  const marketing = await request("http://0.0.0.0:4000/en/pricing", {
    ...agent, headers: { ...agent.headers, host: "qr-stu.com" },
  });
  expect(marketing.status).toBe(200);
  expect(marketing.headers.get("content-type")).toContain("text/markdown");
  expect(marketing.headers.get("content-language")).toBe("en");
  expect(marketing.headers.get("x-middleware-rewrite")).toBeNull();
  const dashboard = await request("https://dashboard.qr-stu.com/", {
    headers: { ...agent.headers, cookie: "qr_session=existing" },
  });
  expect(dashboard.headers.get("x-middleware-rewrite")).toBe("https://dashboard.qr-stu.com/dashboard");
  expect((await request("https://scan.qr-stu.com/p/example", agent)).headers.get("x-middleware-rewrite")).toBeNull();
});

test("only the art endpoint accepts same-site POSTs from the marketing origin", async () => {
  const init = { method: "POST", headers: { origin: "https://qr-stu.com", "sec-fetch-site": "same-site" } };
  const app = "https://dashboard.qr-stu.com";
  expect((await request(app + "/api/qr-art", init)).status).toBe(200);
  expect((await request(app + "/api/qr-art/other", init)).status).toBe(403);
  expect((await request(app + "/api/admin/ai", init)).status).toBe(403);
  expect((await request("https://qr-stu.com/api/qr-art", init)).status).toBe(404);
  expect((await request(app + "/api/qr-art", { ...init, headers: { origin: "https://another.qr-stu.com" } })).status).toBe(403);
});
