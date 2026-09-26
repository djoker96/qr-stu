/**
 * Custom integrations: Slack, Discord, Zapier, Google Sheets.
 *
 * Discord/Slack/Zapier: POST JSON to incoming webhook URL.
 * Google Sheets: OAuth2 → append rows via Sheets API v4.
 */

import { eq, and } from "drizzle-orm";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";
import { safeFetch } from "@qr/security";

// ─── Types ──────────────────────────────────────────────────

export type IntegrationProvider = "gsheets" | "slack" | "discord" | "zapier";

export interface IntegrationConnection {
  id: string;
  workspaceId: string;
  provider: IntegrationProvider;
  label: string;
  config: Record<string, unknown>;
  status: string;
  lastSyncAt: Date | null;
  createdAt: Date;
}

// ─── Errors ─────────────────────────────────────────────────

export class IntegrationNotFoundError extends Error {
  constructor() {
    super("Integration connection not found");
    this.name = "IntegrationNotFoundError";
  }
}

// ─── Helpers ────────────────────────────────────────────────

function rowToConnection(row: typeof schema.integrationConnections.$inferSelect): IntegrationConnection {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    provider: row.provider as IntegrationProvider,
    label: row.label,
    config: row.config,
    status: row.status,
    lastSyncAt: row.lastSyncAt,
    createdAt: row.createdAt,
  };
}

// ─── CRUD ───────────────────────────────────────────────────

export async function createConnection(
  db: Db,
  workspaceId: string,
  provider: IntegrationProvider,
  label: string,
  config: Record<string, unknown>,
): Promise<IntegrationConnection> {
  const [row] = await db
    .insert(schema.integrationConnections)
    .values({ workspaceId, provider, label, config })
    .returning();

  if (!row) throw new Error("Failed to create integration connection");
  return rowToConnection(row);
}

export async function listConnections(
  db: Db,
  workspaceId: string,
): Promise<IntegrationConnection[]> {
  const rows = await db
    .select()
    .from(schema.integrationConnections)
    .where(eq(schema.integrationConnections.workspaceId, workspaceId))
    .orderBy(schema.integrationConnections.createdAt);

  return rows.map(rowToConnection);
}

export async function getConnection(
  db: Db,
  workspaceId: string,
  connId: string,
): Promise<IntegrationConnection> {
  const [row] = await db
    .select()
    .from(schema.integrationConnections)
    .where(
      and(
        eq(schema.integrationConnections.id, connId),
        eq(schema.integrationConnections.workspaceId, workspaceId),
      ),
    )
    .limit(1);

  if (!row) throw new IntegrationNotFoundError();
  return rowToConnection(row);
}

export async function updateConnection(
  db: Db,
  workspaceId: string,
  connId: string,
  patch: { label?: string; config?: Record<string, unknown>; status?: string },
): Promise<IntegrationConnection> {
  const existing = await getConnection(db, workspaceId, connId);

  const [row] = await db
    .update(schema.integrationConnections)
    .set({
      label: patch.label ?? existing.label,
      config: patch.config ?? existing.config,
      status: patch.status ?? existing.status,
    })
    .where(eq(schema.integrationConnections.id, connId))
    .returning();

  return rowToConnection(row!);
}

export async function deleteConnection(
  db: Db,
  workspaceId: string,
  connId: string,
): Promise<void> {
  const [row] = await db
    .delete(schema.integrationConnections)
    .where(
      and(
        eq(schema.integrationConnections.id, connId),
        eq(schema.integrationConnections.workspaceId, workspaceId),
      ),
    )
    .returning({ id: schema.integrationConnections.id });

  if (!row) throw new IntegrationNotFoundError();
}

export async function testConnection(
  db: Db,
  workspaceId: string,
  connId: string,
): Promise<{ ok: boolean; message: string }> {
  const conn = await getConnection(db, workspaceId, connId);

  const testPayload = {
    event: "test",
    timestamp: new Date().toISOString(),
    data: { message: `Test from QR-stu.com — ${conn.label}`, provider: conn.provider },
  };

  try {
    const response = await safeFetch(conn.config.webhookUrl as string, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(testPayload),
      signal: AbortSignal.timeout(10_000),
    });

    return {
      ok: response.ok,
      message: response.ok
        ? `Test successful (${response.status})`
        : `Test failed (${response.status}: ${await response.text().catch(() => "unknown")})`,
    };
  } catch (e) {
    return {
      ok: false,
      message: e instanceof Error ? e.message : "Unknown error",
    };
  }
}

// ─── Integration Event Dispatch ────────────────────────────

/**
 * Dispatch an event to all active integrations of matching providers.
 * Called alongside dispatchWebhookEvent for scan/qr events.
 */
export async function dispatchIntegrationEvent(
  db: Db,
  event: string,
  data: Record<string, unknown> & { workspaceId: string },
): Promise<void> {
  if (typeof data.workspaceId !== "string" || !data.workspaceId.trim()) throw new Error("workspaceId required");
  const integrations = await db
    .select()
    .from(schema.integrationConnections)
    .where(and(
      eq(schema.integrationConnections.workspaceId, data.workspaceId),
      eq(schema.integrationConnections.status, "active"),
    ));

  await Promise.allSettled(
    integrations.map((conn) => sendIntegrationEvent(db, conn, event, data)),
  );
}

async function sendIntegrationEvent(
  db: Db,
  conn: typeof schema.integrationConnections.$inferSelect,
  event: string,
  data: Record<string, unknown>,
): Promise<void> {
  const config = conn.config as Record<string, unknown>;
  const webhookUrl = config.webhookUrl as string | undefined;

  if (!webhookUrl) return;

  const payload = {
    event,
    timestamp: new Date().toISOString(),
    data,
    source: `xqr_${conn.provider}`,
  };

  try {
    // Format payload for Slack (Slack requires specific message format)
    let body: string;
    if (conn.provider === "slack") {
      body = JSON.stringify({
        text: `*${event}*\n${JSON.stringify(data, null, 2)}`,
        username: "QR-stu.com",
        icon_emoji: ":qr:",
      });
    } else {
      body = JSON.stringify(payload);
    }

    await safeFetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      signal: AbortSignal.timeout(10_000),
    });

    // Update lastSyncAt
    await db.update(schema.integrationConnections)
      .set({ lastSyncAt: new Date() })
      .where(eq(schema.integrationConnections.id, conn.id))
      .catch(() => {});
  } catch {
    // Silently fail — integration delivery is best-effort
  }
}

// ─── Google Sheets ─────────────────────────────────────────

/**
 * Append a row to a Google Sheet using the Sheets API v4.
 */
export async function appendToSheet(
  accessToken: string,
  spreadsheetId: string,
  range: string,
  rows: unknown[][],
): Promise<{ ok: boolean; error?: string }> {
  try {
    const response = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${range}:append?valueInputOption=USER_ENTERED`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ values: rows }),
        signal: AbortSignal.timeout(15_000),
      },
    );

    if (!response.ok) {
      const err = await response.text().catch(() => "unknown");
      return { ok: false, error: `Sheets API error: ${response.status} ${err.slice(0, 200)}` };
    }

    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Unknown error" };
  }
}

/**
 * Refresh Google OAuth token using refresh token.
 */
export async function refreshGoogleToken(
  refreshToken: string,
): Promise<{ accessToken: string; expiresIn: number } | null> {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;

  if (!clientId || !clientSecret) return null;

  try {
    const response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
        grant_type: "refresh_token",
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (!response.ok) return null;

    const data = (await response.json()) as { access_token: string; expires_in: number };
    return { accessToken: data.access_token, expiresIn: data.expires_in };
  } catch {
    return null;
  }
}
