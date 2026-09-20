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

test("old application and localized auth links keep their query on dashboard", () => {
  for (const path of ["/workspaces/123?resumeQr=1", "/en/reset?token=abc", "/admin/users"]) {
    expect(request(`https://qr-stu.com${path}`).headers.get("location")).toBe(`https://dashboard.qr-stu.com${path}`);
  }
  expect(request("https://dashboard.qr-stu.com/dashboard?x=1").headers.get("location")).toBe("https://dashboard.qr-stu.com/?x=1");
});

test("dashboard root rewrites internally without redirecting authenticated visitors", () => {
  const response = request("https://dashboard.qr-stu.com/", { headers: { cookie: "qr_session=existing" } });
  expect(response.headers.get("x-middleware-rewrite")).toBe("https://dashboard.qr-stu.com/dashboard");
  expect(response.headers.get("x-middleware-request-x-surface")).toBe("app");
  expect(response.headers.get("x-robots-tag")).toContain("noindex");
});

test("anonymous visitor attempts migration once, without a redirect loop", () => {
  expect(request("https://dashboard.qr-stu.com/settings").headers.get("location")).toContain("/api/handoff/start?next=%2Fsettings");
  expect(request("https://dashboard.qr-stu.com/settings", { headers: { cookie: "qr_handoff_checked=1" } }).headers.get("location")).toBeNull();
});

test("marketing, content and private APIs stay on their assigned hosts", () => {
  expect(request("https://dashboard.qr-stu.com/en/terms").headers.get("location")).toBe("https://qr-stu.com/en/terms");
  expect(request("https://qr-stu.com/p/123?download=1").headers.get("location")).toBe("https://scan.qr-stu.com/p/123?download=1");
  expect(request("https://scan.qr-stu.com/api/auth/login").status).toBe(404);
  const page = request("https://scan.qr-stu.com/p/123", { method: "POST", body: "password=test" });
  expect(page.status).toBe(200);
  expect(page.headers.get("content-security-policy")).toBeNull();
  expect(request("https://scan.qr-stu.com/api/public/qr/id/files/file").status).toBe(200);
});

test("same-site siblings cannot POST into the authenticated API", () => {
  expect(request("https://dashboard.qr-stu.com/api/checkout", { method: "POST", headers: { origin: "https://qr-stu.com", "sec-fetch-site": "same-site" } }).status).toBe(403);
  expect(request("https://qr-stu.com/api/webhooks/sepay", { method: "POST", headers: { origin: "https://sepay.vn" } }).status).toBe(200);
});

test("public entry transfers drafts explicitly and legal links use the site", () => {
  expect(appHref("/login?next=%2Fworkspaces", true)).toContain("draft=1");
  expect(siteHref("/terms")).toBe("https://qr-stu.com/terms");
  process.env.NEXT_PUBLIC_SITE_URL = process.env.PUBLIC_APP_URL;
  expect(appHref("/login")).toBe("/login");
  expect(siteHref("/terms")).toBe("/terms");
});

test("Tunnel Host selects a configured public origin while rewrites stay internal", () => {
  const headers = { host: "dashboard.qr-stu.com", cookie: "qr_session=existing" };
  const response = request("https://0.0.0.0:4000/", { headers });
  expect(response.headers.get("x-middleware-rewrite")).toBe("https://0.0.0.0:4000/dashboard");
  const legacy = request("http://0.0.0.0:4000/en/login?next=%2Fsettings", { headers: { host: "qr-stu.com" } });
  expect(legacy.headers.get("location")).toBe("https://dashboard.qr-stu.com/en/login?next=%2Fsettings");
  expect(request("http://0.0.0.0:4000/api/checkout", { method: "POST", headers: { ...headers, origin: "https://dashboard.qr-stu.com" } }).status).toBe(200);
});
