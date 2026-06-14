import { test, expect, describe } from "bun:test";
import { visitorHash, ymdUtc } from "../src/visitor.ts";

describe("visitor hash", () => {
  const salt = "20260614-salt";

  test("deterministic: cùng input -> cùng hash", async () => {
    const a = await visitorHash("1.2.3.4", "Mozilla", salt);
    const b = await visitorHash("1.2.3.4", "Mozilla", salt);
    expect(a).toBe(b);
    expect(a).toHaveLength(64); // SHA-256 hex
  });

  test("khác salt -> khác hash (chống cross-day linkage)", async () => {
    const a = await visitorHash("1.2.3.4", "Mozilla", "salt-A");
    const b = await visitorHash("1.2.3.4", "Mozilla", "salt-B");
    expect(a).not.toBe(b);
  });

  test("khác IP/UA -> khác hash", async () => {
    const base = await visitorHash("1.2.3.4", "Mozilla", salt);
    expect(await visitorHash("9.9.9.9", "Mozilla", salt)).not.toBe(base);
    expect(await visitorHash("1.2.3.4", "Chrome", salt)).not.toBe(base);
  });

  test("hash KHÔNG chứa IP thô", async () => {
    const h = await visitorHash("1.2.3.4", "Mozilla", salt);
    expect(h).not.toContain("1.2.3.4");
  });

  test("ymdUtc theo UTC", () => {
    expect(ymdUtc(new Date("2026-06-14T23:59:59Z"))).toBe("20260614");
    expect(ymdUtc(new Date("2026-01-05T00:00:00Z"))).toBe("20260105");
  });
});
