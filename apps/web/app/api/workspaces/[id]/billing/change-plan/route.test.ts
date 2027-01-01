import { beforeEach, describe, expect, mock, test } from "bun:test";

const { lapsedForCheckout } = await import("@qr/billing-core");

const mockGetCurrentUser = mock(() => Promise.resolve({
  id: "user-1",
  country: "US" as string | null,
}));
const mockPreviewPlanChange = mock(() => Promise.resolve({
  type: "payment_required" as const,
  amountDue: 149_000,
  creditApplied: 0,
  originalAmount: 149_000,
}));

mock.module("@/lib/auth-guard", () => ({ getCurrentUser: mockGetCurrentUser }));
mock.module("@/lib/workspace-guard", () => ({
  requireMembership: mock(() => Promise.resolve("owner")),
  MembershipError: class MembershipError extends Error {},
}));
mock.module("@qr/db", () => ({
  getDb: () => ({
    query: {
      subscriptions: {
        findFirst: () => Promise.resolve({
          id: "subscription-1",
          planTier: "free",
          billingCycle: "monthly",
          status: "active",
          currentPeriodEnd: null,
          paymentProvider: null,
          providerSubscriptionId: null,
        }),
      },
    },
  }),
  schema: { subscriptions: { workspaceId: "workspace_id" } },
}));
mock.module("@qr/billing-core", () => ({
  lapsedForCheckout,
  previewPlanChange: mockPreviewPlanChange,
  priceForCurrency: (tier: string, cycle: string, currency: string) =>
    tier === "pro" && cycle === "monthly" && currency === "USD" ? 600 : 0,
  tierRank: (tier: string) => ({ free: 0, pro: 1, premium: 2 }[tier] ?? 3),
  quoteCheckout: ({ targetTier, targetCycle, currency }: {
    targetTier: string; targetCycle: string; currency: string;
  }) => ({
    operation: "change", tier: targetTier, billingCycle: targetCycle, currency,
    originalAmount: currency === "USD" ? 600 : 149_000,
    creditApplied: 0, amountDue: currency === "USD" ? 600 : 149_000,
    daysLeft: 0, periodDays: targetCycle === "yearly" ? 365 : 30,
    periodStart: new Date("2026-09-15T00:00:00Z"), periodEnd: new Date("2026-10-15T00:00:00Z"),
  }),
  getGateway: () => ({}),
}));

const { POST } = await import("./route.ts");

function request() {
  return new Request("https://app.example/workspaces/workspace-1/billing/change-plan", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ planTier: "pro", billingCycle: "monthly" }),
  });
}

describe("POST /api/workspaces/:id/billing/change-plan", () => {
  beforeEach(() => {
    mockGetCurrentUser.mockReset();
    mockGetCurrentUser.mockResolvedValue({ id: "user-1", country: "US" });
    mockPreviewPlanChange.mockClear();
  });

  test("quotes international upgrades in USD without VND credit", async () => {
    const response = await POST(request(), { params: Promise.resolve({ id: "workspace-1" }) });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      type: "payment_required",
      amountDue: 600,
      originalAmount: 600,
      creditApplied: 0,
      currency: "USD",
    });
  });

  test("keeps Vietnam upgrade quotes in VND", async () => {
    mockGetCurrentUser.mockResolvedValue({ id: "user-1", country: "VN" });

    const response = await POST(request(), { params: Promise.resolve({ id: "workspace-1" }) });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      amountDue: 149_000,
      originalAmount: 149_000,
      currency: "VND",
    });
  });
});
