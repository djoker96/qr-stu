import { describe, expect, test } from "bun:test";
import { NextRequest } from "next/server";
import { proxy } from "./proxy.ts";

describe("mutation origin guard", () => {
  test("manager host keeps admin routes private and separates other hosts", async () => {
    const previous = process.env.PUBLIC_MANAGER_URL;
    const previousApp = process.env.PUBLIC_APP_URL;
    const previousSite = process.env.NEXT_PUBLIC_SITE_URL;
    process.env.PUBLIC_MANAGER_URL = "https://manager.example";
    process.env.PUBLIC_APP_URL = "https://dashboard.example";
    process.env.NEXT_PUBLIC_SITE_URL = "https://site.example";
    try {
      const manager = await proxy(new NextRequest("https://manager.example/"));
      expect(manager.headers.get("x-middleware-rewrite")).toBe("https://manager.example/admin");
      expect(manager.headers.get("x-robots-tag")).toBe("noindex, nofollow");
      expect(manager.headers.get("cache-control")).toBe("private, no-store");
      expect((await proxy(new NextRequest("https://manager.example/dashboard"))).status).toBe(404);
      expect((await proxy(new NextRequest("https://dashboard.example/api/admin/revenue"))).status).toBe(404);
      expect((await proxy(new NextRequest("https://dashboard.example/api/admin/revenue", {
        headers: { "x-surface": "manager", "x-forwarded-host": "manager.example" },
      }))).status).toBe(404);
      expect((await proxy(new NextRequest("http://127.0.0.1:4000/api/admin/revenue", {
        headers: { host: "evil.example", "x-forwarded-host": "manager.example" },
      }))).status).toBe(404);
      expect((await proxy(new NextRequest("http://127.0.0.1:4000/api/admin/revenue", {
        headers: { host: "web:4000", "x-forwarded-host": "manager.example" },
      }))).status).toBe(200);
      const moved = await proxy(new NextRequest("https://dashboard.example/admin/users?status=active"));
      expect(moved.headers.get("location")).toBe("https://manager.example/admin/users?status=active");
      const csrf = await proxy(new NextRequest("https://manager.example/api/admin/users/example", {
        method: "PATCH", headers: { origin: "https://dashboard.example" },
      }));
      expect(csrf.status).toBe(403);
    } finally {
      if (previous === undefined) delete process.env.PUBLIC_MANAGER_URL;
      else process.env.PUBLIC_MANAGER_URL = previous;
      if (previousApp === undefined) delete process.env.PUBLIC_APP_URL;
      else process.env.PUBLIC_APP_URL = previousApp;
      if (previousSite === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
      else process.env.NEXT_PUBLIC_SITE_URL = previousSite;
    }
  });
  test("gắn cùng CSP nonce cho response và request headers", async () => {
    const response = await proxy(new NextRequest("https://app.example/"));
    const policy = response.headers.get("content-security-policy");
    const nonce = policy?.match(/'nonce-([^']+)'/)?.[1];
    const requestNonce = response.headers.get("x-middleware-request-x-nonce");

    expect(nonce).toBeTruthy();
    if (!nonce) throw new Error("CSP nonce missing");
    expect(requestNonce).toBe(nonce);
    expect(policy).toContain(`script-src 'self' 'nonce-${nonce}'`);
    expect(policy).toContain("https://www.googletagmanager.com");
    expect(policy).not.toContain("script-src 'self' 'unsafe-inline'");
  });

  test("chặn POST cross-site vào API dùng cookie", async () => {
    const response = await proxy(new NextRequest("https://app.example/api/checkout", {
      method: "POST",
      headers: {
        origin: "https://evil.example",
        "sec-fetch-site": "cross-site",
      },
    }));

    expect(response.status).toBe(403);
  });

  test("cho phép webhook gateway cross-site để adapter kiểm tra chữ ký", async () => {
    const response = await proxy(new NextRequest("https://app.example/api/webhooks/paddle", {
      method: "POST",
      headers: {
        origin: "https://paddle.com",
        "sec-fetch-site": "cross-site",
      },
    }));

    expect(response.status).not.toBe(403);
  });

  test("redirects an English public route to the locale prefix", async () => {
    const response = await proxy(new NextRequest("https://app.example/login", {
      headers: { "accept-language": "en-US,en;q=0.9" },
    }));

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("https://app.example/en/login");
    expect(response.headers.get("set-cookie")).toContain("NEXT_LOCALE=en");
  });

  test("allows locale cookies on an HTTP test origin", async () => {
    const previous = process.env.PUBLIC_APP_URL;
    process.env.PUBLIC_APP_URL = "http://app.example";
    try {
      const response = await proxy(new NextRequest("http://app.example/login", {
        headers: { "accept-language": "en", cookie: "qr_handoff_checked=1" },
      }));
      expect(response.headers.get("set-cookie")).not.toContain("Secure");
    } finally {
      if (previous === undefined) delete process.env.PUBLIC_APP_URL;
      else process.env.PUBLIC_APP_URL = previous;
    }
  });

  test("rewrites an English legal route and keeps the locale header", async () => {
    const response = await proxy(new NextRequest("https://app.example/en/privacy"));

    expect(response.headers.get("x-middleware-rewrite")).toContain("https://app.example/privacy");
    expect(response.headers.get("x-middleware-request-x-locale")).toBe("en");
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  test("redirects every unpublished legal locale permanently to English", async () => {
    for (const pathname of ["/privacy", "/terms"]) {
      for (const locale of ["fr", "es", "de", "ja", "ko", "ru"]) {
        const response = await proxy(new NextRequest(`https://app.example/${locale}${pathname}?from=t05`));
        expect(response.status).toBe(308);
        expect(response.headers.get("location")).toBe(`https://app.example/en${pathname}?from=t05`);
        expect(response.headers.get("set-cookie")).toBeNull();
      }
    }
  });

  test("keeps all eight homepage locales while canonicalizing Vietnamese legal URLs", async () => {
    const homepage = await proxy(new NextRequest("https://app.example/fr"));
    expect(homepage.headers.get("x-middleware-rewrite")).toBe("https://app.example/");
    expect(homepage.headers.get("x-middleware-request-x-locale")).toBe("fr");

    const legal = await proxy(new NextRequest("https://app.example/vi/terms?from=t05"));
    expect(legal.status).toBe(308);
    expect(legal.headers.get("location")).toBe("https://app.example/terms?from=t05");
  });

  test("keeps unprefixed marketing Vietnamese despite cookie and headers", async () => {
    const response = await proxy(new NextRequest("https://app.example/privacy", {
      headers: {
        cookie: "NEXT_LOCALE=en",
        "accept-language": "fr-FR,fr;q=0.9",
        "x-locale": "en",
      },
    }));

    expect(response.status).toBe(200);
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-request-x-locale")).toBe("vi");
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  test("preserves the locale chosen by an internal prefixed marketing rewrite", async () => {
    const response = await proxy(new NextRequest("https://app.example/", {
      headers: { "x-pathname": "/en", "x-locale": "en", cookie: "NEXT_LOCALE=vi" },
    }));

    expect(response.headers.get("x-middleware-request-x-locale")).toBe("en");
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  test("redirects /vi to the unprefixed canonical route", async () => {
    const response = await proxy(new NextRequest("https://app.example/vi?from=menu"));

    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe("https://app.example/?from=menu");
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  test("returns 404 for draft articles and falls unsupported locales back to English", async () => {
    expect((await proxy(new NextRequest("https://app.example/blog/attendance-qr-code"))).status).toBe(404);
    expect((await proxy(new NextRequest("https://app.example/en/blog/attendance-qr-code"))).status).toBe(404);
    expect((await proxy(new NextRequest("https://app.example/guides/print-qr-code"))).status).toBe(200);
    expect((await proxy(new NextRequest("https://app.example/en/guides/qr-code-not-scanning"))).status).toBe(200);
    expect((await proxy(new NextRequest("https://app.example/fr/pricing"))).status).toBe(308);
  });
});
