import { afterAll, beforeEach, describe, expect, mock, test } from "bun:test";
import { createHmac } from "node:crypto";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { schema } from "@qr/db";

const send = mock(async (_url: string, _init: RequestInit) => new Response("ok"));
mock.module("@qr/security", () => ({ safeFetch: send }));
const { dispatchWebhookEvent } = await import("../src/webhook.ts");
const { dispatchIntegrationEvent } = await import("../src/integration.ts");
const sql = postgres(process.env.TEST_DATABASE_URL ?? "", { max: 1 });
const db = drizzle(sql, { schema });
const HAS_DB = await sql`select 1`.then(() => true, () => false);
const d = HAS_DB ? describe : describe.skip;
beforeEach(async () => {
  send.mockClear();
  if (HAS_DB) await sql`TRUNCATE users RESTART IDENTITY CASCADE`;
});
afterAll(async () => { await sql.end(); });

d("outgoing event tenant isolation", () => {
  test("only matching active endpoints in the event workspace receive signed payloads", async () => {
    const [owner] = await db.insert(schema.users).values({ email: "webhook@security.test" }).returning();
    const [a, b] = await db.insert(schema.workspaces).values([
      { name: "A", ownerId: owner!.id }, { name: "B", ownerId: owner!.id },
    ]).returning();
    const [endpoint] = await db.insert(schema.webhookEndpoints).values([
      { workspaceId: a!.id, name: "A", url: "https://a.example", secret: "test-secret", events: ["qr.created"] },
      { workspaceId: b!.id, name: "B", url: "https://b.example", secret: "other-secret", events: ["qr.created"] },
      { workspaceId: a!.id, name: "Paused", url: "https://paused.example", secret: "paused", events: ["qr.created"], status: "paused" },
      { workspaceId: a!.id, name: "Other event", url: "https://other.example", secret: "other", events: ["qr.deleted"] },
    ]).returning();
    await dispatchWebhookEvent(db, "qr.created", { workspaceId: a!.id, qrId: "qr-a" });
    expect(send).toHaveBeenCalledTimes(1);
    const [url, init] = send.mock.calls[0]!;
    expect(url).toBe("https://a.example");
    expect(new Headers(init.headers).get("X-Webhook-Signature")).toBe(createHmac("sha256", "test-secret").update(init.body as string).digest("hex"));
    const deliveries = await db.select().from(schema.webhookDeliveries);
    expect(deliveries).toHaveLength(1);
    expect(deliveries[0]).toMatchObject({ endpointId: endpoint!.id, status: "success" });

    await db.insert(schema.integrationConnections).values([
      { workspaceId: a!.id, provider: "zapier", label: "A", config: { webhookUrl: "https://integration-a.example" } },
      { workspaceId: b!.id, provider: "zapier", label: "B", config: { webhookUrl: "https://integration-b.example" } },
    ]);
    send.mockClear();
    await dispatchIntegrationEvent(db, "qr.created", { workspaceId: a!.id });
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]![0]).toBe("https://integration-a.example");

    send.mockClear();
    for (const data of [{}, { workspaceId: null }, { workspaceId: "" }]) {
      await expect(dispatchWebhookEvent(db, "qr.created", data as { workspaceId: string })).rejects.toThrow("workspaceId required");
      await expect(dispatchIntegrationEvent(db, "qr.created", data as { workspaceId: string })).rejects.toThrow("workspaceId required");
    }
    expect(send).not.toHaveBeenCalled();
  });
});
