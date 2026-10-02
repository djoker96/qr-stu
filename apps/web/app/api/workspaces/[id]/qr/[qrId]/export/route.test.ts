import { beforeEach, describe, expect, mock, test } from "bun:test";
import { allowsExport } from "@qr/billing-core";
import { QrExportError, readQrExportRequest } from "../../../../../../../lib/qr-export.ts";

let user: { id: string } | null = { id: "export-user" };
const membership = mock(async (...args: [string, string, string]) => { void args; });
const getQr = mock(async (...args: [unknown, string, string]) => { void args; return { name: "Cà phê", design: { background: "#ffffff" } }; });
const plan = mock(async (id: string) => { void id; return { limits: { exportFormats: ["pdf", "eps"], exportMaxSize: 4096 } }; });
const rate = mock(async (...args: [unknown, string, unknown]) => { void args; return { allowed: true, retryAfterMs: 0 }; });
const convert = mock(async (input: unknown): Promise<{ bytes: Buffer; warning?: string }> => { void input; return { bytes: Buffer.from("%PDF-1.4\nfixture") }; });
mock.module("@qr/db", () => ({ getDb: () => ({}) }));
mock.module("@qr/billing-core", () => ({ allowsExport }));
mock.module("@qr/qr-core", () => ({ getQr }));
mock.module("@qr/auth", () => ({ checkRateLimit: rate, rateLimitKey: (scope: string, id: string) => `${scope}:${id}` }));
mock.module("@/lib/auth-guard.ts", () => ({ getCurrentUser: async () => user }));
mock.module("@/lib/workspace-guard.ts", () => ({ requireMembership: membership }));
mock.module("@/lib/qr/deps.ts", () => ({ qrErrorStatus: (error: Error) => error.name === "MembershipError" ? { status: 403, error: error.name } : error.name === "QrNotFoundError" ? { status: 404, error: error.name } : null }));
mock.module("@/lib/plan-guard.ts", () => ({ planForWorkspace: plan }));
mock.module("@/lib/auth/deps.ts", () => ({ getRateStore: () => ({}) }));
mock.module("@/lib/qr-export.ts", () => ({ readQrExportRequest, QrExportError, createQrVectorExport: convert }));

const { POST } = await import("./route.ts");
const context = { params: Promise.resolve({ id: "workspace-1", qrId: "qr-1" }) };
const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path d="M0 0h30v30z"/></svg>';
function request(extra: object = {}) {
  return new Request("http://localhost/api/export", { method: "POST", body: JSON.stringify({ format: "pdf", size: 512, svg, ...extra }) });
}

describe("QR vector export API", () => {
  beforeEach(() => {
    user = { id: "export-user" };
    membership.mockReset(); membership.mockResolvedValue(undefined);
    getQr.mockReset(); getQr.mockResolvedValue({ name: "Cà phê", design: { background: "#ffffff" } });
    plan.mockReset(); plan.mockResolvedValue({ limits: { exportFormats: ["pdf", "eps"], exportMaxSize: 4096 } });
    rate.mockReset(); rate.mockResolvedValue({ allowed: true, retryAfterMs: 0 });
    convert.mockReset(); convert.mockResolvedValue({ bytes: Buffer.from("%PDF-1.4\nfixture") });
  });

  test("requires login, membership and a QR in this workspace before conversion", async () => {
    user = null;
    expect((await POST(request(), context)).status).toBe(401);
    user = { id: "export-user" };
    membership.mockRejectedValueOnce(Object.assign(new Error("forbidden"), { name: "MembershipError" }));
    expect((await POST(request(), context)).status).toBe(403);
    getQr.mockRejectedValueOnce(Object.assign(new Error("missing"), { name: "QrNotFoundError" }));
    expect((await POST(request(), context)).status).toBe(404);
    expect(membership.mock.calls.at(-1)).toEqual(["export-user", "workspace-1", "qr:read"]);
    expect(getQr.mock.calls.at(-1)?.slice(1)).toEqual(["workspace-1", "qr-1"]);
    expect(convert).not.toHaveBeenCalled();
  });

  test("enforces the workspace owner's plan and rate limits per user across workspaces", async () => {
    plan.mockResolvedValueOnce({ limits: { exportFormats: ["png", "jpeg"], exportMaxSize: 512 } });
    expect((await POST(request({ tier: "enterprise" }), context)).status).toBe(402);
    expect(plan.mock.calls[0]).toEqual(["workspace-1"]);
    rate.mockResolvedValueOnce({ allowed: false, retryAfterMs: 42_000 });
    const response = await POST(request(), context);
    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("42");
    expect(rate.mock.calls.at(-1)?.slice(1)).toEqual(["qr-export:export-user", { max: 10, windowMs: 60_000 }]);
    expect(convert).not.toHaveBeenCalled();
  });

  test("returns binary downloads with the existing name, MIME and EPS notice", async () => {
    convert.mockResolvedValueOnce({ bytes: Buffer.from("EPS fixture"), warning: "eps_transparency_flattened" });
    const response = await POST(request({ format: "eps" }), context);
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("application/postscript");
    expect(response.headers.get("Content-Disposition")).toBe('attachment; filename="QR-STU_Ca_phe.eps"');
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(response.headers.get("X-QR-Export-Warning")).toBe("eps_transparency_flattened");
    expect(await response.text()).toBe("EPS fixture");
    expect(convert.mock.calls[0]?.[0]).toEqual({ format: "eps", size: 512, svg, background: "#ffffff" });
  });

  test("rejects invalid bodies and surfaces converter failure codes for retry", async () => {
    expect((await POST(request({ size: 513 }), context)).status).toBe(400);
    for (const [code, status] of [["qr_export_converter_unavailable", 503], ["qr_export_timeout", 504], ["qr_export_failed", 500]] as const) {
      convert.mockRejectedValueOnce(new QrExportError(code, status));
      const response = await POST(request(), context);
      expect(response.status).toBe(status);
      expect(await response.json()).toEqual({ error: code });
    }
  });
});
