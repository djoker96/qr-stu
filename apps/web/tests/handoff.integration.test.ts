import { afterAll, expect, mock, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { createSession, invalidateSession } from "@qr/auth";
import { getDb, schema } from "@qr/db";
import { eq } from "drizzle-orm";

const enabled = /qr_saas_test(?:\?|$)/.test(process.env.TEST_DATABASE_URL ?? "") && Boolean(process.env.REDIS_URL);
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "";
process.env.NEXT_PUBLIC_SITE_URL = "https://site.example.test";
process.env.PUBLIC_APP_URL = process.env.NEXT_PUBLIC_APP_URL = "https://dashboard.example.test";
let jar = new Map<string, string>();
mock.module("next/headers", () => ({ cookies: async () => ({
  get: (key: string) => jar.has(key) ? { value: jar.get(key)! } : undefined,
  set: (key: string, value: string) => jar.set(key, value),
  delete: (key: string) => jar.delete(key),
}) }));
const { GET, POST } = await import("../app/api/handoff/[action]/route");
const { digest, putHandoff, takeHandoff } = await import("../lib/auth/handoff");
const { QR_DRAFT_TTL_MS } = await import("../lib/qr-draft");
const ids: string[] = [];
afterAll(async () => { if (enabled) for (const id of ids) await getDb().delete(schema.users).where(eq(schema.users.id, id)); });

test.skipIf(!enabled)("handoff is browser-bound, single-use, preserves draft expiry and cannot resurrect a revoked session", async () => {
  const [user] = await getDb().insert(schema.users).values({ email: `handoff-${randomUUID()}@e2e.test`, emailVerifiedAt: new Date() }).returning();
  ids.push(user!.id);
  const old = await createSession(getDb(), user!.id);
  const source = new Map<string, string>();
  const target = new Map([["qr_session", old.token]]);
  const call = async (action: string, body: object, host: string) => POST(new Request(`${host}/api/handoff/${action}`, {
    method: "POST", headers: { origin: host, "content-type": "application/json", "x-real-ip": "handoff-test" }, body: JSON.stringify(body),
  }), { params: Promise.resolve({ action }) });
  jar = target;
  const start = await GET(new Request("https://dashboard.example.test/api/handoff/start?next=%2Fsettings&draft=1"), { params: Promise.resolve({ action: "start" }) });
  const request = new URL(start.headers.get("location")!).searchParams.get("request");
  const now = Date.now();
  const draft = JSON.stringify({ version: 1, updatedAt: now, expiresAt: now + QR_DRAFT_TTL_MS, state: { name: "Resume", advanced: { password: "secret" } } });
  jar = source;
  const offer = await (await call("offer", { request, draft }, "https://site.example.test")).json();
  const code = new URLSearchParams(new URL(offer.url).hash.slice(1)).get("code");
  jar = new Map([["qr_handoff", "wrong-browser"]]);
  expect((await call("consume", { code }, "https://dashboard.example.test")).status).toBe(400);
  jar = target;
  const consumed = await call("consume", { code }, "https://dashboard.example.test");
  expect(consumed.status).toBe(200);
  expect(target.get("qr_session")).toBe(old.token);
  const data = await consumed.json();
  expect(JSON.parse(data.draft).state.advanced.password).toBe("");
  expect(JSON.parse(data.draft).expiresAt).toBe(now + QR_DRAFT_TTL_MS);
  expect((await call("consume", { code }, "https://dashboard.example.test")).status).toBe(400);
  jar = source;
  const ack = new URLSearchParams(new URL(data.url).hash.slice(1)).get("ack");
  const result = await (await call("ack", { code: ack }, "https://site.example.test")).json();
  expect(result.url).toBe("https://dashboard.example.test/settings");
  expect(result.draftHash).toBe(digest(draft));
  expect(source.has("qr_session")).toBe(false);

  // A code created before logout must not restore that session afterwards.
  const revokedCode = await putHandoff("offer", { binding: digest("browser"), next: "/login", draft: false, session: old.token, payload: null, draftHash: null, sourceBinding: "receipt", locale: null });
  await invalidateSession(getDb(), old.token);
  jar = new Map([["qr_handoff", "browser"]]);
  expect((await call("consume", { code: revokedCode }, "https://dashboard.example.test")).status).toBe(200);
  expect(jar.has("qr_session")).toBe(false);
  expect(await takeHandoff("offer", revokedCode)).toBeNull();
  const { getRedis } = await import("../lib/redis");
  const expired = await putHandoff("request", { binding: "browser" });
  await (await getRedis()).pExpire(`handoff:request:${digest(expired)}`, 1);
  await Bun.sleep(5);
  expect(await takeHandoff("request", expired)).toBeNull();
});

test("handoff rejects a sibling-origin POST", async () => {
  const result = await POST(new Request("https://dashboard.example.test/api/handoff/consume", { method: "POST", headers: { origin: "https://site.example.test" }, body: "{}" }), { params: Promise.resolve({ action: "consume" }) });
  expect(result.status).toBe(403);
});
