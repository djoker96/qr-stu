import { afterAll, afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { schema } from "@qr/db";
import type { OidcUserInfo, SsoProviderConfig } from "@qr/auth";

const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error("SSO security integration tests require an isolated TEST_DATABASE_URL");
process.env.DATABASE_URL = url;
const sql = postgres(url, { max: 2 });
const db = drizzle(sql, { schema });
await sql`select 1`; // Never silently skip these security assertions.

const jar = new Map<string, string>();
mock.module("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => jar.has(name) ? { value: jar.get(name)! } : undefined,
    set: (name: string, value: string) => { jar.set(name, value); },
    delete: (name: string) => { jar.delete(name); },
  }),
}));

const auth = await import("@qr/auth");
let profile: OidcUserInfo;
let exchangeCalls = 0;
let exchangeBarrier: (() => Promise<void>) | undefined;
const seenIssuers: string[] = [];
mock.module("@qr/auth", () => ({
  ...auth,
  // Only the external identity adapter is replaced; auth, sessions and DB are real.
  exchangeOidcCode: async (config: SsoProviderConfig) => {
    exchangeCalls++;
    seenIssuers.push(config.issuer);
    await exchangeBarrier?.();
    return profile;
  },
}));

const workspace = await import("@qr/workspace");
const { recordAudit } = workspace;
const pendingAudits: Promise<void>[] = [];
mock.module("@qr/workspace", () => ({
  ...workspace,
  recordAudit: (...args: Parameters<typeof recordAudit>) => {
    const pending = recordAudit(...args);
    pendingAudits.push(pending);
    return pending;
  },
}));

const { PATCH } = await import("../app/api/workspaces/[id]/sso/[ssoId]/route.ts");
const { GET: callback } = await import("../app/api/auth/sso/[providerId]/callback/route.ts");

let ownerId: string;
let workspaceId: string;
let providerId: string;
let ownerSession: string;
const issuer = "https://idp.example.com";

async function state() {
  return {
    users: await db.select().from(schema.users),
    links: await db.select().from(schema.oauthAccounts),
    sessions: await db.select().from(schema.userSessions),
  };
}

async function linkUser(email = "linked@example.com") {
  const [user] = await db.insert(schema.users).values({ email, emailVerifiedAt: new Date() }).returning();
  await db.insert(schema.oauthAccounts).values({
    userId: user!.id, provider: "oidc", providerUserId: `${providerId}:subject`,
  });
  profile = { sub: "subject", email, email_verified: true };
  return user!;
}

function patch(body: unknown, id = workspaceId) {
  return PATCH(new Request("http://127.0.0.1:4000/api/sso", {
    method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
  }), { params: Promise.resolve({ id, ssoId: providerId }) });
}

function startCallback(next = "/workspaces") {
  jar.delete("qr_session");
  jar.set("qr_sso_state", "local-callback-state");
  jar.set("qr_sso_next", next);
  return callback(new Request(
    `http://127.0.0.1:4000/api/auth/sso/${providerId}/callback?code=local-code&state=local-callback-state`,
  ), { params: Promise.resolve({ providerId }) });
}

beforeEach(async () => {
  await sql`TRUNCATE sso_providers, oauth_accounts, user_sessions, workspace_members, workspaces, users RESTART IDENTITY CASCADE`;
  jar.clear();
  exchangeCalls = 0;
  exchangeBarrier = undefined;
  seenIssuers.length = 0;
  const [owner] = await db.insert(schema.users).values({
    email: "workspace-owner@example.com", emailVerifiedAt: new Date(),
  }).returning();
  ownerId = owner!.id;
  const [workspace] = await db.insert(schema.workspaces).values({ name: "SSO A", ownerId }).returning();
  workspaceId = workspace!.id;
  await db.insert(schema.workspaceMembers).values({ workspaceId, userId: ownerId, role: "owner" });
  const [provider] = await db.insert(schema.ssoProviders).values({
    workspaceId, providerType: "oidc", label: "SSO", issuer,
    clientId: "test-client", clientSecret: "test-only-secret", domains: ["example.com"],
  }).returning();
  providerId = provider!.id;
  ownerSession = (await auth.createSession(db, ownerId)).token;
  jar.set("qr_session", ownerSession);
  profile = { sub: "unlinked", email: "mailbox-owner@example.com", email_verified: true };
});

afterEach(async () => {
  // The route returns before its real audit write finishes. Drain it before the next TRUNCATE.
  await Promise.all(pendingAudits.splice(0));
});

afterAll(async () => { await sql.end(); });

describe("SSO API trust boundaries", () => {
  for (const linked of [false, true]) {
    test(`issuer replacement returns 409 with ${linked ? "an existing" : "no"} link`, async () => {
      if (linked) await linkUser();
      const before = await state();
      const response = await patch({ issuer: "https://replacement.example.com" });
      expect(response.status).toBe(409);
      expect(await response.json()).toEqual({ error: "SsoIssuerImmutableError" });
      const [stored] = await db.select().from(schema.ssoProviders).where(eq(schema.ssoProviders.id, providerId));
      expect(stored!.issuer).toBe(issuer);
      expect((await state()).links).toEqual(before.links);
      expect((await state()).sessions.map((s) => s.id)).toEqual(before.sessions.map((s) => s.id));
    });
  }

  test("same issuer permits label and client-secret rotation", async () => {
    const response = await patch({ issuer, label: "Renamed SSO", clientSecret: "rotated-test-only-secret" });
    expect(response.status).toBe(200);
    const [stored] = await db.select().from(schema.ssoProviders).where(eq(schema.ssoProviders.id, providerId));
    expect(stored!.issuer).toBe(issuer);
    expect(stored!.label).toBe("Renamed SSO");
    expect(stored!.clientSecret).toBe("rotated-test-only-secret");
  });

  test("anonymous and other-workspace callers cannot update a provider", async () => {
    jar.delete("qr_session");
    expect((await patch({ label: "Denied" })).status).toBe(401);
    const [other] = await db.insert(schema.workspaces).values({ name: "Other", ownerId }).returning();
    jar.set("qr_session", ownerSession);
    expect((await patch({ label: "Denied" }, other!.id)).status).toBe(403);
    await db.insert(schema.workspaceMembers).values({ workspaceId: other!.id, userId: ownerId, role: "owner" });
    expect((await patch({ label: "Denied" }, other!.id)).status).toBe(404);
    const [stored] = await db.select().from(schema.ssoProviders).where(eq(schema.ssoProviders.id, providerId));
    expect(stored!.label).toBe("SSO");
  });

  test("unlinked callback returns 403 without creating an account, link, session or cookie", async () => {
    const before = await state();
    const response = await startCallback();
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: "SsoEnrollmentRequiredError" });
    expect(exchangeCalls).toBe(1);
    expect(await state()).toEqual(before);
    expect(jar.has("qr_session")).toBe(false);
    expect(jar.has("qr_ga4_signup")).toBe(false);
  });

  test("an unlinked callback cannot attach to an existing account by email", async () => {
    await db.insert(schema.users).values({ email: profile.email, emailVerifiedAt: new Date() });
    const before = await state();
    expect((await startCallback()).status).toBe(403);
    expect(await state()).toEqual(before);
    expect(jar.has("qr_session")).toBe(false);
  });

  test("a linked callback issues a session for the linked user and preserves next", async () => {
    const user = await linkUser();
    const response = await startCallback("/workspaces?tab=mine");
    expect(response.status).toBe(307);
    expect(new URL(response.headers.get("location")!).pathname).toBe("/workspaces");
    expect(new URL(response.headers.get("location")!).search).toBe("?tab=mine");
    const session = await auth.validateSession(db, jar.get("qr_session")!);
    expect(session!.userId).toBe(user.id);
  });

  test("MFA is still required and next survives the challenge redirect", async () => {
    const user = await linkUser();
    await db.update(schema.users).set({ twoFactorEnabled: true }).where(eq(schema.users.id, user.id));
    const response = await startCallback("/workspaces?tab=mine");
    expect(response.status).toBe(307);
    const destination = new URL(response.headers.get("location")!);
    expect(destination.pathname).toBe("/login");
    expect(destination.searchParams.get("twoFactor")).toBe("1");
    expect(destination.searchParams.get("next")).toBe("/workspaces?tab=mine");
    expect(jar.has("qr_login_challenge")).toBe(true);
    expect(jar.has("qr_session")).toBe(false);
  });

  test("a callback in flight cannot transfer its link to a replacement issuer", async () => {
    const user = await linkUser();
    let entered!: () => void;
    let resume!: () => void;
    const ready = new Promise<void>((resolve) => { entered = resolve; });
    const release = new Promise<void>((resolve) => { resume = resolve; });
    exchangeBarrier = async () => { entered(); await release; };
    const pending = startCallback();
    await ready;
    try {
      jar.set("qr_session", ownerSession);
      expect((await patch({ issuer: "https://replacement.example.com" })).status).toBe(409);
    } finally { resume(); }
    expect((await pending).status).toBe(307);
    expect(seenIssuers).toEqual([issuer]);
    expect((await auth.validateSession(db, jar.get("qr_session")!))!.userId).toBe(user.id);
  });

  test("invalid state is rejected before the external adapter", async () => {
    jar.set("qr_sso_state", "expected-state");
    const response = await callback(new Request(
      `http://127.0.0.1:4000/api/auth/sso/${providerId}/callback?code=local-code&state=wrong-state`,
    ), { params: Promise.resolve({ providerId }) });
    expect(response.status).toBe(400);
    expect(exchangeCalls).toBe(0);
  });
});
