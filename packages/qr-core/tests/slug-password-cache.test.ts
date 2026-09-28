import { describe, expect, test } from "bun:test";
import { generateSlug } from "../src/slug.ts";
import { hashQrPassword, verifyQrPassword } from "../src/password.ts";
import { buildCachePayload, type CachedQrPayload } from "../src/cache.ts";

describe("slug (Task 3)", () => {
  test("format base62 đúng độ dài", () => {
    const s = generateSlug();
    expect(s.length).toBe(7);
    expect(/^[0-9a-zA-Z]{7}$/.test(s)).toBe(true);
  });
  test("custom length", () => {
    expect(generateSlug(10).length).toBe(10);
  });
  test("hai slug khác nhau (xác suất)", () => {
    expect(generateSlug()).not.toBe(generateSlug());
  });
});

describe("password QR (Task 4)", () => {
  test("hash + verify round-trip", async () => {
    const { hash, salt } = await hashQrPassword("mypass");
    expect(await verifyQrPassword("mypass", hash, salt)).toBe(true);
    expect(await verifyQrPassword("wrong", hash, salt)).toBe(false);
  });
  test("salt per-QR khác nhau, không lưu plaintext", async () => {
    const a = await hashQrPassword("same");
    const b = await hashQrPassword("same");
    expect(a.salt).not.toBe(b.salt);
    expect(a.hash).not.toBe(b.hash);
    expect(a.hash).not.toContain("same");
  });
});

describe("cache payload (Task 5) — contract khớp CachedQr", () => {
  const base = {
    id: "qr-1",
    status: "active" as const,
    fallbackUrl: null,
    expiresAt: null,
    scanLimit: null,
    passwordHash: null,
    passwordSalt: null,
  };

  test("base field bắt buộc (qrId/destination/status) — khớp CachedQr edge", () => {
    const p = buildCachePayload(base as never, "https://x.vn");
    expect(p.qrId).toBe("qr-1");
    expect(p.destination).toBe("https://x.vn");
    expect(p.status).toBe("active");
    // không có optional → undefined
    expect(p.expiresAt).toBeUndefined();
    expect(p.passwordHash).toBeUndefined();
  });

  test("field mở rộng được set khi có", () => {
    const qr = {
      ...base,
      fallbackUrl: "https://fb.vn",
      expiresAt: new Date("2026-12-31T00:00:00Z"),
      scanLimit: 100,
      passwordHash: "h",
      passwordSalt: "s",
    };
    const p: CachedQrPayload = buildCachePayload(qr as never, "https://x.vn");
    expect(p.fallback).toBe("https://fb.vn");
    expect(p.expiresAt).toBe("2026-12-31T00:00:00.000Z");
    expect(p.scanLimit).toBe(100);
    expect(p.passwordHash).toBe("h");
    expect(p.passwordSalt).toBe("s");
  });

  test("password chỉ set khi có cả hash + salt", () => {
    const qr = { ...base, passwordHash: "h", passwordSalt: null };
    const p = buildCachePayload(qr as never, "u");
    expect(p.passwordHash).toBeUndefined();
  });
});
