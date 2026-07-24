/**
 * Custom domain management for workspaces.
 *
 * Supports:
 * - Setting a custom domain
 * - DNS TXT record verification
 * - Domain removal
 * - Verification token generation
 */

import { createHash } from "node:crypto";
import { eq, and } from "drizzle-orm";
import { resolveTxt } from "node:dns/promises";
import type { Db } from "@qr/db";
import { getDb, schema } from "@qr/db";
import { hasFeature, getLimits } from "@qr/billing-core";

// ─── Constants ──────────────────────────────────────────────

const VERIFICATION_TOKEN_PREFIX = "qr-domain-verify=";
const DEV_VERIFICATION_SECRET = "domain-verify-dev-secret";

// ─── Types ──────────────────────────────────────────────────

export interface DomainStatus {
  domain: string | null;
  verified: boolean;
  verificationToken: string | null;
  brandColor: string | null;
  whiteLabelEnabled: boolean;
}

// ─── Errors ─────────────────────────────────────────────────

export class DomainFeatureNotAvailableError extends Error {
  constructor() {
    super("Custom domain feature is not available on your plan");
    this.name = "DomainFeatureNotAvailableError";
  }
}

export class DomainVerificationError extends Error {
  constructor(msg: string) {
    super(msg);
    this.name = "DomainVerificationError";
  }
}

export class DomainNotConfiguredError extends Error {
  constructor() {
    super("No custom domain configured");
    this.name = "DomainNotConfiguredError";
  }
}

// ─── Helpers ────────────────────────────────────────────────

/**
 * Generate a DNS verification token for a workspace.
 * Format: qr-domain-verify=<sha256(workspaceId + secret)[:16]>
 */
export function generateVerificationToken(workspaceId: string): string {
  const configured = process.env.DOMAIN_VERIFICATION_SECRET;
  const valid = configured && configured.length >= 32 &&
    configured !== DEV_VERIFICATION_SECRET && configured !== "change-me";
  if (!valid && process.env.NODE_ENV === "production") {
    throw new Error(
      "DOMAIN_VERIFICATION_SECRET must be a non-default value of at least 32 characters in production",
    );
  }
  const secret = valid ? configured : DEV_VERIFICATION_SECRET;
  const hash = createHash("sha256")
    .update(`${workspaceId}:${secret}`)
    .digest("hex")
    .slice(0, 16);
  return `${VERIFICATION_TOKEN_PREFIX}${hash}`;
}

/**
 * Check if a DNS TXT record matches the expected verification token.
 */
export async function checkDnsTxtRecord(domain: string, expectedToken: string): Promise<boolean> {
  try {
    const records = await resolveTxt(domain);
    const flat = records.flat();
    return flat.some((record) => record.includes(expectedToken));
  } catch {
    return false;
  }
}

// ─── Domain CRUD ────────────────────────────────────────────

/**
 * Set (or change) a custom domain for a workspace.
 * Checks plan feature gate and generates verification token.
 */
export async function setCustomDomain(
  db: Db,
  workspaceId: string,
  domain: string,
): Promise<DomainStatus> {
  // Check plan feature
  const [sub] = await db
    .select()
    .from(schema.subscriptions)
    .where(eq(schema.subscriptions.workspaceId, workspaceId))
    .limit(1);

  if (sub) {
    const limits = getLimits(sub.planTier);
    if (!hasFeature(limits, "custom_domain")) {
      throw new DomainFeatureNotAvailableError();
    }
  }

  // Normalize domain: lowercase, remove protocol, trailing slash
  const normalized = domain
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/+$/, "");

  const token = generateVerificationToken(workspaceId);

  await db
    .update(schema.workspaces)
    .set({
      customDomain: normalized,
      domainVerificationToken: token,
      domainVerifiedAt: null, // reset verification
    })
    .where(eq(schema.workspaces.id, workspaceId));

  return {
    domain: normalized,
    verified: false,
    verificationToken: token,
    brandColor: null,
    whiteLabelEnabled: false,
  };
}

/**
 * Verify domain ownership by checking DNS TXT record.
 */
export async function verifyDomain(
  db: Db,
  workspaceId: string,
): Promise<DomainStatus> {
  const [ws] = await db
    .select()
    .from(schema.workspaces)
    .where(eq(schema.workspaces.id, workspaceId))
    .limit(1);

  if (!ws) throw new DomainNotConfiguredError();
  if (!ws.customDomain || !ws.domainVerificationToken) {
    throw new DomainNotConfiguredError();
  }

  const isValid = await checkDnsTxtRecord(ws.customDomain, ws.domainVerificationToken);
  if (!isValid) {
    throw new DomainVerificationError(
      `DNS TXT record not found for ${ws.customDomain}. ` +
      `Add this TXT record: "${ws.domainVerificationToken}"`,
    );
  }

  await db
    .update(schema.workspaces)
    .set({ domainVerifiedAt: new Date() })
    .where(eq(schema.workspaces.id, workspaceId));

  return {
    domain: ws.customDomain,
    verified: true,
    verificationToken: ws.domainVerificationToken,
    brandColor: ws.brandColor,
    whiteLabelEnabled: ws.whiteLabelEnabled,
  };
}

/**
 * Remove custom domain from workspace.
 */
export async function removeCustomDomain(
  db: Db,
  workspaceId: string,
): Promise<void> {
  const [ws] = await db
    .select()
    .from(schema.workspaces)
    .where(eq(schema.workspaces.id, workspaceId))
    .limit(1);

  if (!ws?.customDomain) throw new DomainNotConfiguredError();

  await db
    .update(schema.workspaces)
    .set({
      customDomain: null,
      domainVerifiedAt: null,
      domainVerificationToken: null,
    })
    .where(eq(schema.workspaces.id, workspaceId));
}

/**
 * Get domain status for a workspace.
 */
export async function getDomainStatus(
  db: Db,
  workspaceId: string,
): Promise<DomainStatus> {
  const [ws] = await db
    .select()
    .from(schema.workspaces)
    .where(eq(schema.workspaces.id, workspaceId))
    .limit(1);

  return {
    domain: ws?.customDomain ?? null,
    verified: !!ws?.domainVerifiedAt,
    verificationToken: ws?.domainVerificationToken ?? null,
    brandColor: ws?.brandColor ?? null,
    whiteLabelEnabled: ws?.whiteLabelEnabled ?? false,
  };
}
