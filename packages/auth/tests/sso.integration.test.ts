import { afterAll, afterEach, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { schema } from "@qr/db";
import { eq } from "drizzle-orm";
import {
  buildOidcAuthUrl, loginWithOidc, updateSsoProvider,
  SsoConfigError, SsoEnrollmentRequiredError, SsoIssuerImmutableError, SsoProviderNotFoundError,
} from "../src/sso.ts";
import { validateSession, SessionPolicyError } from "../src/session.ts";

const url = process.env.TEST_DATABASE_URL ?? "";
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

async function linkUser(providerId: string, email: string, subject = "shared-subject") {
  const [user] = await db.insert(schema.users).values({ email, emailVerifiedAt: new Date() }).returning();
  await db.insert(schema.oauthAccounts).values({
    userId: user!.id, provider: "oidc", providerUserId: `${providerId}:${subject}`,
  });
  return user!;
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
    const alice = await linkUser(providerA.id, "alice@example.com");
    const bob = await linkUser(providerB.id, "bob@example.com");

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

    expect(resultA.userId).toBe(alice.id);
    expect(resultB.userId).toBe(bob.id);
    expect(await db.select().from(schema.oauthAccounts)).toHaveLength(2);
  });

  test("unlinked tenant identities cannot create globally verified users or sessions", async () => {
    const provider = await createProvider();
    const usersBefore = await db.select().from(schema.users);

    await expect(loginWithOidc(db, provider.id, {
      sub: "unapproved-identity", email: "mailbox-owner@example.com", email_verified: true,
    })).rejects.toBeInstanceOf(SsoEnrollmentRequiredError);

    expect(await db.select().from(schema.users)).toEqual(usersBefore);
    expect(await db.select().from(schema.oauthAccounts)).toHaveLength(0);
    expect(await db.select().from(schema.userSessions)).toHaveLength(0);

    // Later mailbox signup must not inherit an IdP link planted beforehand.
    const [owner] = await db.insert(schema.users).values({
      email: "mailbox-owner@example.com", emailVerifiedAt: new Date(),
    }).returning();
    await expect(loginWithOidc(db, provider.id, {
      sub: "unapproved-identity", email: owner!.email, email_verified: true,
    })).rejects.toBeInstanceOf(SsoEnrollmentRequiredError);
    expect(await db.select().from(schema.oauthAccounts)).toHaveLength(0);
  });

  test("a new provider cannot reuse another provider's subject link", async () => {
    const original = await createProvider();
    const replacement = await createProvider();
    const user = await linkUser(original.id, "linked@example.com");
    await expect(loginWithOidc(db, replacement.id, {
      sub: "shared-subject", email: user.email, email_verified: true,
    })).rejects.toBeInstanceOf(SsoEnrollmentRequiredError);
    expect(await db.select().from(schema.userSessions)).toHaveLength(0);
    expect(await db.select().from(schema.oauthAccounts)).toHaveLength(1);
  });

  for (const linked of [false, true]) {
    test(`issuer is immutable with ${linked ? "existing" : "no"} account links`, async () => {
      const provider = await createProvider();
      if (linked) await linkUser(provider.id, "linked@example.com");
      const linksBefore = await db.select().from(schema.oauthAccounts);
      for (const issuer of ["https://replacement.example.com", `${provider.issuer}/other`, `${provider.issuer}/`]) {
        await expect(updateSsoProvider(db, provider.workspaceId, provider.id, { issuer }))
          .rejects.toBeInstanceOf(SsoIssuerImmutableError);
      }
      const [stored] = await db.select().from(schema.ssoProviders).where(eq(schema.ssoProviders.id, provider.id));
      expect(stored!.issuer).toBe(provider.issuer);
      expect(await db.select().from(schema.oauthAccounts)).toEqual(linksBefore);
      expect(await db.select().from(schema.userSessions)).toHaveLength(0);
    });
  }

  test("label and secret rotation keep the original issuer and linked login", async () => {
    const provider = await createProvider();
    const user = await linkUser(provider.id, "linked@example.com");
    const updated = await updateSsoProvider(db, provider.workspaceId, provider.id, {
      issuer: provider.issuer, label: "Renamed", clientSecret: "rotated-test-only-secret",
    });
    expect(updated.issuer).toBe(provider.issuer);
    expect(updated.label).toBe("Renamed");
    expect(updated.clientSecret).toBe("rotated-test-only-secret");
    const result = await loginWithOidc(db, provider.id, {
      sub: "shared-subject", email: user.email, email_verified: true,
    });
    expect((await validateSession(db, result.session.token))!.userId).toBe(user.id);
    expect(result.created).toBe(false);
  });

  test("provider updates stay scoped to their workspace", async () => {
    const provider = await createProvider();
    const other = await createProvider();
    await expect(updateSsoProvider(db, other.workspaceId, provider.id, { label: "Wrong workspace" }))
      .rejects.toBeInstanceOf(SsoProviderNotFoundError);
    const [stored] = await db.select().from(schema.ssoProviders).where(eq(schema.ssoProviders.id, provider.id));
    expect(stored!.label).toBe(provider.label);
  });

  test("existing linked users still require MFA and an active provider", async () => {
    const provider = await createProvider();
    const user = await linkUser(provider.id, "mfa@example.com");
    const profile = { sub: "shared-subject", email: user.email, email_verified: true };
    await db.update(schema.users).set({ twoFactorEnabled: true }).where(eq(schema.users.id, user.id));
    await expect(loginWithOidc(db, provider.id, profile)).rejects.toBeInstanceOf(SessionPolicyError);
    await db.update(schema.ssoProviders).set({ status: "disabled" }).where(eq(schema.ssoProviders.id, provider.id));
    await expect(loginWithOidc(db, provider.id, profile)).rejects.toBeInstanceOf(SsoConfigError);
    expect(await db.select().from(schema.userSessions)).toHaveLength(0);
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
