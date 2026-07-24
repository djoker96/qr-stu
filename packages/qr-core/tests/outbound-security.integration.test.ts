import { afterAll, afterEach, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { schema } from "@qr/db";
import { createConnection, testConnection } from "../src/integration.ts";
import { createWebhookEndpoint, testWebhookEndpoint } from "../src/webhook.ts";

const url = process.env.DATABASE_URL ?? "postgres://qr:qr@localhost:5432/qr_saas";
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
  await sql`TRUNCATE integration_connections, workspace_members, workspaces, users RESTART IDENTITY CASCADE`;
});

afterEach(() => {
  globalThis.fetch = originalFetch;
});

afterAll(async () => {
  await sql.end();
});

async function createWorkspace() {
  const [owner] = await db.insert(schema.users).values({ email: "outbound-security@example.com" }).returning();
  const [workspace] = await db.insert(schema.workspaces).values({
    name: "Outbound security",
    ownerId: owner!.id,
  }).returning();
  return workspace!;
}

d("outbound integration security", () => {
  test("integration test hook không gọi cloud metadata URL", async () => {
    const workspace = await createWorkspace();
    const connection = await createConnection(db, workspace.id, "zapier", "Metadata probe", {
      webhookUrl: "https://169.254.169.254/latest/meta-data/",
    });
    globalThis.fetch = (async () => new Response("metadata-secret", { status: 200 })) as unknown as typeof fetch;

    const result = await testConnection(db, workspace.id, connection.id);

    expect(result.ok).toBe(false);
    expect(result.message).toContain("public HTTPS");
  });

  test("webhook test không gọi cloud metadata URL", async () => {
    const workspace = await createWorkspace();
    const endpoint = await createWebhookEndpoint(db, workspace.id, {
      name: "Metadata probe",
      url: "https://169.254.169.254/latest/meta-data/",
      events: ["scan.created"],
    });
    globalThis.fetch = (async () => new Response("metadata-secret", { status: 200 })) as unknown as typeof fetch;

    const delivery = await testWebhookEndpoint(db, workspace.id, endpoint.id);

    expect(delivery.status).toBe("failed");
    expect(delivery.responseBody).toContain("public HTTPS");
  });
});
