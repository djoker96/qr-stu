import { beforeEach, describe, expect, mock, test } from "bun:test";

const mockGetCurrentUser = mock(() => Promise.resolve<{ id: string } | null>({ id: "user-1" }));
const mockRequireMembership = mock(() => Promise.resolve("editor"));
const mockMoveToFolder = mock(() => Promise.resolve({ affected: 2, skipped: 0 }));
const mockAssignToCampaign = mock(() => Promise.resolve({ affected: 1, skipped: 0 }));
const mockQrErrorStatus = mock((error: unknown) => (
  error instanceof Error && error.name === "MembershipError"
    ? { status: 403, error: "MembershipError" }
    : null
));

class MockBulkTargetNotFoundError extends Error {}

mock.module("@qr/db", () => ({ getDb: mock(() => ({ db: true })) }));
mock.module("@/lib/auth-guard.ts", () => ({ getCurrentUser: mockGetCurrentUser }));
mock.module("@/lib/workspace-guard.ts", () => ({ requireMembership: mockRequireMembership }));
mock.module("@/lib/qr/deps.ts", () => ({
  getQrCache: mock(() => ({})),
  qrErrorStatus: mockQrErrorStatus,
}));
mock.module("@qr/qr-core", () => ({
  bulkDelete: mock(() => Promise.resolve({ affected: 0, skipped: 0 })),
  bulkTag: mock(() => Promise.resolve({ affected: 0, skipped: 0 })),
  bulkPause: mock(() => Promise.resolve({ affected: 0, skipped: 0 })),
  bulkArchive: mock(() => Promise.resolve({ affected: 0, skipped: 0 })),
  bulkMoveToFolder: mockMoveToFolder,
  bulkAssignToCampaign: mockAssignToCampaign,
  BulkTargetNotFoundError: MockBulkTargetNotFoundError,
}));

const { POST } = await import("./route.ts");

function request(body: unknown) {
  return new Request("https://app.example/api/workspaces/ws-1/qr/bulk", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

const context = { params: Promise.resolve({ id: "ws-1" }) };

describe("POST /api/workspaces/:id/qr/bulk assignments", () => {
  beforeEach(() => {
    mockGetCurrentUser.mockReset();
    mockGetCurrentUser.mockResolvedValue({ id: "user-1" });
    mockRequireMembership.mockReset();
    mockRequireMembership.mockResolvedValue("editor");
    mockMoveToFolder.mockReset();
    mockMoveToFolder.mockResolvedValue({ affected: 2, skipped: 0 });
    mockAssignToCampaign.mockReset();
    mockAssignToCampaign.mockResolvedValue({ affected: 1, skipped: 0 });
  });

  test("yêu cầu targetId cho action gán", async () => {
    const response = await POST(request({ action: "move_to_folder", ids: ["qr-1"] }), context);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalid_target" });
    expect(mockMoveToFolder).not.toHaveBeenCalled();
  });

  test("từ chối danh sách QR rỗng hoặc không hợp lệ", async () => {
    const emptyResponse = await POST(request({ action: "move_to_folder", ids: [], targetId: "folder-1" }), context);
    const invalidResponse = await POST(request({ action: "move_to_folder", ids: [""], targetId: "folder-1" }), context);

    expect(emptyResponse.status).toBe(400);
    expect(invalidResponse.status).toBe(400);
    expect(mockMoveToFolder).not.toHaveBeenCalled();
  });

  test("yêu cầu đăng nhập và quyền ghi QR", async () => {
    mockGetCurrentUser.mockResolvedValueOnce(null);
    const unauthorized = await POST(request({ action: "assign_to_campaign", ids: ["qr-1"], targetId: "campaign-1" }), context);
    expect(unauthorized.status).toBe(401);

    const membershipError = new Error("forbidden");
    membershipError.name = "MembershipError";
    mockRequireMembership.mockRejectedValueOnce(membershipError);
    const forbidden = await POST(request({ action: "assign_to_campaign", ids: ["qr-1"], targetId: "campaign-1" }), context);
    expect(forbidden.status).toBe(403);
    expect(mockAssignToCampaign).not.toHaveBeenCalled();
  });

  test("chuyển nhiều QR vào thư mục qua core workspace-scoped", async () => {
    const response = await POST(request({ action: "move_to_folder", ids: ["qr-1", "qr-2"], targetId: "folder-1" }), context);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ affected: 2, skipped: 0 });
    expect(mockRequireMembership).toHaveBeenCalledWith("user-1", "ws-1", "qr:write");
    expect(mockMoveToFolder).toHaveBeenCalledWith({ db: true }, "ws-1", ["qr-1", "qr-2"], "folder-1");
  });

  test("gán QR vào chiến dịch", async () => {
    const response = await POST(request({ action: "assign_to_campaign", ids: ["qr-1"], targetId: "campaign-1" }), context);

    expect(response.status).toBe(200);
    expect(mockAssignToCampaign).toHaveBeenCalledWith({ db: true }, "ws-1", ["qr-1"], "campaign-1");
  });

  test("trả 404 khi thư mục hoặc chiến dịch không thuộc workspace", async () => {
    mockAssignToCampaign.mockRejectedValueOnce(new MockBulkTargetNotFoundError());

    const response = await POST(request({ action: "assign_to_campaign", ids: ["qr-1"], targetId: "foreign" }), context);

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "target_not_found" });
  });
});
