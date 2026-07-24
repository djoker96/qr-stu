import { afterEach, describe, expect, test } from "bun:test";
import { getQrCache } from "./deps.ts";

const originalFetch = globalThis.fetch;
const originalEnv = {
  nodeEnv: process.env.NODE_ENV,
  accountId: process.env.CLOUDFLARE_ACCOUNT_ID,
  namespaceId: process.env.CLOUDFLARE_KV_NAMESPACE_ID,
  apiToken: process.env.CLOUDFLARE_API_TOKEN,
};

afterEach(() => {
  globalThis.fetch = originalFetch;
  setEnv("NODE_ENV", originalEnv.nodeEnv);
  setEnv("CLOUDFLARE_ACCOUNT_ID", originalEnv.accountId);
  setEnv("CLOUDFLARE_KV_NAMESPACE_ID", originalEnv.namespaceId);
  setEnv("CLOUDFLARE_API_TOKEN", originalEnv.apiToken);
});

describe("getQrCache", () => {
  test("ghi payload vào Cloudflare KV khi production credentials đã cấu hình", async () => {
    process.env.CLOUDFLARE_ACCOUNT_ID = "account-id";
    process.env.CLOUDFLARE_KV_NAMESPACE_ID = "namespace-id";
    process.env.CLOUDFLARE_API_TOKEN = "api-token";
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: input.toString(), init });
      return new Response(null, { status: 200 });
    }) as typeof fetch;

    await getQrCache().put("slug with space", {
      qrId: "qr-1",
      destination: "https://example.com",
      status: "active",
    });

    expect(calls).toHaveLength(1);
    expect(calls[0]!.url).toBe(
      "https://api.cloudflare.com/client/v4/accounts/account-id/storage/kv/namespaces/namespace-id/values/slug%20with%20space",
    );
    expect(calls[0]!.init?.method).toBe("PUT");
    expect(new Headers(calls[0]!.init?.headers).get("authorization")).toBe("Bearer api-token");
  });

  test("production fail-closed khi thiếu Cloudflare KV credentials", () => {
    setEnv("NODE_ENV", "production");
    delete process.env.CLOUDFLARE_ACCOUNT_ID;
    delete process.env.CLOUDFLARE_KV_NAMESPACE_ID;
    delete process.env.CLOUDFLARE_API_TOKEN;

    expect(() => getQrCache()).toThrow("credentials are incomplete");
  });
});

function setEnv(name: string, value: string | undefined) {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}
