/**
 * Outgoing webhooks for workspace event notifications.
 *
 * Events: scan.created, qr.created, qr.updated, qr.deleted
 * Delivery: HMAC-SHA256 signed POST to configured URLs
 */

import { createHmac, randomBytes } from "node:crypto";
import { eq, and, inArray } from "drizzle-orm";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";
import { safeFetch } from "@qr/security";

// ─── Types ──────────────────────────────────────────────────

export interface WebhookEndpoint {
  id: string;
  workspaceId: string;
  name: string;
  url: string;
  secret: string;
  events: string[];
  status: "active" | "paused";
  lastTriggeredAt: Date | null;
  createdAt: Date;
}

export interface WebhookDelivery {
  id: string;
  endpointId: string;
  event: string;
  status: "pending" | "success" | "failed";
  requestBody: unknown;
  responseStatus: number | null;
  responseBody: string | null;
  retryCount: number;
  createdAt: Date;
}

export interface WebhookPayload {
  event: string;
  timestamp: string;
  data: Record<string, unknown>;
}

export type WebhookEventType = "scan.created" | "qr.created" | "qr.updated" | "qr.deleted";

const VALID_EVENTS: WebhookEventType[] = [
  "scan.created",
  "qr.created",
  "qr.updated",
  "qr.deleted",
];

// ─── Errors ──────────────────────────────────────────────────

export class WebhookNotFoundError extends Error {
  constructor() {
    super("Webhook endpoint not found");
    this.name = "WebhookNotFoundError";
  }
}

export class WebhookInvalidEventError extends Error {
  constructor(event: string) {
    super(`Invalid webhook event: ${event}`);
    this.name = "WebhookInvalidEventError";
  }
}

// ─── Helpers ────────────────────────────────────────────────

function generateSecret(): string {
  return `whsec_${randomBytes(24).toString("hex")}`;
}

function signPayload(secret: string, payload: WebhookPayload): string {
  return createHmac("sha256", secret)
    .update(JSON.stringify(payload))
    .digest("hex");
}

function recordFromRow(row: typeof schema.webhookEndpoints.$inferSelect): WebhookEndpoint {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    name: row.name,
    url: row.url,
    secret: row.secret,
    events: row.events,
    status: row.status as "active" | "paused",
    lastTriggeredAt: row.lastTriggeredAt,
    createdAt: row.createdAt,
  };
}

function deliveryFromRow(row: typeof schema.webhookDeliveries.$inferSelect): WebhookDelivery {
  return {
    id: row.id,
    endpointId: row.endpointId,
    event: row.event,
    status: row.status as "pending" | "success" | "failed",
    requestBody: row.requestBody,
    responseStatus: row.responseStatus,
    responseBody: row.responseBody,
    retryCount: row.retryCount,
    createdAt: row.createdAt,
  };
}

// ─── CRUD ───────────────────────────────────────────────────

export async function createWebhookEndpoint(
  db: Db,
  workspaceId: string,
  input: { name: string; url: string; events: string[] },
): Promise<WebhookEndpoint & { secret: string }> {
  // Validate events
  for (const ev of input.events) {
    if (!VALID_EVENTS.includes(ev as WebhookEventType)) {
      throw new WebhookInvalidEventError(ev);
    }
  }

  const secret = generateSecret();
  const [row] = await db
    .insert(schema.webhookEndpoints)
    .values({
      workspaceId,
      name: input.name,
      url: input.url,
      secret,
      events: input.events,
      status: "active",
    })
    .returning();

  if (!row) throw new Error("Failed to create webhook endpoint");
  return { ...recordFromRow(row), secret };
}

export async function listWebhookEndpoints(
  db: Db,
  workspaceId: string,
): Promise<WebhookEndpoint[]> {
  const rows = await db
    .select()
    .from(schema.webhookEndpoints)
    .where(eq(schema.webhookEndpoints.workspaceId, workspaceId))
    .orderBy(schema.webhookEndpoints.createdAt);

  return rows.map(recordFromRow);
}

export async function getWebhookEndpoint(
  db: Db,
  workspaceId: string,
  endpointId: string,
): Promise<WebhookEndpoint> {
  const [row] = await db
    .select()
    .from(schema.webhookEndpoints)
    .where(
      and(
        eq(schema.webhookEndpoints.id, endpointId),
        eq(schema.webhookEndpoints.workspaceId, workspaceId),
      ),
    )
    .limit(1);

  if (!row) throw new WebhookNotFoundError();
  return recordFromRow(row);
}

export async function updateWebhookEndpoint(
  db: Db,
  workspaceId: string,
  endpointId: string,
  patch: { name?: string; url?: string; events?: string[]; status?: "active" | "paused" },
): Promise<WebhookEndpoint> {
  const existing = await getWebhookEndpoint(db, workspaceId, endpointId);

  // Validate events if changing
  if (patch.events) {
    for (const ev of patch.events) {
      if (!VALID_EVENTS.includes(ev as WebhookEventType)) {
        throw new WebhookInvalidEventError(ev);
      }
    }
  }

  const [row] = await db
    .update(schema.webhookEndpoints)
    .set({
      name: patch.name ?? existing.name,
      url: patch.url ?? existing.url,
      events: patch.events ?? existing.events,
      status: patch.status ?? existing.status,
    })
    .where(eq(schema.webhookEndpoints.id, endpointId))
    .returning();

  return recordFromRow(row!);
}

export async function deleteWebhookEndpoint(
  db: Db,
  workspaceId: string,
  endpointId: string,
): Promise<void> {
  const [row] = await db
    .delete(schema.webhookEndpoints)
    .where(
      and(
        eq(schema.webhookEndpoints.id, endpointId),
        eq(schema.webhookEndpoints.workspaceId, workspaceId),
      ),
    )
    .returning({ id: schema.webhookEndpoints.id });

  if (!row) throw new WebhookNotFoundError();
}

// ─── Delivery Engine ────────────────────────────────────────

/**
 * Send a webhook event to all active endpoints subscribed to this event type.
 * Fire-and-forget: logs delivery result, does not block the caller.
 */
export async function dispatchWebhookEvent(
  db: Db,
  event: WebhookEventType,
  data: Record<string, unknown> & { workspaceId: string },
): Promise<void> {
  if (typeof data.workspaceId !== "string" || !data.workspaceId.trim()) throw new Error("workspaceId required");
  // Scope delivery before loading endpoints or recording their payloads.
  const endpoints = await db
    .select()
    .from(schema.webhookEndpoints)
    .where(
      and(
        eq(schema.webhookEndpoints.workspaceId, data.workspaceId),
        eq(schema.webhookEndpoints.status, "active"),
      ),
    );

  // Filter in JS since Drizzle array containment can be tricky
  const matching = endpoints.filter((ep) => ep.events.includes(event));

  const payload: WebhookPayload = {
    event,
    timestamp: new Date().toISOString(),
    data,
  };

  // Fire deliveries concurrently
  await Promise.allSettled(
    matching.map((ep) => deliverWebhook(db, ep, payload)),
  );
}

async function deliverWebhook(
  db: Db,
  endpoint: typeof schema.webhookEndpoints.$inferSelect,
  payload: WebhookPayload,
): Promise<void> {
  const signature = signPayload(endpoint.secret, payload);
  const body = JSON.stringify(payload);

  // Log delivery record
  const [delivery] = await db
    .insert(schema.webhookDeliveries)
    .values({
      endpointId: endpoint.id,
      event: payload.event,
      requestBody: payload as unknown as Record<string, unknown>,
      status: "pending",
    })
    .returning();

  if (!delivery) return;

  try {
    const response = await safeFetch(endpoint.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Webhook-Signature": signature,
        "X-Webhook-Event": payload.event,
        "User-Agent": "QR-stu.com-Webhook/1.0",
      },
      body,
      signal: AbortSignal.timeout(10_000), // 10s timeout
    });

    const responseBody = await response.text();

    // Update delivery record
    await db
      .update(schema.webhookDeliveries)
      .set({
        status: response.ok ? "success" : "failed",
        responseStatus: response.status,
        responseBody: responseBody.slice(0, 2000), // truncate long responses
      })
      .where(eq(schema.webhookDeliveries.id, delivery.id));

    // Update lastTriggeredAt on endpoint
    await db
      .update(schema.webhookEndpoints)
      .set({ lastTriggeredAt: new Date() })
      .where(eq(schema.webhookEndpoints.id, endpoint.id));

    // If failed, try up to 2 more times (exponential backoff)
    if (!response.ok && delivery.retryCount < 2) {
      await retryDelivery(db, delivery.id, endpoint, payload, delivery.retryCount + 1);
    }
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : String(err);

    await db
      .update(schema.webhookDeliveries)
      .set({
        status: "failed",
        responseBody: errorMsg.slice(0, 2000),
      })
      .where(eq(schema.webhookDeliveries.id, delivery.id));

    // Retry on network errors too
    if (delivery.retryCount < 2) {
      await retryDelivery(db, delivery.id, endpoint, payload, delivery.retryCount + 1);
    }
  }
}

async function retryDelivery(
  db: Db,
  deliveryId: string,
  endpoint: typeof schema.webhookEndpoints.$inferSelect,
  payload: WebhookPayload,
  retryCount: number,
): Promise<void> {
  // Exponential backoff: wait 5s, then 30s
  const delay = retryCount === 1 ? 5_000 : 30_000;
  await new Promise((resolve) => setTimeout(resolve, delay));

  const signature = signPayload(endpoint.secret, payload);
  const body = JSON.stringify(payload);

  try {
    const response = await safeFetch(endpoint.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Webhook-Signature": signature,
        "X-Webhook-Event": payload.event,
        "User-Agent": "QR-stu.com-Webhook/1.0",
      },
      body,
      signal: AbortSignal.timeout(10_000),
    });

    const responseBody = await response.text();

    await db
      .update(schema.webhookDeliveries)
      .set({
        status: response.ok ? "success" : "failed",
        responseStatus: response.status,
        responseBody: responseBody.slice(0, 2000),
        retryCount,
      })
      .where(eq(schema.webhookDeliveries.id, deliveryId));

    await db
      .update(schema.webhookEndpoints)
      .set({ lastTriggeredAt: new Date() })
      .where(eq(schema.webhookEndpoints.id, endpoint.id));
  } catch {
    await db
      .update(schema.webhookDeliveries)
      .set({
        status: "failed",
        retryCount,
      })
      .where(eq(schema.webhookDeliveries.id, deliveryId));
  }
}

/**
 * List recent deliveries for an endpoint.
 */
export async function listWebhookDeliveries(
  db: Db,
  endpointId: string,
  limit: number = 20,
): Promise<WebhookDelivery[]> {
  const rows = await db
    .select()
    .from(schema.webhookDeliveries)
    .where(eq(schema.webhookDeliveries.endpointId, endpointId))
    .orderBy(schema.webhookDeliveries.createdAt)
    .limit(limit);

  return rows.map(deliveryFromRow);
}

/**
 * Test a webhook endpoint by sending a synthetic event.
 */
export async function testWebhookEndpoint(
  db: Db,
  workspaceId: string,
  endpointId: string,
): Promise<WebhookDelivery> {
  const endpoint = await getWebhookEndpoint(db, workspaceId, endpointId);

  const payload: WebhookPayload = {
    event: "scan.created",
    timestamp: new Date().toISOString(),
    data: {
      test: true,
      message: "This is a test webhook from QR-stu.com",
      endpoint: endpoint.name,
    },
  };

  const signature = signPayload(endpoint.secret, payload);
  const body = JSON.stringify(payload);

  const [delivery] = await db
    .insert(schema.webhookDeliveries)
    .values({
      endpointId: endpoint.id,
      event: "scan.created",
      requestBody: payload as unknown as Record<string, unknown>,
      status: "pending",
    })
    .returning();

  if (!delivery) throw new Error("Failed to create delivery record");

  try {
    const response = await safeFetch(endpoint.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Webhook-Signature": signature,
        "X-Webhook-Event": "scan.created",
        "User-Agent": "QR-stu.com-Webhook/1.0",
      },
      body,
      signal: AbortSignal.timeout(10_000),
    });

    const responseBody = await response.text();

    const [updated] = await db
      .update(schema.webhookDeliveries)
      .set({
        status: response.ok ? "success" : "failed",
        responseStatus: response.status,
        responseBody: responseBody.slice(0, 2000),
      })
      .where(eq(schema.webhookDeliveries.id, delivery.id))
      .returning();

    await db
      .update(schema.webhookEndpoints)
      .set({ lastTriggeredAt: new Date() })
      .where(eq(schema.webhookEndpoints.id, endpoint.id));

    return deliveryFromRow(updated!);
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : String(err);

    const [updated] = await db
      .update(schema.webhookDeliveries)
      .set({ status: "failed", responseBody: errorMsg.slice(0, 2000) })
      .where(eq(schema.webhookDeliveries.id, delivery.id))
      .returning();

    return deliveryFromRow(updated!);
  }
}

/**
 * Rotate the secret for a webhook endpoint.
 */
export async function rotateWebhookSecret(
  db: Db,
  workspaceId: string,
  endpointId: string,
): Promise<string> {
  const existing = await getWebhookEndpoint(db, workspaceId, endpointId);
  const newSecret = generateSecret();

  await db
    .update(schema.webhookEndpoints)
    .set({ secret: newSecret })
    .where(eq(schema.webhookEndpoints.id, endpointId));

  return newSecret;
}
