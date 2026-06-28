/**
 * API Key management for external integrations.
 *
 * Key format: `qr_live_<base62-32chars>` or `qr_test_<base62-32chars>`
 * Storage: only sha256 hash + prefix stored in DB.
 * Validation: compare sha256 of provided key against stored hash.
 */

import { createHash, randomBytes } from "node:crypto";
import { eq, and, isNull } from "drizzle-orm";
import type { Db } from "@qr/db";
import { getDb, schema } from "@qr/db";

// ─── Constants ──────────────────────────────────────────────

const KEY_PREFIX_LIVE = "qr_live_";
const KEY_PREFIX_TEST = "qr_test_";
const KEY_RANDOM_BYTES = 24; // 24 bytes → 32 base62 chars
const VALID_PREFIXES = [KEY_PREFIX_LIVE, KEY_PREFIX_TEST];

// ─── Types ──────────────────────────────────────────────────

export interface ApiKeyRecord {
  id: string;
  workspaceId: string;
  name: string;
  keyPrefix: string;
  lastUsedAt: Date | null;
  expiresAt: Date | null;
  revokedAt: Date | null;
  createdAt: Date;
}

/** Returned once when creating — raw key cannot be retrieved later. */
export interface CreatedApiKey extends ApiKeyRecord {
  rawKey: string;
}

export interface ApiKeyValidation {
  workspaceId: string;
}

// ─── Errors ─────────────────────────────────────────────────

export class ApiKeyNotFoundError extends Error {
  constructor() {
    super("API key not found");
    this.name = "ApiKeyNotFoundError";
  }
}

export class ApiKeyRevokedError extends Error {
  constructor() {
    super("API key has been revoked");
    this.name = "ApiKeyRevokedError";
  }
}

// ─── Helpers ────────────────────────────────────────────────

/** Generate cryptographically random base62 string. */
function randomBase62(length: number): string {
  const chars = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
  const bytes = randomBytes(length);
  let result = "";
  for (let i = 0; i < length; i++) {
    result += chars[bytes[i]! % 62];
  }
  return result;
}

function hashKey(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

function formatRawKey(prefix: string, random: string): string {
  return `${prefix}${random}`;
}

function parseRawKey(raw: string): { prefix: string; randomPart: string } | null {
  const prefix = VALID_PREFIXES.find((p) => raw.startsWith(p));
  if (!prefix) return null;
  const randomPart = raw.slice(prefix.length);
  if (randomPart.length < 16) return null; // minimum length check
  return { prefix, randomPart };
}

function recordFromDbRow(row: typeof schema.apiKeys.$inferSelect): ApiKeyRecord {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    name: row.name,
    keyPrefix: row.keyPrefix,
    lastUsedAt: row.lastUsedAt,
    expiresAt: row.expiresAt,
    revokedAt: row.revokedAt,
    createdAt: row.createdAt,
  };
}

// ─── CRUD ───────────────────────────────────────────────────

/**
 * Create a new API key.
 * Returns the record + the raw key (shown once, cannot be retrieved again).
 */
export async function createApiKey(
  db: Db,
  workspaceId: string,
  name: string,
  live: boolean = true,
): Promise<CreatedApiKey> {
  const prefix = live ? KEY_PREFIX_LIVE : KEY_PREFIX_TEST;
  const randomPart = randomBase62(KEY_RANDOM_BYTES);
  const rawKey = formatRawKey(prefix, randomPart);
  const keyHash = hashKey(rawKey);

  const [row] = await db
    .insert(schema.apiKeys)
    .values({
      workspaceId,
      name,
      keyPrefix: rawKey.slice(0, 12), // e.g. "qr_live_AbCdEf"
      keyHash,
    })
    .returning();

  if (!row) throw new Error("Failed to create API key record");

  return {
    ...recordFromDbRow(row),
    rawKey,
  };
}

/**
 * List all non-revoked API keys for a workspace (keys are masked).
 */
export async function listApiKeys(
  db: Db,
  workspaceId: string,
): Promise<ApiKeyRecord[]> {
  const rows = await db
    .select()
    .from(schema.apiKeys)
    .where(
      and(
        eq(schema.apiKeys.workspaceId, workspaceId),
        isNull(schema.apiKeys.revokedAt),
      ),
    )
    .orderBy(schema.apiKeys.createdAt);

  return rows.map(recordFromDbRow);
}

/**
 * Revoke an API key (soft-delete).
 */
export async function revokeApiKey(
  db: Db,
  workspaceId: string,
  keyId: string,
): Promise<ApiKeyRecord> {
  const [row] = await db
    .select()
    .from(schema.apiKeys)
    .where(
      and(
        eq(schema.apiKeys.id, keyId),
        eq(schema.apiKeys.workspaceId, workspaceId),
      ),
    )
    .limit(1);

  if (!row) throw new ApiKeyNotFoundError();
  if (row.revokedAt) throw new ApiKeyRevokedError();

  const [updated] = await db
    .update(schema.apiKeys)
    .set({ revokedAt: new Date() })
    .where(eq(schema.apiKeys.id, keyId))
    .returning();

  return recordFromDbRow(updated!);
}

/**
 * Validate a raw API key.
 * Looks up by prefix, verifies hash, checks revocation.
 * Returns workspaceId if valid, throws otherwise.
 */
export async function validateApiKey(
  db: Db,
  rawKey: string,
): Promise<ApiKeyValidation> {
  const parsed = parseRawKey(rawKey);
  if (!parsed) throw new ApiKeyNotFoundError();

  const [row] = await db
    .select()
    .from(schema.apiKeys)
    .where(eq(schema.apiKeys.keyPrefix, rawKey.slice(0, 12)))
    .limit(1);

  if (!row) throw new ApiKeyNotFoundError();
  if (row.revokedAt) throw new ApiKeyRevokedError();
  if (row.expiresAt && new Date(row.expiresAt) < new Date()) {
    throw new ApiKeyRevokedError(); // treat expired as revoked
  }

  // Verify hash
  const providedHash = hashKey(rawKey);
  if (providedHash !== row.keyHash) {
    throw new ApiKeyNotFoundError();
  }

  // Update lastUsedAt asynchronously (fire-and-forget)
  db.update(schema.apiKeys)
    .set({ lastUsedAt: new Date() })
    .where(eq(schema.apiKeys.id, row.id))
    .catch(() => {});

  return { workspaceId: row.workspaceId };
}
