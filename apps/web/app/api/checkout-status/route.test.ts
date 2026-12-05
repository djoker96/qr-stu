import { beforeEach, describe, expect, mock, test } from "bun:test";

const code = `QR${"A".repeat(30)}`;
const paidAt = new Date("2026-09-19T04:00:00Z");
const session = { id: "e9e2b19d-9c1b-4348-aad5-854e214c0cbe", workspaceId: "workspace-1", gateway: "sepay", gatewayOrderId: code, payContent: code, amount: 149000, currency: "VND", status: "pending" };
const payment = { id: "payment-record-1", amount: 149000, currency: "VND", planTier: "pro", billingCycle: "monthly" };
const findPayment = mock(async (): Promise<typeof payment | undefined> => payment);
const findSession = mock(async () => ({ ...session }));
const checkStatus = mock(async (...args: unknown[]) => {
  void args;
  return { status: "paid", amount: 149000, currency: "VND", providerTransactionId: "api-synthetic-uuid", occurredAt: paidAt };
});
const ingest = mock(async (...args: unknown[]) => { void args; return { status: "processed" }; });
const membership = mock(async () => "owner");
const rateLimit = mock(async () => ({ allowed: true }));
mock.module("@/lib/auth/deps", () => ({ getRateStore: () => ({}) }));
mock.module("@qr/auth", () => ({ checkRateLimit: rateLimit }));
mock.module("@qr/db", () => ({
  getDb: () => ({ query: {
    paymentSessions: { findFirst: findSession },
    subscriptions: { findFirst: async () => undefined },
    payments: { findFirst: findPayment },
  } }),
  schema: { paymentSessions: { id: "id" }, subscriptions: { id: "id", workspaceId: "workspace_id" }, payments: { sessionId: "session_id", status: "status" } },
}));
mock.module("@qr/billing-core", () => ({ getGateway: () => ({ checkStatus }), ingestWebhook: ingest }));
mock.module("@/lib/auth-guard", () => ({ getCurrentUser: async () => ({ id: "user-1" }) }));
mock.module("@/lib/workspace-guard", () => ({ requireMembership: membership }));
const { POST } = await import("./route.ts");
const request = () => new Request("https://app.example/api/checkout-status", { method: "POST", body: JSON.stringify({ sessionId: session.id, force: true }) });

beforeEach(() => {
  findPayment.mockReset();
  findPayment.mockImplementation(async () => payment);
  findSession.mockReset();
  findSession.mockImplementation(async () => ({ ...session }));
  checkStatus.mockClear();
  ingest.mockReset();
  ingest.mockImplementation(async () => ({ status: "processed" }));
  membership.mockClear();
  rateLimit.mockReset();
  rateLimit.mockImplementation(async () => ({ allowed: true }));
});
describe("SePay manual reconciliation", () => {
  test("passes stored code/amount and provider time, reporting only persisted paid status", async () => {
    findSession.mockResolvedValueOnce({ ...session }).mockResolvedValueOnce({ ...session, status: "paid" });
    expect(await (await POST(request())).json()).toEqual({ status: "paid", purchase: { ...payment, id: undefined, transactionId: payment.id } });
    expect(checkStatus).toHaveBeenCalledWith(code, { amount: 149000, orderId: session.id });
    expect(ingest.mock.calls[0]?.[1]).toMatchObject({ paymentCode: code, orderId: session.id, amount: 149000, occurredAt: paidAt });
    expect(membership).toHaveBeenCalledWith("user-1", "workspace-1", "billing:write");
  });
  test("does not return purchase data for a paid session without a successful payment record", async () => {
    findSession.mockResolvedValueOnce({ ...session, status: "paid" });
    findPayment.mockResolvedValueOnce(undefined);
    expect(await (await POST(request())).json()).toEqual({ status: "paid" });
  });

  test("expired sessions cannot report a purchase", async () => {
    findSession.mockResolvedValueOnce({ ...session, status: "expired" });
    expect(await (await POST(request())).json()).toEqual({ status: "expired" });
    expect(findPayment).not.toHaveBeenCalled();
  });

  test("a duplicate review event is not mistaken for a paid session", async () => {
    ingest.mockImplementation(async () => ({ status: "duplicate" }));
    expect(await (await POST(request())).json()).toEqual({ status: "pending" });
  });
  test("provider failures are errors rather than unpaid payments", async () => {
    checkStatus.mockRejectedValueOnce(new Error("provider unavailable"));
    const response = await POST(request());
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ status: "unknown", error: "reconciliation_unavailable" });
    expect(ingest).not.toHaveBeenCalled();
  });
  test("multiple tabs cannot repeatedly call the provider for the same session", async () => {
    rateLimit.mockImplementation(async () => ({ allowed: false }));
    expect(await (await POST(request())).json()).toEqual({ status: "pending", throttled: true });
    expect(checkStatus).not.toHaveBeenCalled();
  });
});
