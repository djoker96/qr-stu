import { afterEach, describe, expect, test } from "bun:test";
import { TurnstileVerifier } from "../src/turnstile.ts";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe("TurnstileVerifier", () => {
  test("fail-closed khi dịch vụ CAPTCHA không kết nối được", async () => {
    globalThis.fetch = (() =>
      Promise.reject(new Error("network unavailable"))) as unknown as typeof fetch;

    const verifier = new TurnstileVerifier("test-secret");

    expect(await verifier.verify("token", "203.0.113.10")).toBe(false);
  });
});
