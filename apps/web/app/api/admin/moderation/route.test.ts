import { beforeEach, describe, expect, mock, test } from "bun:test";

const cache = { put: mock(() => Promise.resolve()), invalidate: mock(() => Promise.resolve()) };
const mockGetQrCache = mock(() => cache);
const mockSetStatus = mock(() => Promise.resolve());
const mockGetAdminAccess = mock(() => Promise.resolve({
  ok: true as const,
  user: { id: "admin-1", email: "admin@example.com", name: null, isAdmin: true as const, sessionId: "session-1" },
}));

const qrFlags = { id: "qr_flags.id" };
const auditLogs = { id: "audit_logs.id" };
const qrCodes = { id: "qr_codes.id", workspaceId: "qr_codes.workspace_id" };
let flagStatus = "pending";
let pendingFlagStatus = flagStatus;

const transactionDb = {
  insert: () => ({ values: () => Promise.resolve() }),
  update: (table: unknown) => ({
    set: (values: { status?: string }) => ({
      where: () => {
        if (table === qrFlags && values.status) pendingFlagStatus = values.status;
        return Promise.resolve();
      },
    }),
  }),
};

const db = {
  select: () => ({
    from: (table: unknown) => ({
      where: () => ({
        limit: () => Promise.resolve(table === qrFlags
          ? [{ id: "flag-1", qrId: "qr-1", status: flagStatus }]
          : [{ id: "qr-1", workspaceId: "workspace-1" }]),
      }),
    }),
  }),
  update: (table: unknown) => ({
    set: (values: { status?: string }) => ({
      where: () => {
        if (table === qrFlags && values.status) flagStatus = values.status;
        return Promise.resolve();
      },
    }),
  }),
  transaction: async <T>(callback: (tx: typeof transactionDb) => Promise<T>) => {
    pendingFlagStatus = flagStatus;
    const result = await callback(transactionDb);
    flagStatus = pendingFlagStatus;
    return result;
  },
};

mock.module("@qr/db", () => ({
  getDb: () => db,
  schema: { qrFlags, qrCodes, auditLogs },
}));
mock.module("@qr/qr-core", () => ({ setStatus: mockSetStatus }));
mock.module("@/lib/admin-guard.ts", () => ({
  getAdminAccess: mockGetAdminAccess,
  adminAccessResponse: () => Response.json({ error: "forbidden" }, { status: 403 }),
}));
mock.module("@/lib/qr/deps.ts", () => ({ getQrCache: mockGetQrCache }));

const { POST } = await import("./route.ts");

function request(action: "dismiss" | "take_down") {
  return new Request("https://app.example/api/admin/moderation", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ flagId: "flag-1", action }),
  });
}

describe("POST /api/admin/moderation", () => {
  beforeEach(() => {
    flagStatus = "pending";
    pendingFlagStatus = flagStatus;
    mockGetQrCache.mockClear();
    mockSetStatus.mockReset();
    mockSetStatus.mockResolvedValue();
  });

  test("take_down cập nhật trạng thái qua boundary đồng bộ KV", async () => {
    const response = await POST(request("take_down"));

    expect(response.status).toBe(200);
    expect(mockGetQrCache).toHaveBeenCalledTimes(1);
    expect(mockSetStatus).toHaveBeenCalledWith(
      transactionDb,
      cache,
      "workspace-1",
      "qr-1",
      "taken_down",
    );
    expect(flagStatus).toBe("taken_down");
  });

  test("lỗi đồng bộ KV rollback flag để moderation có thể retry", async () => {
    mockSetStatus.mockRejectedValueOnce(new Error("Cloudflare KV unavailable"));

    await expect(POST(request("take_down"))).rejects.toThrow("Cloudflare KV unavailable");
    expect(flagStatus).toBe("pending");
  });

  test("dismiss không khởi tạo cache hoặc đổi trạng thái QR", async () => {
    const response = await POST(request("dismiss"));

    expect(response.status).toBe(200);
    expect(mockGetQrCache).not.toHaveBeenCalled();
    expect(mockSetStatus).not.toHaveBeenCalled();
    expect(flagStatus).toBe("dismissed");
  });
});
