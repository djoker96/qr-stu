import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { randomBytes, randomUUID } from "node:crypto";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import { schema } from "@qr/db";
import { adminConfig, configureArt, availability } from "../lib/qr-art/config";
import { reserveArt, completeArt, readArtJob } from "../lib/qr-art/jobs";

const url = process.env.TEST_DATABASE_URL;
const suite = url ? describe : describe.skip;
const fixture = "art_" + randomUUID().replaceAll("-", "");
const sql = postgres(url || "postgres://unused@127.0.0.1:1/unused", { max: 6, connection: { search_path: fixture + ",public" } });
const db = drizzle(sql, { schema });
const previous = { key: process.env.QR_ART_MASTER_KEY, redis: process.env.REDIS_URL };
const credential = "art-test-value";
let id: string;

// All connections need the same private settings and models for concurrency tests.
beforeAll(async () => {
  if (!url) return;
  await sql`create schema ${sql(fixture)}`;
  for (const table of ["users", "audit_logs", "qr_art_settings", "qr_art_providers", "qr_art_jobs"]) {
    await sql`create table ${sql(fixture + "." + table)} (like ${sql("public." + table)} including all)`;
  }
  await sql`insert into qr_art_settings (id) values (1)`;
});

afterAll(async () => {
  if (url) await sql`drop schema if exists ${sql(fixture)} cascade`;
  await sql.end();
  if (!previous.key) delete process.env.QR_ART_MASTER_KEY;
  else process.env.QR_ART_MASTER_KEY = previous.key;
  if (!previous.redis) delete process.env.REDIS_URL;
  else process.env.REDIS_URL = previous.redis;
});

suite("art QR reservations", () => {
  beforeEach(async () => {
    process.env.QR_ART_MASTER_KEY = randomBytes(32).toString("hex");
    process.env.REDIS_URL ||= "redis://127.0.0.1:1";
    await sql`delete from ${sql(fixture + ".qr_art_jobs")}`;
    await sql`delete from ${sql(fixture + ".qr_art_providers")}`;
    const [user] = await db.insert(schema.users).values({ email: `${randomUUID()}@example.org` }).returning();
    id = user!.id;
    await configureArt(db, id, { action: "save", provider: "openai", key: credential, enabled: true, dailyLimit: 20, primary: true }, async () => {});
  });

  test("concurrent submits and replays only reserve one credit, failures release it", async () => {
    const request = randomUUID();
    const reserve = () => reserveArt(db, id, "openai", request);
    const attempts = await Promise.all([reserve(), reserve(), reserve()]);
    expect(attempts.map((it) => it.kind).sort()).toEqual(["duplicate", "duplicate", "reserved"]);
    expect((await availability(db, id)).quota?.remaining).toBe(2);
    expect(await readArtJob(db, randomUUID(), request)).toBeNull();
    expect(await completeArt(db, id, request, "failed")).toBe(true);
    expect(await completeArt(db, id, request, "success")).toBe(false);
    expect((await availability(db, id)).quota?.remaining).toBe(3);
    expect((await reserve()).kind).toBe("duplicate");
    expect((await adminConfig(db)).providers.find((p) => p.id === "openai")?.failed).toBe(1);
  });

  test("the free allowance survives activation of a trial and cannot be overspent", async () => {
    for (let n = 0; n < 2; n++) {
      const job = randomUUID();
      expect((await reserveArt(db, id, "openai", job)).kind).toBe("reserved");
      await completeArt(db, id, job, "success");
    }
    await db.update(schema.users).set({
      proTrialStartedAt: new Date(Date.now() - 60_000), proTrialEndsAt: new Date(Date.now() + 86_400_000),
    }).where(eq(schema.users.id, id));
    expect((await availability(db, id)).quota?.remaining).toBe(1);
    const results = await Promise.all(Array.from({ length: 5 }, () => reserveArt(db, id, "openai", randomUUID())));
    expect(results.filter((r) => r.kind === "reserved")).toHaveLength(1);
    expect((await availability(db, id)).quota?.remaining).toBe(0);
  });

  test("server enforces available models, site spending cap and no credential in admin or audit", async () => {
    expect((await reserveArt(db, id, "grok", randomUUID())).kind).toBe("unavailable");
    const update = { action: "save", provider: "openai", key: "", dailyLimit: 1, primary: false, enabled: true } as const;
    await configureArt(db, id, update);
    expect((await availability(db, null)).providers).toEqual(["openai"]);
    const job = randomUUID();
    await reserveArt(db, id, "openai", job);
    await completeArt(db, id, job, "failed");
    expect((await reserveArt(db, id, "openai", randomUUID())).kind).toBe("unavailable");
    expect((await availability(db, null)).providers).toHaveLength(0);
    const admin = await adminConfig(db);
    const audit = await db.select().from(schema.auditLogs).where(eq(schema.auditLogs.actorUserId, id));
    expect(JSON.stringify([admin, audit])).not.toContain(credential);
    await configureArt(db, id, { ...update, enabled: false, dailyLimit: 20 });
    expect((await availability(db, id)).providers).toHaveLength(0);
  });
});

suite("AI generation", () => {
  test("an invalid model response or unavailable result storage releases the credit, a saved PNG decodes", async () => {
    process.env.QR_ART_MASTER_KEY = randomBytes(32).toString("hex");
    process.env.REDIS_URL ||= "redis://127.0.0.1:1";
    const [user] = await db.insert(schema.users).values({ email: `${randomUUID()}@example.org` }).returning();
    const userId = user!.id;
    await configureArt(db, userId, { action: "save", provider: "google", key: credential, dailyLimit: 100000, enabled: true, primary: true }, async () => {});
    const { finishGeneration, normalizeUpload } = await import("../lib/qr-art/generate");
    const sharp = (await import("sharp")).default;
    const jsQR = (await import("jsqr")).default;
    const image = await sharp({ create: { width: 321, height: 280, channels: 3, background: "#3074a9" } }).png().toBuffer();
    const png = await normalizeUpload(image.toString("base64"));
    expect(await normalizeUpload(Buffer.from("<svg/>").toString("base64"))).toBeNull();
    const target = "https://example.org/exact?x=27";
    for (const outcome of ["invalid", "unavailable", "success"]) {
      const job = randomUUID();
      const reservation = await reserveArt(db, userId, "google", job);
      if (reservation.kind !== "reserved" || !png) throw new Error("unexpected reservation failure");
      const save = async (_key: string, value: string) => {
        if (outcome === "unavailable") throw new Error("storage failure");
        const output = Buffer.from(JSON.parse(value).png, "base64");
        const pixels = await sharp(output).ensureAlpha().raw().toBuffer();
        expect(jsQR(new Uint8ClampedArray(pixels), 1200, 1200)?.data).toBe(target);
      };
      await finishGeneration(db, { id: job, userId, provider: "google", url: target, style: "3d", blend: 65 },
        reservation.encryptedKey, png, save, async () => outcome === "invalid" ? Buffer.from("bad") : image);
      expect(await readArtJob(db, userId, job)).toBe(outcome === "success" ? "success" : "failed");
    }
    expect((await availability(db, userId)).quota?.remaining).toBe(2);
  });
});
