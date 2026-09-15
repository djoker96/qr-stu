import { afterEach, expect, test } from "bun:test";
import { createGoogleFlow, encodeGoogleFlow, decodeGoogleFlow, authAppUrl } from "./google-flow";
import { googleAuthUrl, exchangeGoogleCode } from "./google";
import { readAuthBody, authEmail, authString } from "./input";
const fetchOriginal = globalThis.fetch;
afterEach(() => { globalThis.fetch = fetchOriginal; });
const secret = "test-google-flow-secret-with-32-characters";
test("OAuth context binds state, session and expiry; forged cookies and redirects fail", () => {
  const flow = createGoogleFlow("https://evil.example", { userId: "user", sessionId: "session" });
  const cookie = encodeGoogleFlow(flow, secret);
  expect(decodeGoogleFlow(cookie, flow.state, secret)?.link?.sessionId).toBe("session");
  expect(decodeGoogleFlow(cookie, flow.state, secret)?.next).toBe("/dashboard");
  expect(decodeGoogleFlow(cookie, "wrong", secret)).toBeNull();
  expect(decodeGoogleFlow(cookie + "x", flow.state, secret)).toBeNull();
  expect(decodeGoogleFlow(cookie, flow.state, secret, flow.expiresAt)).toBeNull();
  expect(authAppUrl("//evil.example").pathname).toBe("/dashboard");
});
const cfg = { clientId: "fake-client", clientSecret: "fake-secret", redirectUri: "https://qr-stu.com/api/auth/oauth/google/callback" };
test("Google requests only login scopes and rejects malformed or unverified provider data", async () => {
  const url = new URL(googleAuthUrl(cfg, "state"));
  expect(url.searchParams.get("scope")).toBe("openid email profile");
  expect(url.searchParams.has("access_type")).toBe(false);
  for (const profile of [{}, { sub: "subject", email: "user@example.com", email_verified: false }, { sub: 3, email: "user@example.com", email_verified: true }]) {
    globalThis.fetch = (async (input: string | URL | Request) => Response.json(String(input).endsWith("/token") ? { access_token: "fake-access" } : profile)) as typeof fetch;
    await expect(exchangeGoogleCode(cfg, "code")).rejects.toThrow("google_profile_invalid");
  }
  globalThis.fetch = (async (input: string | URL | Request) => Response.json(String(input).endsWith("/token") ? { access_token: "fake-access" } : { sub: "subject", email: "user@example.com", email_verified: true })) as typeof fetch;
  expect((await exchangeGoogleCode(cfg, "code")).sub).toBe("subject");
});
test("auth input rejects arrays, null, oversized bodies and non-string fields", async () => {
  for (const body of ["null", "[]", "true", "invalid", JSON.stringify({ email: "x".repeat(16_384) })]) {
    expect(await readAuthBody(new Request("http://localhost", { method: "POST", body }))).toBeNull();
  }
  expect(authEmail({ email: "user@example.com" })).toBeNull();
  expect(authEmail("bad")).toBeNull();
  expect(authEmail(" User@Example.com ")).toBe("user@example.com");
  expect(authString(123, 128)).toBe(false);
});
