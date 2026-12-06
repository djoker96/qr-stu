import { createHash, randomBytes, randomUUID } from "node:crypto";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { expect, test } from "@playwright/test";
import { createLocalJWKSet, jwtVerify } from "jose";
import postgres from "postgres";
import { hashPassword } from "@qr/auth";
import {
  OAUTH_AUTHORIZE_PATH, OAUTH_CONSENT_PATH, OAUTH_DECISION_PATH, OAUTH_METADATA_PATH, OAUTH_QR_PATH, QR_LIST_SCOPE,
} from "../lib/agent-oauth/paths.ts";

const database = process.env.TEST_DATABASE_URL ?? "";
const enabled = process.env.QRSTU_AUTH_E2E === "1" && /qr_saas_test(?:\?|$)/.test(database);
const split = process.env.QRSTU_DOMAIN_E2E === "1";
const site = split ? "https://site.qr.test:4443" : process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:4000";
const dashboard = split ? "https://dashboard.qr.test:4443" : site;
const clientId = "qrstu-local-agent";
const email = `agent-oauth-${randomUUID()}@e2e.test`;
const password = "Agent-oauth-test-1!";
const user = randomUUID();
const chosen = randomUUID();
const other = randomUUID();
const billing = randomUUID();
test.skip(!enabled, "Requires isolated OAuth E2E database");

test.beforeAll(async () => {
  const sql = postgres(database, { max: 1 });
  try {
    await sql`insert into users (id, email, password_hash, email_verified_at) values (${user}, ${email}, ${await hashPassword(password)}, now())`;
    await sql`insert into workspaces (id, owner_id, name) values (${chosen}, ${user}, 'OAuth selected'), (${other}, ${user}, 'OAuth other'), (${billing}, ${user}, 'Billing only')`;
    await sql`insert into workspace_members (workspace_id, user_id, role) values (${chosen}, ${user}, 'owner'), (${other}, ${user}, 'owner'), (${billing}, ${user}, 'billing')`;
    await sql`insert into qr_codes (workspace_id, type, name, content, status) values
      (${chosen}, 'static', 'Chosen QR', '{"password":"fixture-private"}', 'archived'),
      (${other}, 'dynamic', 'Other QR', '{}', 'active')`;
    await sql`insert into qr_codes (workspace_id, type, name) select ${chosen}::uuid, 'dynamic'::qr_type, 'Page ' || seq from generate_series(1, 50) seq`;
  } finally { await sql.end(); }
});

test.afterAll(async () => {
  const sql = postgres(database, { max: 1 });
  try {
    await sql`delete from audit_logs where actor_user_id = ${user}`;
    await sql`delete from workspaces where owner_id = ${user}`;
    await sql`delete from users where id = ${user}`;
  } finally { await sql.end(); }
});

test("agent discovers OAuth, signs in, grants one workspace, and lists only its QR codes", async ({ page, context, playwright }) => {
  const request = await playwright.request.newContext({ ignoreHTTPSErrors: split });
  const on = (origin: string, path: string): { url: string; headers: Record<string, string> } => ({
    url: (split ? "https://127.0.0.1:4443" : origin) + path,
    headers: split ? { Host: new URL(origin).host } : {},
  });
  const get = (origin: string, path: string, headers?: Record<string, string>) => {
    const target = on(origin, path);
    return request.get(target.url, { maxRedirects: 0, headers: { ...target.headers, ...headers } });
  };
  const post = (origin: string, path: string, form: Record<string, string>, headers?: Record<string, string>) => {
    const target = on(origin, path);
    return request.post(target.url, { maxRedirects: 0, form, headers: { ...target.headers, ...headers } });
  };
  let callback: URL | undefined;
  const listener = createServer((req, response) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    if (url.pathname === "/oauth/callback") callback = url;
    response.writeHead(url.pathname === "/oauth/callback" ? 200 : 404, { "Content-Type": "text/plain" });
    response.end("Callback received");
  });
  await new Promise<void>((resolve, reject) => listener.once("error", reject).listen(0, "127.0.0.1", resolve));
  const redirectUri = `http://127.0.0.1:${(listener.address() as AddressInfo).port}/oauth/callback`;

  try {
    const unauthenticated = await get(site, OAUTH_QR_PATH);
    expect(unauthenticated.status()).toBe(401);
    const advertised = unauthenticated.headers()["www-authenticate"]?.match(/resource_metadata="([^"]+)"/)?.[1];
    expect(new URL(advertised!).origin).toBe(site);
    const resource = await (await get(site, new URL(advertised!).pathname)).json();
    expect(resource).toMatchObject({ resource: site + OAUTH_QR_PATH, authorization_servers: [site], scopes_supported: [QR_LIST_SCOPE] });
    const metadataResponse = await get(site, OAUTH_METADATA_PATH);
    expect(metadataResponse.status()).toBe(200);
    expect(metadataResponse.headers()["content-type"]).toContain("application/json");
    const metadata = await metadataResponse.json();
    expect(metadata).toMatchObject({
      issuer: site,
      authorization_endpoint: dashboard + OAUTH_AUTHORIZE_PATH,
      response_types_supported: ["code"],
      grant_types_supported: ["authorization_code"],
      code_challenge_methods_supported: ["S256"],
      token_endpoint_auth_methods_supported: ["none"],
    });
    const jwks = await (await get(site, new URL(metadata.jwks_uri).pathname)).json();
    expect(jwks.keys).toHaveLength(1);
    expect(jwks.keys[0]).toMatchObject({ alg: "RS256", kty: "RSA", kid: expect.any(String) });
    expect(jwks.keys[0]).not.toHaveProperty("d");
    if (split) {
      expect((await get(dashboard, OAUTH_METADATA_PATH)).status()).toBe(404);
      expect((await get(site, OAUTH_AUTHORIZE_PATH)).status()).toBe(404);
      expect((await post(dashboard, new URL(metadata.token_endpoint).pathname, {})).status()).toBe(404);
      expect((await get(dashboard, OAUTH_QR_PATH)).status()).toBe(404);
    }

    const state = randomBytes(32).toString("base64url");
    const verifier = randomBytes(32).toString("base64url");
    const authorization = new URL(metadata.authorization_endpoint);
    authorization.search = new URLSearchParams({
      client_id: clientId, redirect_uri: redirectUri, response_type: "code", state, scope: QR_LIST_SCOPE,
      code_challenge_method: "S256", code_challenge: createHash("sha256").update(verifier).digest("base64url"), resource: resource.resource,
    }).toString();
    const unsafeRedirect = new URL(authorization);
    unsafeRedirect.searchParams.set("redirect_uri", "https://unregistered.example/callback");
    const rejected = await get(dashboard, unsafeRedirect.pathname + unsafeRedirect.search);
    expect(rejected.status()).toBe(400);
    expect(rejected.headers().location).toBeUndefined();
    const badScope = new URL(authorization);
    badScope.searchParams.set("scope", "qr:write");
    const deniedScope = new URL((await get(dashboard, badScope.pathname + badScope.search)).headers().location!);
    expect(deniedScope.searchParams.get("error")).toBe("invalid_scope");
    expect(deniedScope.searchParams.get("state")).toBe(state);
    expect(deniedScope.searchParams.get("iss")).toBe(site);
    const duplicate = await get(dashboard, authorization.pathname + authorization.search + "&state=second");
    expect(new URL(duplicate.headers().location!).searchParams.get("error")).toBe("invalid_request");

    await context.addCookies([{ name: "NEXT_LOCALE", value: "vi", url: dashboard }]);
    await page.goto(authorization.href);
    await expect(page).toHaveURL(/\/login\?next=/);
    await page.locator("#email").fill(email);
    await page.locator("#pw").fill(password);
    await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    await expect(page).toHaveURL(new RegExp(OAUTH_CONSENT_PATH + "\\?request="));
    await expect(page.getByLabel("Workspace", { exact: true })).toHaveValue("");
    await expect(page.locator(`option[value="${billing}"]`)).toHaveCount(0);
    const pending = new URL(page.url()).searchParams.get("request")!;
    const form = { request: pending, decision: "allow", workspace_id: chosen };
    const session = (await context.cookies()).find((cookie) => cookie.name === "qr_session" && cookie.domain === new URL(dashboard).hostname)!;
    const browserCookie = { Cookie: `qr_session=${session.value}` };
    expect((await post(dashboard, OAUTH_DECISION_PATH, form, { ...browserCookie, Origin: "https://untrusted.example" })).status()).toBe(403);
    expect((await post(dashboard, OAUTH_DECISION_PATH, { ...form, workspace_id: billing }, { ...browserCookie, Origin: dashboard })).status()).toBe(403);

    await page.getByLabel("Workspace", { exact: true }).selectOption(chosen);
    await page.getByRole("button", { name: "Cấp quyền đọc" }).click();
    await expect.poll(() => callback?.searchParams.get("state")).toBe(state);
    expect(callback!.searchParams.get("iss")).toBe(site);
    expect(callback!.searchParams.has("error")).toBe(false);
    const code = callback!.searchParams.get("code")!;
    expect(code).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const tokenPath = new URL(metadata.token_endpoint).pathname;
    const exchange = { grant_type: "authorization_code", code, client_id: clientId, redirect_uri: redirectUri, code_verifier: verifier };
    expect((await (await post(site, tokenPath, { ...exchange, code_verifier: "a".repeat(43) })).json()).error).toBe("invalid_grant");
    expect((await (await post(site, tokenPath, { ...exchange, resource: dashboard + "/api/workspaces" })).json()).error).toBe("invalid_target");
    expect((await (await post(site, tokenPath, { ...exchange, redirect_uri: redirectUri.replace("127.0.0.1", "[::1]") })).json()).error).toBe("invalid_grant");
    const redemption = await Promise.all([post(site, tokenPath, exchange), post(site, tokenPath, exchange)]);
    expect(redemption.map((response) => response.status()).sort()).toEqual([200, 400]);
    const response = redemption.find((item) => item.ok())!;
    expect(response.headers()["cache-control"]).toContain("no-store");
    const token = await response.json();
    expect(token).toMatchObject({ token_type: "Bearer", expires_in: 600, scope: QR_LIST_SCOPE });
    expect(token).not.toHaveProperty("refresh_token");
    const verified = await jwtVerify(token.access_token, createLocalJWKSet(jwks), { issuer: site, audience: resource.resource, algorithms: ["RS256"], typ: "at+jwt" });
    expect(verified.payload).toMatchObject({ workspace_id: chosen, scope: QR_LIST_SCOPE, sub: user });

    const bearer = { Authorization: `Bearer ${token.access_token}` };
    const first = await get(site, OAUTH_QR_PATH, bearer);
    expect(first.status()).toBe(200);
    expect(first.headers()["cache-control"]).toContain("no-store");
    const firstPage = await first.json();
    const nextPage = await (await get(site, OAUTH_QR_PATH + "?cursor=" + firstPage.next_cursor, bearer)).json();
    expect(firstPage.workspace_id).toBe(chosen);
    expect(firstPage.items).toHaveLength(50);
    expect(nextPage.items).toHaveLength(1);
    expect(nextPage.next_cursor).toBeNull();
    const items = [...firstPage.items, ...nextPage.items];
    expect(items.filter((item) => item.name === "Chosen QR")).toHaveLength(1);
    expect(items.some((item) => item.name === "Other QR")).toBe(false);
    expect(JSON.stringify(items)).not.toContain("fixture-private");
    expect(Object.keys(items[0]).sort()).toEqual(["content_type", "created_at", "id", "name", "status", "type", "updated_at"]);
    expect((await get(site, OAUTH_QR_PATH + "?workspace_id=" + other, bearer)).status()).toBe(400);
    expect((await post(site, OAUTH_QR_PATH, {}, bearer)).status()).toBe(405);
    expect((await get(dashboard, `/api/workspaces/${other}/qr`, bearer)).status()).toBe(401);

    await page.goto(authorization.href);
    await page.getByRole("button", { name: "Từ chối" }).click();
    await expect.poll(() => callback?.searchParams.get("error")).toBe("access_denied");
    expect(callback!.searchParams.get("state")).toBe(state);
    const sql = postgres(database, { max: 1 });
    try {
      await sql`update workspace_members set role = 'billing' where user_id = ${user} and workspace_id = ${chosen}`;
      expect((await get(site, OAUTH_QR_PATH, bearer)).status()).toBe(401);
      await sql`update workspace_members set role = 'owner' where user_id = ${user} and workspace_id = ${chosen}`;
    } finally { await sql.end(); }
    expect((await post(dashboard, "/api/auth/logout", {}, { ...browserCookie, Origin: dashboard })).status()).toBe(200);
    expect((await get(site, OAUTH_QR_PATH, bearer)).status()).toBe(401);
  } finally {
    await request.dispose();
    await new Promise<void>((resolve, reject) => listener.close((error) => error ? reject(error) : resolve()));
  }
});
