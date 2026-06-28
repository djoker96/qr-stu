/**
 * API Key authentication guard.
 *
 * Reads `Authorization: Bearer <key>` header.
 * Falls back to session cookie auth if no API key header.
 *
 * This allows API routes to support both API key and session auth transparently.
 */

import { eq, and } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { validateApiKey } from "@qr/qr-core";
import { getCurrentUser, type CurrentUser } from "@/lib/auth-guard.ts";

export class ApiKeyUnauthorizedError extends Error {
  constructor() {
    super("api_key_unauthorized");
    this.name = "ApiKeyUnauthorizedError";
  }
}

/**
 * Authenticate a request, supporting both API key and session auth.
 *
 * Strategy:
 * 1. If `Authorization: Bearer <key>` header present → validate API key → resolve to workspace owner user
 * 2. Otherwise → fall back to session cookie auth via getCurrentUser()
 *
 * Returns CurrentUser | null for compatibility with existing route patterns.
 */
export async function authenticateRequest(req: Request): Promise<CurrentUser | null> {
  const authHeader = req.headers.get("authorization");

  if (authHeader?.startsWith("Bearer ")) {
    const apiKey = authHeader.slice(7).trim();
    if (!apiKey) return null;

    try {
      const db = getDb();
      const { workspaceId } = await validateApiKey(db, apiKey);

      // Resolve to the workspace owner as the acting user
      const [owner] = await db
        .select({
          id: schema.users.id,
          email: schema.users.email,
          name: schema.users.name,
          emailVerifiedAt: schema.users.emailVerifiedAt,
          twoFactorEnabled: schema.users.twoFactorEnabled,
          isAdmin: schema.users.isAdmin,
        })
        .from(schema.users)
        .innerJoin(schema.workspaceMembers, eq(schema.workspaceMembers.userId, schema.users.id))
        .where(
          and(
            eq(schema.workspaceMembers.workspaceId, workspaceId),
            eq(schema.workspaceMembers.role, "owner"),
          ),
        )
        .limit(1);

      if (!owner) return null;

      return {
        id: owner.id,
        email: owner.email,
        name: owner.name,
        emailVerifiedAt: owner.emailVerifiedAt,
        twoFactorEnabled: owner.twoFactorEnabled,
        isAdmin: owner.isAdmin,
        sessionId: `apikey:${workspaceId}`, // synthetic session ID for API key usage
      };
    } catch {
      return null;
    }
  }

  // Fall back to session cookie auth
  return getCurrentUser();
}
