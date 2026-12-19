import { beforeEach, describe, expect, mock, test } from "bun:test";

const { lapsedForCheckout } = await import("@qr/billing-core");

const operations: string[] = [];

const mockPrepareCheckout = mock((...args: [unknown, unknown]) => {
  void args;
  operations.push("prepare");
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
const mockCheckRateLimit = mock((...args: [unknown, string, unknown]) => {
  void args; // Keep Bun's mock call tuple typed for the assertion below.
  return Promise.resolve({ allowed: true, count: 1, remaining: 9, retryAfterMs: 0 });
});
const mockRateStore = {};

class MockBillingError extends Error {}

const mockGetCurrentUser = mock(() => Promise.resolve({
  id: "user-1",
  email: "user@example.com",
  country: "VN" as string | null,
}));
interface MockSubscription {
  id: string;
  planTier: "free" | "pro" | "premium";
  billingCycle: "monthly" | "yearly";
  status: string;
  currency: "VND" | "USD";
  paymentProvider: "sepay" | "paddle" | null;
  providerSubscriptionId: string | null;
  currentPeriodEnd: Date | null;
}
interface MockPaymentSession {
  id: string;
  gateway: "paddle";
  planTier: "pro" | "premium";
  billingCycle: "monthly" | "yearly";
  amount: number;
  discountAmount: number;
  payContent: string;
  gatewayOrderId: string | null;
  currency: "USD";
  expiresAt: Date;
  subscriptionId: string;
}
let mockSubscription: MockSubscription | undefined;
let mockPendingSession: MockPaymentSession | undefined;
const mockExecute = mock(() => Promise.resolve());
interface MockDb {
  query: {
    subscriptions: { findFirst: () => Promise<MockSubscription | undefined> };
    paymentSessions: { findFirst: () => Promise<MockPaymentSession | undefined> };
  };
  execute: () => Promise<void>;
  transaction: <T>(callback: (tx: MockDb) => Promise<T>) => Promise<T>;
}
const mockDb: MockDb = {
  query: {
    subscriptions: { findFirst: () => {
      operations.push("subscription");
      return Promise.resolve(mockSubscription);
    } },
    paymentSessions: { findFirst: () => {
      operations.push("pending");
      return Promise.resolve(mockPendingSession);
    } },
  },
  execute: () => {
    operations.push("lock");
    return mockExecute();
  },
  transaction: <T>(callback: (tx: typeof mockDb) => Promise<T>) => callback(mockDb),
};
const mockPreviewSubscriptionChange = mock(() => Promise.resolve({
  amount: 7_050, tax: 705, total: 7_755, currency: "USD" as const,
  nextBilledAt: new Date("2028-01-10T00:00:00Z"), transactionId: "txn_change",
}));

mock.module("@qr/db", () => ({
  getDb: () => mockDb,
  schema: {
    subscriptions: { workspaceId: "workspace_id" },
    paymentSessions: {
      workspaceId: "workspace_id",
      subscriptionId: "subscription_id",
      gateway: "gateway",
      planTier: "plan_tier",
      billingCycle: "billing_cycle",
      billingCountry: "billing_country",
      currency: "currency",
      status: "status",
    },
  },
}));
mock.module("@qr/auth", () => ({
  checkRateLimit: mockCheckRateLimit,
  rateLimitKey: (scope: string, id: string) => `rl:${scope}:${id}`,
}));
mock.module("@qr/billing-core", () => ({
  lapsedForCheckout,
  lockCheckoutWorkspace: (db: MockDb) => db.execute(),
  prepareCheckout: mockPrepareCheckout,
  NotCheckoutableError: MockBillingError,
  GatewayNotConfiguredError: MockBillingError,
  CheckoutRoutingError: MockBillingError,
  CouponsDisabledError: MockBillingError,
  isGatewayName: (value: string) => ["sepay", "paddle"].includes(value),
  normalizeCountry: (value: string) => value.trim().toUpperCase(),
  priceForCurrency: () => 229_000,
  prorationCredit: () => 0,
  quoteCheckout: ({ targetTier, targetCycle, currency, current }: {
    targetTier: string; targetCycle: string; currency: string; current?: object;
  }) => ({
    operation: current ? "change" : "new", tier: targetTier, billingCycle: targetCycle, currency,
    originalAmount: currency === "USD" ? 7_200 : 229_000, creditApplied: 0,
    amountDue: currency === "USD" ? 7_200 : 229_000, daysLeft: 0,
    periodDays: targetCycle === "yearly" ? 365 : 30,
    periodStart: new Date("2026-09-15T00:00:00Z"), periodEnd: new Date("2026-10-15T00:00:00Z"),
  }),
  getGateway: () => ({ previewSubscriptionChange: mockPreviewSubscriptionChange }),
}));
mock.module("@qr/qr", () => ({ renderPngDataUrl: mock(() => Promise.resolve("data:image/png;base64,test")) }));
mock.module("@/lib/auth-guard.ts", () => ({
  getCurrentUser: mockGetCurrentUser,
}));
mock.module("@/lib/workspace-guard.ts", () => ({ requireMembership: mock(() => Promise.resolve("billing")) }));
mock.module("@/lib/auth/deps.ts", () => ({ getRateStore: () => mockRateStore }));

const { POST } = await import("./route.ts");

function request(planTier: string, extra: Record<string, unknown> = {}): Request {
  return new Request("https://app.example/api/checkout", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      workspaceId: "workspace-1",
      planTier,
      billingCycle: "monthly",
      ...extra,
    }),
  });
}

describe("POST /api/checkout plan tier validation", () => {
  beforeEach(() => {
    process.env.PUBLIC_APP_URL = "https://app.example";
    process.env.PADDLE_ENABLED = "true";
    mockPrepareCheckout.mockClear();
    mockCheckRateLimit.mockReset();
    mockCheckRateLimit.mockResolvedValue({ allowed: true, count: 1, remaining: 9, retryAfterMs: 0 });
    mockPreviewSubscriptionChange.mockClear();
    mockExecute.mockClear();
    operations.length = 0;
    mockSubscription = undefined;
    mockPendingSession = undefined;
    mockGetCurrentUser.mockReset();
    mockGetCurrentUser.mockResolvedValue({ id: "user-1", email: "user@example.com", country: "VN" });
  });

  test("former paid owners can buy Pro at full price during a new trial", async () => {
    mockSubscription = {
      id: "old-sub", planTier: "premium", status: "expired", billingCycle: "yearly", currency: "USD",
      paymentProvider: "paddle", providerSubscriptionId: "sub_old", currentPeriodEnd: new Date(0),
    };
    expect((await POST(request("pro"))).status).toBe(200);
    expect(mockPrepareCheckout.mock.calls[0]?.[1]).toMatchObject({ planTier: "pro", creditApplied: 0, gateway: "sepay" });
  });

  test("accepts Premium checkout", async () => {
    const response = await POST(request("premium"));

    expect(response.status).toBe(200);
    expect(mockPrepareCheckout.mock.calls[0]?.[1]).toMatchObject({
      planTier: "premium",
      gateway: "sepay",
      billingCountry: "VN",
    });
    expect(mockPrepareCheckout.mock.calls[0]?.[1]).not.toHaveProperty("residencyConfirmed");
    const body = await response.json();
    expect(body.checkoutType).toBe("qr");
    expect(body.qrImage).toContain("https://vietqr.app/img?");
  });

  test("serializes the SePay quote before creating its payment session", async () => {
    const response = await POST(request("premium"));

    expect(response.status).toBe(200);
    expect(operations).toEqual(["lock", "subscription", "prepare"]);
  });

  test("rejects the retired Business tier", async () => {
    const response = await POST(request("business"));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalid_input" });
    expect(mockPrepareCheckout).not.toHaveBeenCalled();
  });

  test("routes an international account to Paddle and ignores client routing fields", async () => {
    mockGetCurrentUser.mockResolvedValue({ id: "user-1", email: "user@example.com", country: "US" });

    const response = await POST(request("pro", {
      gateway: "sepay",
      billingCountry: "VN",
      residencyConfirmed: true,
    }));

    expect(response.status).toBe(200);
    expect(mockPrepareCheckout.mock.calls[0]?.[1]).toMatchObject({
      gateway: "paddle",
      billingCountry: "US",
    });
    expect(operations).toEqual(["subscription", "lock", "pending", "prepare"]);
  });

  test("rate-limits Paddle checkout before creating a provider session", async () => {
    mockGetCurrentUser.mockResolvedValue({ id: "user-1", email: "user@example.com", country: "US" });
    mockCheckRateLimit.mockResolvedValue({ allowed: false, count: 11, remaining: 0, retryAfterMs: 42_000 });

    const response = await POST(request("pro"));

    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("42");
    expect(mockCheckRateLimit.mock.calls[0]?.[1]).toBe("rl:paddle-checkout:user-1:workspace-1");
    expect(mockPrepareCheckout).not.toHaveBeenCalled();
  });

  test("reuses an active Paddle checkout for the same workspace and quote", async () => {
    mockGetCurrentUser.mockResolvedValue({ id: "user-1", email: "user@example.com", country: "US" });
    mockPendingSession = {
      id: "pending-new-checkout",
      gateway: "paddle",
      planTier: "pro",
      billingCycle: "monthly",
      amount: 7_200,
      discountAmount: 0,
      payContent: "PENDING",
      gatewayOrderId: "txn_pending",
      currency: "USD",
      expiresAt: new Date(Date.now() + 60_000),
      subscriptionId: "subscription-free",
    };
    mockSubscription = {
      id: "subscription-free",
      planTier: "free",
      billingCycle: "monthly",
      status: "active",
      currency: "USD",
      paymentProvider: null,
      providerSubscriptionId: null,
      currentPeriodEnd: null,
    };

    const response = await POST(request("pro"));

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ sessionId: "pending-new-checkout", checkoutType: "provider" });
    expect(mockPrepareCheckout).not.toHaveBeenCalled();
  });

  test("rejects checkout before creating a session when billing country is missing", async () => {
    mockGetCurrentUser.mockResolvedValue({ id: "user-1", email: "user@example.com", country: null });

    const response = await POST(request("pro"));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "billing_country_required" });
    expect(mockPrepareCheckout).not.toHaveBeenCalled();
  });

  test("returns a refreshed quote instead of creating a session when the amount changed", async () => {
    const response = await POST(request("premium", { quotedAmount: 1 }));

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({
      error: "quote_changed",
      quote: { amountDue: 229_000, totalAmount: 229_000 },
    });
    expect(mockPrepareCheckout).not.toHaveBeenCalled();
  });

  test("updates an existing Paddle subscription instead of creating a second subscription", async () => {
    mockGetCurrentUser.mockResolvedValue({ id: "user-1", email: "user@example.com", country: "US" });
    mockSubscription = {
      id: "subscription-1",
      planTier: "premium",
      billingCycle: "monthly",
      status: "active",
      currency: "USD",
      paymentProvider: "paddle",
      providerSubscriptionId: "sub_paddle",
      currentPeriodEnd: new Date("2027-01-17T00:00:00Z"),
    };

    const response = await POST(request("premium", { billingCycle: "yearly", quotedAmount: 7_050 }));

    expect(response.status).toBe(200);
    expect(mockPreviewSubscriptionChange).toHaveBeenCalledWith("sub_paddle", "premium", "yearly");
    expect(mockPrepareCheckout.mock.calls[0]?.[1]).toMatchObject({
      gateway: "paddle",
      providerSubscriptionId: "sub_paddle",
      amountOverride: 7_050,
    });
    expect(mockExecute).toHaveBeenCalledTimes(1);
  });

  test("reuses the pending Paddle change after serializing requests", async () => {
    mockGetCurrentUser.mockResolvedValue({ id: "user-1", email: "user@example.com", country: "US" });
    mockSubscription = {
      id: "subscription-1",
      planTier: "premium",
      billingCycle: "monthly",
      status: "active",
      currency: "USD",
      paymentProvider: "paddle",
      providerSubscriptionId: "sub_paddle",
      currentPeriodEnd: new Date("2027-01-17T00:00:00Z"),
    };
    mockPendingSession = {
      id: "pending-change",
      gateway: "paddle",
      planTier: "premium",
      billingCycle: "yearly",
      amount: 7_050,
      discountAmount: 0,
      payContent: "PENDING",
      gatewayOrderId: "sub_paddle",
      currency: "USD",
      expiresAt: new Date(Date.now() + 60_000),
      subscriptionId: "subscription-1",
    };

    const response = await POST(request("premium", { billingCycle: "yearly", quotedAmount: 7_050 }));

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ sessionId: "pending-change", checkoutType: "provider" });
    expect(mockExecute).toHaveBeenCalledTimes(1);
    expect(mockPrepareCheckout).not.toHaveBeenCalled();
  });
});
