import { beforeEach, describe, expect, mock, test } from "bun:test";

const ingest = mock(async (db: unknown, envelopes: unknown[]) => { void db; void envelopes; });
mock.module("@qr/qr-core", () => ({
  processScanEnvelopes: ingest,
  isScanEnvelope: (value: unknown) => {
    const envelope = value as { messageId?: unknown; event?: { qrId?: unknown; ts?: unknown } };
    return typeof envelope?.messageId === "string"
      && envelope.messageId.length > 0
      && typeof envelope.event?.qrId === "string"
      && typeof envelope.event?.ts === "string"
      && Number.isFinite(Date.parse(envelope.event.ts));
  },
}));
mock.module("@qr/db", () => ({ getDb: () => ({ name: "db" }) }));

const { POST } = await import("./route.ts");

function request(body: unknown, secret = "test-secret") {
  return new Request("http://localhost/api/internal/scans", {
    method: "POST",
    headers: { "content-type": "application/json", "x-internal-secret": secret },
    body: JSON.stringify(body),
  });
}

const envelope = {
  messageId: "message-1",
  event: {
    qrId: "qr-1",
    isBot: false,
    visitorHash: "hash",
    country: "VN",
    ua: "Mozilla/5.0",
    ts: "2026-09-11T00:00:00.000Z",
  },
};

describe("POST internal scan ingest", () => {
  beforeEach(() => {
    process.env.INTERNAL_SECRET = "test-secret";
    ingest.mockClear();
  });

  test("rejects invalid credentials and payloads", async () => {
    expect((await POST(request([envelope], "wrong"))).status).toBe(401);
    expect((await POST(request([{ messageId: "", event: {} }]))).status).toBe(400);
    expect(ingest).not.toHaveBeenCalled();
  });

  test("passes a validated batch to the idempotent ingester", async () => {
    const response = await POST(request([envelope]));
    expect(response.status).toBe(202);
    expect(ingest).toHaveBeenCalledTimes(1);
    expect(ingest.mock.calls[0]?.[1]).toEqual([envelope]);
  });
});
