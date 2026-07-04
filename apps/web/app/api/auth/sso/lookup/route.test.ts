/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, beforeEach, mock } from "bun:test";

// ---------------------------------------------------------------------------
// Module mocks — must be declared before any import of the mocked modules.
// ---------------------------------------------------------------------------

let dbRows: any[] = [];
const chain: any = {
  select: mock(() => chain),
  from: mock(() => chain),
  where: mock(() => chain),
  limit: mock(() => Promise.resolve(dbRows)),
};

mock.module("@qr/db", () => ({
  getDb: mock(() => chain),
  schema: { ssoProviders: { id: "id", label: "label", status: "status", domains: "domains" } },
}));

mock.module("drizzle-orm", () => ({
  and: mock((...args: any[]) => args),
  eq: mock((a: any, b: any) => [a, b]),
  arrayContains: mock((a: any, b: any) => [a, b]),
}));

// ---------------------------------------------------------------------------
// Import route AFTER mocks are registered
// ---------------------------------------------------------------------------
import { POST } from "./route";

function req(body: unknown) {
  return new Request("http://x/api/auth/sso/lookup", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/auth/sso/lookup", () => {
  beforeEach(() => {
    dbRows = [];
  });

  it("providers rỗng khi thiếu email", async () => {
    const res = await POST(req({}));
    expect(res.status).toBe(200);
    const d = (await res.json()) as { providers: any[] };
    expect(d.providers).toEqual([]);
  });

  it("providers rỗng khi email không có domain hợp lệ", async () => {
    const res = await POST(req({ email: "khong-phai-email" }));
    const d = (await res.json()) as { providers: any[] };
    expect(d.providers).toEqual([]);
  });

  it("trả providers khớp domain (chỉ id + label)", async () => {
    dbRows = [{ id: "sso-1", label: "Công ty ABC" }];
    const res = await POST(req({ email: "user@congty.vn" }));
    expect(res.status).toBe(200);
    const d = (await res.json()) as { providers: any[] };
    expect(d.providers).toEqual([{ id: "sso-1", label: "Công ty ABC" }]);
  });

  it("chuẩn hoá email viết hoa", async () => {
    dbRows = [{ id: "sso-2", label: "XYZ" }];
    const res = await POST(req({ email: "User@CONGTY.VN" }));
    const d = (await res.json()) as { providers: any[] };
    expect(d.providers.length).toBe(1);
  });
});
