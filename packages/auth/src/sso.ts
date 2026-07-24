/**
 * SSO (OIDC) login support.
 *
 * Generic OIDC flow: discovery → authorize → callback → token exchange → user info.
 * Supports any OpenID Connect provider (Microsoft Entra ID, Okta, Keycloak, etc.).
 *
 * SAML support can be added as a separate adapter.
 */

import { eq, and } from "drizzle-orm";
import type { Db } from "@qr/db";
import { schema, getDb } from "@qr/db";
import { safeFetch } from "@qr/security";
import { createSession, type CreatedSession as SessionResult } from "./session.ts";

// ─── Types ──────────────────────────────────────────────────

export interface SsoProviderConfig {
  id: string;
  workspaceId: string;
  providerType: "oidc" | "saml";
  label: string;
  issuer: string;
  clientId: string;
  clientSecret: string;
  scopes: string;
  domains: string[] | null;
  status: string;
}

export interface OidcUserInfo {
  sub: string;
  email: string;
  email_verified?: boolean;
  name?: string;
  preferred_username?: string;
}

export interface OidcTokenResponse {
  access_token: string;
  id_token: string;
  token_type: string;
  expires_in: number;
}

export interface OidcWellKnown {
  authorization_endpoint: string;
  token_endpoint: string;
  userinfo_endpoint: string;
  issuer: string;
}

// ─── Errors ──────────────────────────────────────────────────

export class SsoProviderNotFoundError extends Error {
  constructor(providerId: string) {
    super(`SSO provider not found: ${providerId}`);
    this.name = "SsoProviderNotFoundError";
  }
}

export class SsoConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SsoConfigError";
  }
}

export class SsoStateError extends Error {
  constructor() {
    super("Invalid SSO state (CSRF)");
    this.name = "SsoStateError";
  }
}

// ─── SSO Provider CRUD ─────────────────────────────────────

export async function getSsoProvider(
  db: Db,
  workspaceId: string,
  providerId: string,
): Promise<SsoProviderConfig> {
  const [row] = await db
    .select()
    .from(schema.ssoProviders)
    .where(
      and(
        eq(schema.ssoProviders.id, providerId),
        eq(schema.ssoProviders.workspaceId, workspaceId),
      ),
    )
    .limit(1);

  if (!row) throw new SsoProviderNotFoundError(providerId);
  return row as SsoProviderConfig;
}

export async function getSsoProviderById(providerId: string): Promise<SsoProviderConfig> {
  const db = getDb();
  const [row] = await db
    .select()
    .from(schema.ssoProviders)
    .where(eq(schema.ssoProviders.id, providerId))
    .limit(1);

  if (!row) throw new SsoProviderNotFoundError(providerId);
  return row as SsoProviderConfig;
}

export async function listSsoProviders(
  db: Db,
  workspaceId: string,
): Promise<SsoProviderConfig[]> {
  return db
    .select()
    .from(schema.ssoProviders)
    .where(eq(schema.ssoProviders.workspaceId, workspaceId))
    .orderBy(schema.ssoProviders.createdAt) as Promise<SsoProviderConfig[]>;
}

export async function createSsoProvider(
  db: Db,
  workspaceId: string,
  input: {
    providerType: "oidc" | "saml";
    label: string;
    issuer: string;
    clientId: string;
    clientSecret: string;
    scopes?: string;
    domains?: string[];
  },
): Promise<SsoProviderConfig> {
  const [row] = await db
    .insert(schema.ssoProviders)
    .values({
      workspaceId,
      providerType: input.providerType,
      label: input.label,
      issuer: input.issuer,
      clientId: input.clientId,
      clientSecret: input.clientSecret,
      scopes: input.scopes ?? "openid email profile",
      domains: input.domains ?? null,
      status: "active",
    })
    .returning();

  if (!row) throw new Error("Failed to create SSO provider");
  return row as SsoProviderConfig;
}

export async function updateSsoProvider(
  db: Db,
  workspaceId: string,
  providerId: string,
  patch: Partial<{
    label: string;
    issuer: string;
    clientId: string;
    clientSecret: string;
    scopes: string;
    domains: string[];
    status: string;
  }>,
): Promise<SsoProviderConfig> {
  const existing = await getSsoProvider(db, workspaceId, providerId);
  const [row] = await db
    .update(schema.ssoProviders)
    .set({
      label: patch.label ?? existing.label,
      issuer: patch.issuer ?? existing.issuer,
      clientId: patch.clientId ?? existing.clientId,
      clientSecret: patch.clientSecret ?? existing.clientSecret,
      scopes: patch.scopes ?? existing.scopes,
      domains: patch.domains ?? (existing.domains as string[] | null),
      status: patch.status ?? existing.status,
    })
    .where(eq(schema.ssoProviders.id, providerId))
    .returning();

  return row! as SsoProviderConfig;
}

export async function deleteSsoProvider(
  db: Db,
  workspaceId: string,
  providerId: string,
): Promise<void> {
  const [row] = await db
    .delete(schema.ssoProviders)
    .where(
      and(
        eq(schema.ssoProviders.id, providerId),
        eq(schema.ssoProviders.workspaceId, workspaceId),
      ),
    )
    .returning({ id: schema.ssoProviders.id });

  if (!row) throw new SsoProviderNotFoundError(providerId);
}

// ─── OIDC Discovery ─────────────────────────────────────────

async function fetchOidcWellKnown(issuer: string): Promise<OidcWellKnown> {
  const baseUrl = issuer.replace(/\/+$/, "");
  const response = await safeFetch(`${baseUrl}/.well-known/openid-configuration`, {
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    throw new SsoConfigError(`Failed to fetch OIDC discovery from ${issuer}`);
  }

  const wellKnown = await response.json() as OidcWellKnown;
  if (wellKnown.issuer.replace(/\/+$/, "") !== baseUrl) {
    throw new SsoConfigError("OIDC discovery issuer mismatch");
  }
  return wellKnown;
}

// ─── OIDC Auth URL ──────────────────────────────────────────

export async function buildOidcAuthUrl(
  providerId: string,
  state: string,
  redirectUri: string,
): Promise<string> {
  const config = await getSsoProviderById(providerId);
  const wellKnown = await fetchOidcWellKnown(config.issuer);

  const params = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: config.scopes,
    state,
  });

  return `${wellKnown.authorization_endpoint}?${params.toString()}`;
}

// ─── OIDC Token Exchange ────────────────────────────────────

export async function exchangeOidcCode(
  config: SsoProviderConfig,
  code: string,
  redirectUri: string,
): Promise<OidcUserInfo> {
  const wellKnown = await fetchOidcWellKnown(config.issuer);

  // Exchange code for tokens
  const tokenRes = await safeFetch(wellKnown.token_endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
      client_id: config.clientId,
      client_secret: config.clientSecret,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!tokenRes.ok) {
    const errorBody = await tokenRes.text().catch(() => "unknown");
    throw new SsoConfigError(`Token exchange failed: ${tokenRes.status} ${errorBody.slice(0, 200)}`);
  }

  const tokens = (await tokenRes.json()) as OidcTokenResponse;

  // Fetch user info
  const userRes = await safeFetch(wellKnown.userinfo_endpoint, {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
    signal: AbortSignal.timeout(10_000),
  });

  if (!userRes.ok) {
    throw new SsoConfigError(`Userinfo fetch failed: ${userRes.status}`);
  }

  return userRes.json() as Promise<OidcUserInfo>;
}

// ─── OIDC Login ─────────────────────────────────────────────

export interface SsoLoginResult {
  userId: string;
  session: SessionResult;
  linked: boolean; // true if existing account was linked
  created: boolean; // true if new user was created
}

/**
 * Login with OIDC user info.
 * Similar to loginWithOAuthGoogle but provider-agnostic.
 */
export async function loginWithOidc(
  db: Db,
  providerId: string,
  profile: OidcUserInfo,
  now?: Date,
): Promise<SsoLoginResult> {
  const ts = now ?? new Date();
  const provider = "oidc";
  const subject = profile.sub?.trim();
  if (!subject) {
    throw new SsoConfigError("OIDC provider did not return subject");
  }
  const providerUserId = `${providerId}:${subject}`;
  const email = profile.email?.trim().toLowerCase();

  if (!email) {
    throw new SsoConfigError("OIDC provider did not return email");
  }
  if (profile.email_verified !== true) {
    throw new SsoConfigError("OIDC provider did not verify email");
  }

  const [providerConfig] = await db
    .select({
      providerType: schema.ssoProviders.providerType,
      status: schema.ssoProviders.status,
      domains: schema.ssoProviders.domains,
    })
    .from(schema.ssoProviders)
    .where(eq(schema.ssoProviders.id, providerId))
    .limit(1);
  if (!providerConfig || providerConfig.providerType !== "oidc" || providerConfig.status !== "active") {
    throw new SsoConfigError("OIDC provider is not active");
  }

  const allowedDomains = (providerConfig.domains ?? [])
    .map((domain) => domain.trim().toLowerCase())
    .filter(Boolean);
  const emailDomain = email.slice(email.lastIndexOf("@") + 1);
  if (allowedDomains.length === 0 || !allowedDomains.includes(emailDomain)) {
    throw new SsoConfigError("OIDC email domain is not allowed");
  }

  // 1) Lookup existing oauth_accounts link
  const existingLink = await db
    .select({ userId: schema.oauthAccounts.userId })
    .from(schema.oauthAccounts)
    .where(
      and(
        eq(schema.oauthAccounts.provider, provider as any),
        eq(schema.oauthAccounts.providerUserId, providerUserId),
      ),
    )
    .limit(1);

  if (existingLink.length > 0) {
    const link = existingLink[0]!;
    const session = await createSession(db, link.userId, {}, ts);
    // Record login history
    const { schema: s } = await import("@qr/db");
    await db.insert(s.loginHistory).values({
      userId: link.userId,
      success: true,
      method: `oauth_${provider}`,
      createdAt: ts,
    }).catch(() => {});
    return { userId: link.userId, session, linked: false, created: false };
  }

  // 3) No link: try matching by email
  const [existingUser] = await db
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(eq(schema.users.email, email))
    .limit(1);

  if (existingUser) {
    throw new SsoConfigError(
      "An account with this email already exists; automatic SSO linking is disabled",
    );
  }

  // 4) No user: create new
  const [newUser] = await db
    .insert(schema.users)
    .values({
      email,
      name: profile.name ?? profile.preferred_username ?? email.split("@")[0],
      emailVerifiedAt: ts,
    })
    .returning({ id: schema.users.id });

  if (!newUser) throw new Error("Failed to create user from SSO");

  await db.insert(schema.oauthAccounts).values({
    userId: newUser.id,
    provider: provider as any,
    providerUserId,
  });

  const session = await createSession(db, newUser.id, {}, ts);
  await db.insert(schema.loginHistory).values({
    userId: newUser.id,
    success: true,
    method: `oauth_${provider}`,
    createdAt: ts,
  }).catch(() => {});
  return { userId: newUser.id, session, linked: false, created: true };
}
