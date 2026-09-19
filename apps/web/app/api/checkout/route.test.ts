import { beforeEach, describe, expect, mock, test } from "bun:test";

const mockPrepareCheckout = mock((...args: [unknown, unknown]) => {
  void args;
  return Promise.resolve({
  sessionId: "session-1",
  gateway: "sepay",
  originalAmount: 229_000,
  discountAmount: 0,
  creditApplied: 0,
  amount: 229_000,
  couponCode: undefined,
  payContent: "QRSAAS PREMIUM SESSION-1",
  qrPayload: "",
  qrImage: "https://vietqr.app/img?acc=0123456789&bank=VCB&amount=229000&des=QR0123456789ABCDEF0123456789ABCD",
  gatewayOrderId: "order-1",
  currency: "VND",
  checkoutType: "qr",
  expiresAt: new Date("2026-09-15T01:00:00Z"),
  subscriptionId: "subscription-1",
  });
});

class MockBillingError extends Error {}

mock.module("@qr/db", () => ({
  getDb: () => ({ query: { subscriptions: { findFirst: () => Promise.resolve(undefined) } } }),
  schema: { subscriptions: { workspaceId: "workspace_id" } },
}));
mock.module("@qr/billing-core", () => ({
  prepareCheckout: mockPrepareCheckout,
  NotCheckoutableError: MockBillingError,
  GatewayNotConfiguredError: MockBillingError,
  CheckoutRoutingError: MockBillingError,
  CouponsDisabledError: MockBillingError,
  isGatewayName: (value: string) => ["sepay", "paddle"].includes(value),
  normalizeCountry: (value: string) => value.trim().toUpperCase(),
  priceForCurrency: () => 229_000,
  prorationCredit: () => 0,
}));
mock.module("@qr/qr", () => ({ renderPngDataUrl: mock(() => Promise.resolve("data:image/png;base64,test")) }));
mock.module("@/lib/auth-guard.ts", () => ({
  getCurrentUser: mock(() => Promise.resolve({ id: "user-1", email: "user@example.com" })),
}));
mock.module("@/lib/workspace-guard.ts", () => ({ requireMembership: mock(() => Promise.resolve("billing")) }));

const { POST } = await import("./route.ts");

function request(planTier: string): Request {
  return new Request("https://app.example/api/checkout", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      workspaceId: "workspace-1",
      planTier,
      billingCycle: "monthly",
      gateway: "sepay",
      billingCountry: "VN",
      residencyConfirmed: true,
    }),
  });
}

describe("POST /api/checkout plan tier validation", () => {
  beforeEach(() => {
    process.env.PUBLIC_APP_URL = "https://app.example";
    mockPrepareCheckout.mockClear();
  });

  test("accepts Premium checkout", async () => {
    const response = await POST(request("premium"));

    expect(response.status).toBe(200);
    expect(mockPrepareCheckout.mock.calls[0]?.[1]).toMatchObject({ planTier: "premium" });
    const body = await response.json();
    expect(body.checkoutType).toBe("qr");
    expect(body.qrImage).toContain("https://vietqr.app/img?");
  });

  test("rejects the retired Business tier", async () => {
    const response = await POST(request("business"));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalid_input" });
    expect(mockPrepareCheckout).not.toHaveBeenCalled();
  });
});
