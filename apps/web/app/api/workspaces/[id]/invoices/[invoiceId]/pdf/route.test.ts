import { describe, it, expect, beforeEach, mock } from "bun:test";

// ---------------------------------------------------------------------------
// Module mocks — must be declared before any import of the mocked modules.
// bun:test uses mock.module() for hoisted module-level mocking.
// ---------------------------------------------------------------------------

const mockRequireUser = mock(() => Promise.resolve(null as any));
const mockGetCurrentUser = mock(() => Promise.resolve(null as any));

mock.module("@/lib/auth-guard.ts", () => ({
  requireUser: mockRequireUser,
  getCurrentUser: mockGetCurrentUser,
}));

const mockGetMembership = mock(() => Promise.resolve(null as any));
mock.module("@qr/workspace", () => ({
  getMembership: mockGetMembership,
}));

// Shared mock DB builder — recreated per test via beforeEach
let mockDbResult: any[] = [];
const mockLimit = mock(() => Promise.resolve(mockDbResult));
const mockWhere = mock(() => ({ limit: mockLimit }));
const mockFrom = mock(() => ({ where: mockWhere }));
const mockSelect = mock(() => ({ from: mockFrom }));
const mockDb = { select: mockSelect };

mock.module("@qr/db", () => ({
  getDb: mock(() => mockDb),
  schema: {
    invoices: {
      id: "id",
      workspaceId: "workspace_id",
      number: "number",
      amount: "amount",
      issuedAt: "issued_at",
      taxInfo: "tax_info",
    },
    payments: {},
  },
}));

const mockRenderToStream = mock(() => Promise.resolve(null as any));
mock.module("@react-pdf/renderer", () => ({
  renderToStream: mockRenderToStream,
}));

// Mock InvoiceDocument component — just a symbol, renderToStream is mocked anyway
mock.module("@/components/invoice-pdf", () => ({
  InvoiceDocument: (_props: any) => null,
}));

// ---------------------------------------------------------------------------
// Import route AFTER mocks are registered
// ---------------------------------------------------------------------------
import { GET } from "./route";

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------
describe("GET /api/workspaces/[id]/invoices/[invoiceId]/pdf", () => {
  beforeEach(() => {
    mockGetCurrentUser.mockReset();
    mockGetMembership.mockReset();
    mockLimit.mockReset();
    mockRenderToStream.mockReset();
    mockDbResult = [];
  });

  it("trả 401 khi chưa đăng nhập", async () => {
    mockGetCurrentUser.mockResolvedValue(null);

    const res = await GET(new Request("http://x"), {
      params: Promise.resolve({ id: "ws1", invoiceId: "inv1" }),
    });

    expect(res.status).toBe(401);
  });

  it("trả 403 khi không phải member", async () => {
    mockGetCurrentUser.mockResolvedValue({ id: "u1" } as any);
    mockGetMembership.mockResolvedValue(null);
    mockLimit.mockResolvedValue([]);

    const res = await GET(new Request("http://x"), {
      params: Promise.resolve({ id: "ws1", invoiceId: "inv1" }),
    });

    expect(res.status).toBe(403);
  });

  it("trả 404 khi invoice không tồn tại", async () => {
    mockGetCurrentUser.mockResolvedValue({ id: "u1" } as any);
    mockGetMembership.mockResolvedValue("member" as any);
    mockLimit.mockResolvedValue([]);

    const res = await GET(new Request("http://x"), {
      params: Promise.resolve({ id: "ws1", invoiceId: "inv-not-exist" }),
    });

    expect(res.status).toBe(404);
  });

  it("trả 200 + content-type application/pdf khi invoice tồn tại", async () => {
    mockGetCurrentUser.mockResolvedValue({ id: "u1" } as any);
    mockGetMembership.mockResolvedValue("member" as any);

    const fakeInvoice = {
      number: "INV-202606-ABCDEF",
      amount: 199000,
      issuedAt: new Date("2026-06-01"),
      taxInfo: {},
    };
    mockLimit.mockResolvedValue([fakeInvoice]);

    // Mock renderToStream to return a Node.js Readable stream
    const { Readable } = await import("stream");
    const fakeStream = new Readable({
      read() {
        this.push("PDF-bytes");
        this.push(null);
      },
    });
    mockRenderToStream.mockResolvedValue(fakeStream as any);

    const res = await GET(new Request("http://x"), {
      params: Promise.resolve({ id: "ws1", invoiceId: "inv1" }),
    });

    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/pdf");
    expect(res.headers.get("content-disposition")).toContain("INV-202606-ABCDEF.pdf");
  });
});
