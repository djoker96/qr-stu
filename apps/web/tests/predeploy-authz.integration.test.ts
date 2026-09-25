import { beforeEach, describe, expect, mock, test } from "bun:test";
import { GatewayNotConfiguredError } from "../../../packages/billing-core/src/payment/gateway-not-configured-error.ts";

type MockUser = { id: string; sessionId: string };

const mockGetCurrentUser = mock(() => Promise.resolve<MockUser | null>(null));
const mockRequireMembership = mock(() => Promise.resolve("owner"));
const mockRedirect = mock(() => undefined);
const mockCookieGet = mock((): { value: string } | undefined => undefined);
const mockCookieSet = mock(() => undefined);
const mockCookieDelete = mock(() => undefined);
const mockPrepareCheckout = mock(() => Promise.resolve({
  sessionId: "checkout-1",
  gateway: "vietqr" as const,
  originalAmount: 100_000,
  discountAmount: 0,
  amount: 100_000,
  couponCode: null,
  payContent: "pay",
  qrPayload: "data:image/png;base64,cXI=",
  gatewayOrderId: "order-1",
  expiresAt: new Date("2030-01-01T00:00:00.000Z"),
  subscriptionId: "subscription-1",
}));

mock.module("@/lib/auth-guard.ts", () => ({
  getCurrentUser: mockGetCurrentUser,
}));

mock.module("@/lib/workspace-guard.ts", () => ({
  requireMembership: mockRequireMembership,
}));

mock.module("next/navigation", () => ({
  redirect: mockRedirect,
}));

mock.module("next/headers", () => ({
  cookies: mock(() => Promise.resolve({
    get: mockCookieGet,
    set: mockCookieSet,
    delete: mockCookieDelete,
  })),
}));

class MockNotCheckoutableError extends Error {}

mock.module("@qr/billing-core", () => ({
  prepareCheckout: mockPrepareCheckout,
  NotCheckoutableError: MockNotCheckoutableError,
  GatewayNotConfiguredError,
  isGatewayName: (value: string) => value === "vietqr",
}));

mock.module("@qr/qr", () => ({
  renderPngDataUrl: mock(() => Promise.resolve("data:image/png;base64,cXI=")),
}));

import { GET as startGoogleSheetsOauth } from "../app/api/integrations/google-sheets/route.ts";
import { GET as finishGoogleSheetsOauth } from "../app/api/integrations/google-sheets/callback/route.ts";
import { POST as checkout } from "../app/api/checkout/route.ts";

describe("pre-deploy authorization boundaries", () => {
  beforeEach(() => {
    mockGetCurrentUser.mockReset();
    mockGetCurrentUser.mockResolvedValue(null);
    mockRequireMembership.mockReset();
    mockRequireMembership.mockResolvedValue("owner");
    mockRedirect.mockReset();
    mockCookieGet.mockReset();
    mockCookieGet.mockReturnValue(undefined);
    mockCookieSet.mockReset();
    mockCookieDelete.mockReset();
    mockPrepareCheckout.mockClear();
  });

  test("Google Sheets OAuth không cho người chưa đăng nhập khởi tạo kết nối", async () => {
    const previousClientId = process.env.GOOGLE_CLIENT_ID;
    process.env.GOOGLE_CLIENT_ID = "test-client";
    try {
      const response = await startGoogleSheetsOauth(
        new Request("https://app.example/api/integrations/google-sheets?workspaceId=ws-1&connId=conn-1"),
      );

      expect(response?.status).toBe(401);
      expect(mockRedirect).not.toHaveBeenCalled();
    } finally {
      if (previousClientId === undefined) delete process.env.GOOGLE_CLIENT_ID;
      else process.env.GOOGLE_CLIENT_ID = previousClientId;
    }
  });

  test("Google Sheets OAuth callback không chấp nhận người chưa đăng nhập", async () => {
    const response = await finishGoogleSheetsOauth(
      new Request("https://app.example/api/integrations/google-sheets/callback?code=code-1&state=state-1"),
    );

    expect(response.status).toBe(401);
  });

  test("Google Sheets OAuth callback bị từ chối khi session không phải session khởi tạo", async () => {
    mockGetCurrentUser.mockResolvedValue({ id: "user-2", sessionId: "session-2" });
    mockCookieGet.mockReturnValue({
      value: JSON.stringify({
        state: "state-1",
        workspaceId: "ws-1",
        connId: "conn-1",
        userId: "user-1",
        sessionId: "session-1",
      }),
    });

    const response = await finishGoogleSheetsOauth(
      new Request("https://app.example/api/integrations/google-sheets/callback?code=code-1&state=state-1"),
    );

    expect(response.status).toBe(403);
  });

  test("checkout không cho người chưa đăng nhập tạo payment session", async () => {
    const response = await checkout(new Request("https://app.example/api/checkout", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        workspaceId: "ws-victim",
        planTier: "pro",
        billingCycle: "monthly",
        gateway: "vietqr",
      }),
    }));

    expect(response.status).toBe(401);
    expect(mockPrepareCheckout).not.toHaveBeenCalled();
  });
});
