/**
 * TDD: A/B testing — variant selection + test lifecycle
 */
import { describe, expect, test } from "bun:test";
import { selectVariant } from "../src/ab-test.ts";
import type { AbTestVariant } from "../src/ab-test.ts";

function makeV(id: string, name: string, destination: string, weight: number): AbTestVariant {
  return { id, abTestId: "t1", name, destination, weight, createdAt: new Date() };
}

describe("selectVariant", () => {
  test("returns null for empty variants", () => {
    expect(selectVariant([], "hash-123")).toBeNull();
  });

  test("returns only variant when single variant", () => {
    const v = makeV("v1", "A", "https://a.com", 100);
    const result = selectVariant([v], "hash-xyz");
    expect(result).not.toBeNull();
    expect(result!.id).toBe("v1");
  });

  test("same visitor gets same variant (deterministic)", () => {
    const variants = [
      makeV("v1", "Control", "https://a.com", 50),
      makeV("v2", "Variant", "https://b.com", 50),
    ];
    const r1 = selectVariant(variants, "visitor-abc");
    const r2 = selectVariant(variants, "visitor-abc");
    expect(r1!.id).toBe(r2!.id);
  });

  test("two visitors can get different variants", () => {
    const variants = [
      makeV("v1", "A", "https://a.com", 50),
      makeV("v2", "B", "https://b.com", 50),
    ];
    const results = new Set<string>();
    for (let i = 0; i < 100; i++) {
      const r = selectVariant(variants, `visitor-${i}`);
      results.add(r!.id);
    }
    // With 100 visitors and 2 variants, high probability both are hit
    expect(results.size).toBe(2);
  });

  test("weight 100/0 means all visitors get first variant", () => {
    const variants = [
      makeV("v1", "A", "https://a.com", 100),
      makeV("v2", "B", "https://b.com", 0),
    ];
    for (let i = 0; i < 50; i++) {
      expect(selectVariant(variants, `visitor-${i}`)!.id).toBe("v1");
    }
  });

  test("handles zero total weight gracefully", () => {
    const variants = [
      makeV("v1", "A", "https://a.com", 0),
      makeV("v2", "B", "https://b.com", 0),
    ];
    // Should return first variant
    expect(selectVariant(variants, "test")!.id).toBe("v1");
  });
});
