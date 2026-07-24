import { afterAll, afterEach, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { schema } from "@qr/db";
import { buildOidcAuthUrl, loginWithOidc, SsoConfigError } from "../src/sso.ts";

const url = process.env.DATABASE_URL ?? "postgres://qr:qr@localhost:5432/qr_saas";
process.env.DATABASE_URL = url;
const sql = postgres(url, { max: 1 });
const db = drizzle(sql, { schema });
const originalFetch = globalThis.fetch;

async function reachable() {
  try {
    await sql`select 1`;
    return true;
  } catch {
    return false;
  }
}

const HAS_DB = await reachable();
const d = HAS_DB ? describe : describe.skip;

beforeEach(async () => {
  if (!HAS_DB) return;
  await sql`TRUNCATE sso_providers, oauth_accounts, user_sessions, workspace_members, workspaces, users RESTART IDENTITY CASCADE`;
});

afterAll(async () => {
  await sql.end();
});

afterEach(() => {
  globalThis.fetch = originalFetch;
});

async function createProvider(domains: string[] = ["example.com"]) {
  const [owner] = await db.insert(schema.users).values({ email: `owner-${crypto.randomUUID()}@example.com` }).returning();
  const [workspace] = await db.insert(schema.workspaces).values({
    name: "SSO workspace",
    ownerId: owner!.id,
  }).returning();
  const [provider] = await db.insert(schema.ssoProviders).values({
    workspaceId: workspace!.id,
    providerType: "oidc",
    label: "Corporate SSO",
    issuer: "https://idp.example.com",
    clientId: "client-id",
    clientSecret: "test-only-secret",
    domains,
    status: "active",
  }).returning();
  return provider!;
}

d("OIDC login security", () => {
  test("từ chối profile có email chưa được IdP xác minh", async () => {
    const provider = await createProvider();
    const [victim] = await db.insert(schema.users).values({ email: "victim@example.com" }).returning();

    await expect(loginWithOidc(db, provider.id, {
      sub: "attacker-controlled-sub",
      email: victim!.email,
      email_verified: false,
    })).rejects.toBeInstanceOf(SsoConfigError);
  });

  test("không tự động liên kết SSO mới vào tài khoản hiện hữu chỉ theo email", async () => {
    const provider = await createProvider();
    const [victim] = await db.insert(schema.users).values({ email: "existing@example.com" }).returning();

    await expect(loginWithOidc(db, provider.id, {
      sub: "new-provider-sub",
      email: victim!.email,
      email_verified: true,
    })).rejects.toBeInstanceOf(SsoConfigError);
  });

  test("cùng subject ở hai OIDC provider không đăng nhập nhầm cùng tài khoản", async () => {
    const providerA = await createProvider();
    const providerB = await createProvider();

    const resultA = await loginWithOidc(db, providerA.id, {
      sub: "shared-subject",
      email: "alice@example.com",
      email_verified: true,
    });
    const resultB = await loginWithOidc(db, providerB.id, {
      sub: "shared-subject",
      email: "bob@example.com",
      email_verified: true,
    });

    expect(resultB.userId).not.toBe(resultA.userId);
    expect(await db.select().from(schema.oauthAccounts)).toHaveLength(2);
  });

  test("từ chối email ngoài domain được cấu hình cho provider", async () => {
    const provider = await createProvider(["company.example"]);

    await expect(loginWithOidc(db, provider.id, {
      sub: "outside-domain",
      email: "user@attacker.example",
      email_verified: true,
    })).rejects.toBeInstanceOf(SsoConfigError);
  });

  test("OIDC discovery không gọi cloud metadata issuer", async () => {
    const provider = await createProvider();
    await db.update(schema.ssoProviders)
      .set({ issuer: "https://169.254.169.254/oidc" });
    globalThis.fetch = (async () => new Response(JSON.stringify({
      authorization_endpoint: "https://idp.example.com/authorize",
      token_endpoint: "https://idp.example.com/token",
      userinfo_endpoint: "https://idp.example.com/userinfo",
      issuer: "https://169.254.169.254/oidc",
    }), { status: 200 })) as unknown as typeof fetch;

    await expect(buildOidcAuthUrl(
      provider.id,
      "state",
      "https://app.example.com/api/auth/sso/callback",
    )).rejects.toThrow("public HTTPS");
  });
});
