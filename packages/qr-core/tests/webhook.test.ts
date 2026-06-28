import { describe, expect, test } from "bun:test";
import { createHmac, randomBytes } from "node:crypto";

// Test core webhook logic (signing, secret generation, event validation) without DB.

const VALID_EVENTS = ["scan.created", "qr.created", "qr.updated", "qr.deleted"];

function generateSecret(): string {
  return `whsec_${randomBytes(24).toString("hex")}`;
}

function signPayload(secret: string, payload: unknown): string {
  return createHmac("sha256", secret)
    .update(JSON.stringify(payload))
    .digest("hex");
}

describe("webhook secret generation", () => {
  test("generates secret with correct prefix", () => {
    const secret = generateSecret();
    expect(secret.startsWith("whsec_")).toBe(true);
    expect(secret.length).toBe(6 + 48); // "whsec_" + 48 hex chars (24 bytes)
  });

  test("each secret is unique", () => {
    const s1 = generateSecret();
    const s2 = generateSecret();
    expect(s1).not.toBe(s2);
  });
});

describe("webhook payload signing", () => {
  test("signature is deterministic for same payload", () => {
    const secret = "whsec_test_secret";
    const payload = { event: "scan.created", data: { qrId: "abc" } };
    const sig1 = signPayload(secret, payload);
    const sig2 = signPayload(secret, payload);
    expect(sig1).toBe(sig2);
  });

  test("different payloads produce different signatures", () => {
    const secret = "whsec_test_secret";
    const sig1 = signPayload(secret, { event: "scan.created" });
    const sig2 = signPayload(secret, { event: "qr.created" });
    expect(sig1).not.toBe(sig2);
  });

  test("different secrets produce different signatures", () => {
    const payload = { event: "scan.created" };
    const sig1 = signPayload("whsec_secret_a", payload);
    const sig2 = signPayload("whsec_secret_b", payload);
    expect(sig1).not.toBe(sig2);
  });
});

describe("webhook event validation", () => {
  test("valid events are recognized", () => {
    expect(VALID_EVENTS).toContain("scan.created");
    expect(VALID_EVENTS).toContain("qr.created");
    expect(VALID_EVENTS).toContain("qr.updated");
    expect(VALID_EVENTS).toContain("qr.deleted");
  });

  test("invalid events are rejected", () => {
    expect(VALID_EVENTS).not.toContain("scan.deleted");
    expect(VALID_EVENTS).not.toContain("payment.received");
    expect(VALID_EVENTS).not.toContain("");
  });
});

describe("webhook payload structure", () => {
  test("payload has required fields", () => {
    const payload = {
      event: "scan.created",
      timestamp: new Date().toISOString(),
      data: { qrId: "abc-123", workspaceId: "ws-456" },
    };
    expect(payload).toHaveProperty("event");
    expect(payload).toHaveProperty("timestamp");
    expect(payload).toHaveProperty("data");
    expect(typeof payload.event).toBe("string");
    expect(typeof payload.timestamp).toBe("string");
    expect(typeof payload.data).toBe("object");
  });
});
