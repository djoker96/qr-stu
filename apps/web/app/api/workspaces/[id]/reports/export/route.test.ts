/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, beforeEach, mock } from "bun:test";
import { Readable } from "node:stream";

// ---------------------------------------------------------------------------
// Module mocks — must be declared before any import of the mocked modules.
// bun:test uses mock.module() for hoisted module-level mocking.
// ---------------------------------------------------------------------------

const mockGetCurrentUser = mock(() => Promise.resolve(null as any));

mock.module("@/lib/auth-guard.ts", () => ({
  getCurrentUser: mockGetCurrentUser,
}));

class MockMembershipError extends Error {}
const mockRequireMembership = mock(() => Promise.resolve("analyst" as any));
mock.module("@/lib/workspace-guard.ts", () => ({
  requireMembership: mockRequireMembership,
  MembershipError: MockMembershipError,
}));

mock.module("@qr/db", () => ({
  getDb: mock(() => ({})),
  schema: {},
}));

// Gate gói: mặc định cho qua; test riêng sẽ đổi sang 402.
const mockFeatureGate = mock(() => Promise.resolve(null as any));
mock.module("@/lib/plan-guard", () => ({
  featureGate: mockFeatureGate,
}));

const mockGetExportRows = mock(() => Promise.resolve([] as any[]));
const mockRowsToCsv = mock(() => "QR Name,Scanned At,...\n");
const mockRowsToXlsx = mock(() => Buffer.from("fake-xlsx"));
const mockPeriodToDates = mock((): { from?: Date; to?: Date } => ({}));

mock.module("@/lib/report-export", () => ({
  getExportRows: mockGetExportRows,
  rowsToCsv: mockRowsToCsv,
  rowsToXlsx: mockRowsToXlsx,
  periodToDates: mockPeriodToDates,
}));

const mockRenderToStream = mock(() =>
  Promise.resolve(Readable.from([Buffer.from("%PDF-1.4 test")])),
);
mock.module("@react-pdf/renderer", () => ({
  renderToStream: mockRenderToStream,
}));
mock.module("@/components/report-pdf", () => ({
  ReportDocument: () => null,
}));

// ---------------------------------------------------------------------------
// Import route AFTER mocks are registered
// ---------------------------------------------------------------------------
import { POST } from "./route";

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------
describe("POST /api/workspaces/[id]/reports/export", () => {
  beforeEach(() => {
    mockGetCurrentUser.mockReset();
    mockRequireMembership.mockReset();
    mockRequireMembership.mockResolvedValue("analyst");
    mockGetExportRows.mockReset();
    mockRowsToCsv.mockReset();
    mockRowsToXlsx.mockReset();
    mockPeriodToDates.mockReset();
    mockFeatureGate.mockReset();
    mockFeatureGate.mockResolvedValue(null);
  });

  it("402 khi gói không có tính năng xuất báo cáo", async () => {
    mockGetCurrentUser.mockResolvedValue({ id: "u1" } as any);
    mockFeatureGate.mockResolvedValue(
      new Response(JSON.stringify({ error: "plan_feature_required" }), { status: 402 }) as any,
    );

    const res = await POST(
      new Request("http://x", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ format: "csv", period: "30" }),
      }),
      { params: Promise.resolve({ id: "ws1" }) },
    );

    expect(res.status).toBe(402);
  });

  it("401 khi chưa login", async () => {
    mockGetCurrentUser.mockResolvedValue(null);

    const res = await POST(
      new Request("http://x", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ format: "csv", period: "30" }),
      }),
      { params: Promise.resolve({ id: "ws1" }) },
    );

    expect(res.status).toBe(401);
  });

  it("403 khi không phải member", async () => {
    mockGetCurrentUser.mockResolvedValue({ id: "u1" } as any);
    mockRequireMembership.mockRejectedValue(new MockMembershipError("not_member"));

    const res = await POST(
      new Request("http://x", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ format: "csv", period: "30" }),
      }),
      { params: Promise.resolve({ id: "ws1" }) },
    );

    expect(res.status).toBe(403);
  });

  it("200 CSV với content-type đúng", async () => {
    mockGetCurrentUser.mockResolvedValue({ id: "u1" } as any);
    mockPeriodToDates.mockReturnValue({ from: new Date() });
    mockGetExportRows.mockResolvedValue([]);
    mockRowsToCsv.mockReturnValue("QR Name,Scanned At,...\n");

    const res = await POST(
      new Request("http://x", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ format: "csv", period: "30" }),
      }),
      { params: Promise.resolve({ id: "ws1" }) },
    );

    expect(res.status).toBe(200);
    expect(mockRequireMembership).toHaveBeenCalledWith("u1", "ws1", "analytics:read");
    expect(res.headers.get("content-type")).toContain("text/csv");
    expect(res.headers.get("content-disposition")).toContain(".csv");
  });

  it("200 xlsx khi format=excel", async () => {
    mockGetCurrentUser.mockResolvedValue({ id: "u1" } as any);
    mockPeriodToDates.mockReturnValue({});
    mockGetExportRows.mockResolvedValue([]);
    mockRowsToXlsx.mockReturnValue(Buffer.from("fake-xlsx"));

    const res = await POST(
      new Request("http://x", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ format: "excel", period: "all" }),
      }),
      { params: Promise.resolve({ id: "ws1" }) },
    );

    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("spreadsheetml");
    expect(res.headers.get("content-disposition")).toContain(".xlsx");
  });

  it("200 PDF với content-type đúng khi format=pdf", async () => {
    mockGetCurrentUser.mockResolvedValue({ id: "u1" } as any);
    mockPeriodToDates.mockReturnValue({});
    mockGetExportRows.mockResolvedValue([]);

    const res = await POST(
      new Request("http://x", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ format: "pdf", period: "all" }),
      }),
      { params: Promise.resolve({ id: "ws1" }) },
    );

    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/pdf");
    expect(res.headers.get("content-disposition")).toContain(".pdf");
  });
});
