import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import crypto from "node:crypto";
import { SePayAdapter } from "../../../../../../packages/billing-core/src/payment/adapters/sepay.ts";
import { GatewayNotConfiguredError, InvalidSignatureError, InvalidWebhookError } from "../../../../../../packages/billing-core/src/payment/gateway.ts";

const ingest = mock(async (...args: unknown[]) => { void args; return { status: "processed" }; });
mock.module("@qr/db", () => ({ getDb: () => ({}) }));
mock.module("@qr/billing-core", () => ({
  getGateway: () => new SePayAdapter(),
  isGatewayName: (name: string) => name === "sepay",
  ingestWebhook: ingest,
  GatewayNotConfiguredError, InvalidSignatureError, InvalidWebhookError,
}));
const { POST } = await import("./route.ts");
const previous = { secret: process.env.SEPAY_WEBHOOK_SECRET, account: process.env.SEPAY_BANK_ACCOUNT };
beforeEach(() => {
  process.env.SEPAY_WEBHOOK_SECRET = "synthetic-route-secret";
  process.env.SEPAY_BANK_ACCOUNT = "0123456789";
  ingest.mockReset();
  ingest.mockImplementation(async () => ({ status: "processed" }));
});
afterEach(() => {
  if (previous.secret === undefined) delete process.env.SEPAY_WEBHOOK_SECRET;
  else process.env.SEPAY_WEBHOOK_SECRET = previous.secret;
  if (previous.account === undefined) delete process.env.SEPAY_BANK_ACCOUNT;
  else process.env.SEPAY_BANK_ACCOUNT = previous.account;
});
function request(tamper = false) {
  const raw = JSON.stringify({ id: 123, transferType: "in", transferAmount: 149000, accountNumber: "0123456789", transactionDate: new Date().toISOString(), code: `QR${"A".repeat(30)}` }, null, 2);
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = crypto.createHmac("sha256", "synthetic-route-secret").update(`${timestamp}.${raw}`).digest("hex");
  return new Request("https://app.example/api/webhooks/sepay", { method: "POST", headers: { "x-sepay-signature": `sha256=${signature}`, "x-sepay-timestamp": timestamp }, body: raw + (tamper ? " " : "") });
}
const context = { params: Promise.resolve({ gateway: "sepay" }) };
describe("SePay webhook HTTP contract", () => {
  test("ACKs committed events/duplicates/review records in SePay format", async () => {
    for (const status of ["processed", "duplicate", "refund_required"]) {
      ingest.mockImplementation(async () => ({ status }));
      const response = await POST(request(), context);
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ success: true });
    }
  });
  test("rejects invalid signatures before calling billing", async () => {
    const response = await POST(request(true), context);
    expect(response.status).toBe(401);
    expect(ingest).not.toHaveBeenCalled();
  });
  test("does not acknowledge persistence failure, allowing provider retry", async () => {
    ingest.mockImplementation(async () => { throw new Error("synthetic database failure"); });
    await expect(POST(request(), context)).rejects.toThrow("synthetic database failure");
  });
});
