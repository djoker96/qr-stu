/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, beforeEach, mock } from "bun:test";

// ---------------------------------------------------------------------------
// Module mocks — must be declared before any import of the mocked modules.
// bun:test uses mock.module() for hoisted module-level mocking.
// ---------------------------------------------------------------------------

const mockGetCurrentUser = mock(() => Promise.resolve(null as any));

mock.module("@/lib/auth-guard.ts", () => ({
  getCurrentUser: mockGetCurrentUser,
}));

const mockGetMembership = mock(() => Promise.resolve(null as any));
mock.module("@qr/workspace", () => ({
  getMembership: mockGetMembership,
}));

mock.module("@qr/db", () => ({
  getDb: mock(() => ({})),
  schema: {},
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
    mockGetMembership.mockReset();
    mockGetExportRows.mockReset();
    mockRowsToCsv.mockReset();
    mockRowsToXlsx.mockReset();
    mockPeriodToDates.mockReset();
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
    mockGetMembership.mockResolvedValue(null);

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
    mockGetMembership.mockResolvedValue("member" as any);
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
    expect(res.headers.get("content-type")).toContain("text/csv");
    expect(res.headers.get("content-disposition")).toContain(".csv");
  });

  it("200 xlsx khi format=excel", async () => {
    mockGetCurrentUser.mockResolvedValue({ id: "u1" } as any);
    mockGetMembership.mockResolvedValue("member" as any);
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
});
