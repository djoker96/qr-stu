import { afterAll, beforeAll, beforeEach, describe, expect, mock, test } from "bun:test";
import { Readable } from "node:stream";
import { inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { schema } from "@qr/db";
import type { CurrentUser } from "../lib/auth-guard.ts";
import type { MemberRole } from "@qr/workspace";

const databaseUrl = process.env.TEST_DATABASE_URL ?? "";
if (databaseUrl) {
  const url = new URL(databaseUrl);
  if (!["127.0.0.1", "localhost"].includes(url.hostname) || !url.pathname.endsWith("_test")) {
    throw new Error("PR-M01 integration tests require a dedicated local test database");
  }
  process.env.DATABASE_URL = databaseUrl;
}
const sql = databaseUrl ? postgres(databaseUrl, { max: 1, onnotice: () => {} }) : null;
const db = sql ? drizzle(sql, { schema }) : null;
const dbTests = databaseUrl ? describe : describe.skip;
const roles = ["owner", "admin", "editor", "analyst", "billing"] as const;
type Principal = MemberRole | "other_owner" | "outsider";
const principals = {} as Record<Principal, CurrentUser>;
let currentUser: CurrentUser | null = null;
let workspaceA = "";
let workspaceB = "";

mock.module("@/lib/auth-guard.ts", () => ({
  getCurrentUser: async () => currentUser,
  requireUser: async () => {
    if (!currentUser) throw new Error("Test principal required");
    return currentUser;
  },
}));
mock.module("next-intl/server", () => ({
  getLocale: async () => "en",
  getTranslations: async () => (key: string) => key,
}));

const dashboardData = mock((id: string) => {
  void id;
  return Promise.resolve({
    totalQr: 1, newThisMonth: 0, activeQr: 1, pausedQr: 0,
    scansInRange: 1, scansPreviousRange: 0, scansToday: 1, scansYesterday: 0,
    daily: [], topQr: [], quota: { qrUsed: 1, qrLimit: 100, scansThisMonth: 1, scanQuota: 100 },
  });
});
const analyticsData = mock((id: string) => {
  void id;
  return Promise.resolve({ byCountry: [], byCity: [], recent: [] });
});
const billingData = mock((id: string) => Promise.resolve({
  invoices: [{ number: `PRIVATE_INVOICE_${id}` }],
}));
const qrData = mock((connection: unknown, id: string) => {
  void connection; void id;
  return Promise.resolve({ items: [], total: 0, pageSize: 20 });
});
const campaignData = mock(() => Promise.resolve({ campaigns: [], total: 0 }));
const tagData = mock(() => Promise.resolve([]));
const folderData = mock(() => Promise.resolve([]));
const exportData = mock((connection: unknown, id: string) => {
  void connection; void id;
  return Promise.resolve([]);
});
const featureGate = mock(() => Promise.resolve<Response | null>(null));
const renderPdf = mock(() => Promise.resolve(Readable.from([Buffer.from("%PDF-test")])));
mock.module("@/lib/dashboard", () => ({ getDashboardData: dashboardData }));
mock.module("@/lib/analytics", () => ({ getWorkspaceAnalytics: analyticsData }));
mock.module("@/lib/billing-panel-data", () => ({ loadBillingPanelData: billingData }));
mock.module("@qr/qr-core", () => ({
  listQr: qrData,
  listCampaigns: campaignData,
  listTags: tagData,
  listFolders: folderData,
  toPublicQr: (value: unknown) => value,
}));
mock.module("@/lib/report-export", () => ({
  getExportRows: exportData,
  isReportPeriod: (value: unknown) => ["1", "7", "30", "all", "custom"].includes(String(value)),
  periodToDates: () => ({}),
  rowsToCsv: () => "name,date\n",
  rowsToXlsx: () => new Uint8Array([1, 2, 3]),
}));
mock.module("@/lib/plan-guard", () => ({ featureGate }));
mock.module("@react-pdf/renderer", () => ({ renderToStream: renderPdf }));
mock.module("@/components/report-pdf", () => ({ ReportDocument: () => null }));
mock.module("next/dynamic", () => ({ default: () => () => null }));
mock.module("../app/(app)/workspaces/[id]/settings/settings-panel.tsx", () => ({ default: () => null }));
mock.module("../app/(app)/workspaces/[id]/qr/list-client", () => ({
  default: () => null, CreateFolderButton: () => null,
}));

const { default: dashboard } = await import("../app/(app)/dashboard/page.tsx");
const { default: analytics } = await import("../app/(app)/workspaces/[id]/analytics/page.tsx");
const { default: billing } = await import("../app/(app)/workspaces/[id]/billing/page.tsx");
const { default: qrList } = await import("../app/(app)/workspaces/[id]/qr/page.tsx");
const { default: settings } = await import("../app/(app)/workspaces/[id]/settings/page.tsx");
const { POST: exportReport } = await import("../app/api/workspaces/[id]/reports/export/route.ts");

function params(id = workspaceA) { return Promise.resolve({ id }); }
function searchParams(query: Record<string, string> = {}) { return Promise.resolve(query); }
function exportRequest(format = "csv") {
  return new Request("http://127.0.0.1/api/workspaces/test/reports/export", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ format, period: "30" }),
  });
}
async function redirectsTo(run: () => Promise<unknown>, target: string) {
  try { await run(); } catch (error) {
    expect((error as { digest?: string }).digest).toContain(`;${target};`);
    return;
  }
  throw new Error(`Expected redirect to ${target}`);
}
const loaders = [
  dashboardData, analyticsData, billingData, qrData, campaignData, tagData, folderData,
  exportData, featureGate, renderPdf,
];

dbTests("PR-M01 server data boundaries with real database membership and permissions", () => {
  beforeAll(async () => {
    if (!db || !sql) throw new Error("Missing dedicated database");
    const stamp = crypto.randomUUID();
    for (const role of [...roles, "other_owner", "outsider"] as const) {
      const [user] = await db.insert(schema.users).values({
        email: `${role}-${stamp}@medium-rbac.test`, emailVerifiedAt: new Date(), locale: "en",
      }).returning();
      principals[role] = {
        id: user!.id, email: user!.email, name: null, emailVerifiedAt: user!.emailVerifiedAt,
        twoFactorEnabled: false, isAdmin: false, locale: "en", timezone: "UTC", country: null,
        sessionId: crypto.randomUUID(),
      };
    }
    const [a, b] = await db.insert(schema.workspaces).values([
      { name: "Tenant A", ownerId: principals.owner.id },
      { name: "Tenant B", ownerId: principals.other_owner.id },
    ]).returning();
    workspaceA = a!.id; workspaceB = b!.id;
    await db.insert(schema.workspaceMembers).values([
      ...roles.map((role) => ({ workspaceId: workspaceA, userId: principals[role].id, role })),
      { workspaceId: workspaceB, userId: principals.other_owner.id, role: "owner" },
    ]);
    await db.insert(schema.subscriptions).values([
      { workspaceId: workspaceA, planTier: "pro" }, { workspaceId: workspaceB, planTier: "pro" },
    ]);
  });
  beforeEach(() => {
    currentUser = principals.owner;
    for (const loader of loaders) loader.mockClear();
    featureGate.mockResolvedValue(null);
  });

  for (const role of roles) {
    test(`${role}: QR and analytics pages enforce read permission before data loaders`, async () => {
      currentUser = principals[role];
      const analyticsPage = () => analytics({ params: params(), searchParams: searchParams() });
      const qrPage = () => qrList({ params: params(), searchParams: searchParams() });
      if (role === "billing") {
        await redirectsTo(analyticsPage, "/workspaces");
        await redirectsTo(qrPage, "/workspaces");
        expect(analyticsData).not.toHaveBeenCalled();
        expect(qrData).not.toHaveBeenCalled();
        expect(campaignData).not.toHaveBeenCalled();
        expect(tagData).not.toHaveBeenCalled();
        expect(folderData).not.toHaveBeenCalled();
      } else {
        await analyticsPage(); await qrPage();
        expect(analyticsData.mock.calls[0]?.[0]).toBe(workspaceA);
        expect(qrData.mock.calls[0]?.[1]).toBe(workspaceA);
      }
    });
    test(`${role}: dashboard checks the active workspace's role`, async () => {
      currentUser = principals[role];
      const run = () => dashboard({ searchParams: searchParams() });
      if (role === "billing") {
        await redirectsTo(run, `/workspaces/${workspaceA}/billing`);
        expect(dashboardData).not.toHaveBeenCalled();
      } else {
        await run(); expect(dashboardData.mock.calls[0]?.[0]).toBe(workspaceA);
      }
    });
    test(`${role}: billing page checks billing:read before loading invoices`, async () => {
      currentUser = principals[role];
      const run = () => billing({ params: params() });
      if (role === "editor" || role === "analyst") {
        await redirectsTo(run, "/workspaces"); expect(billingData).not.toHaveBeenCalled();
      } else {
        await run(); expect(billingData.mock.calls[0]?.[0]).toBe(workspaceA);
      }
    });
    test(`${role}: settings omits unauthorized billing props and rejects the billing query tab`, async () => {
      currentUser = principals[role];
      const tree = await settings({ params: params(), searchParams: searchParams({ tab: "billing" }) });
      const serialized = JSON.stringify(tree);
      if (role === "editor" || role === "analyst") {
        expect(billingData).not.toHaveBeenCalled();
        expect(serialized).not.toContain("PRIVATE_INVOICE_");
        expect(serialized).toContain('"billing":null');
        expect(serialized).toContain('"initialTab":"workspace"');
      } else {
        expect(billingData.mock.calls[0]?.[0]).toBe(workspaceA);
        expect(serialized).toContain(`PRIVATE_INVOICE_${workspaceA}`);
        expect(serialized).toContain('"initialTab":"billing"');
      }
    });
    for (const format of ["csv", "excel", "pdf"]) {
      test(`${role}: ${format} export uses analytics:read before feature/data/render checks`, async () => {
        currentUser = principals[role];
        const response = await exportReport(exportRequest(format), { params: params() });
        if (role === "billing") {
          expect(response.status).toBe(403);
          expect(featureGate).not.toHaveBeenCalled();
          expect(exportData).not.toHaveBeenCalled();
          expect(renderPdf).not.toHaveBeenCalled();
        } else {
          expect(response.status).toBe(200);
          expect(exportData.mock.calls[0]?.[1]).toBe(workspaceA);
        }
      });
    }
  }
  for (const principal of ["other_owner", "outsider"] as const) {
    test(`${principal}: membership in another workspace or no membership grants no tenant A data`, async () => {
      currentUser = principals[principal];
      await redirectsTo(() => analytics({ params: params(), searchParams: searchParams() }), "/workspaces");
      await redirectsTo(() => qrList({ params: params(), searchParams: searchParams() }), "/workspaces");
      await redirectsTo(() => billing({ params: params() }), "/workspaces");
      await redirectsTo(() => settings({ params: params(), searchParams: searchParams() }), "/workspaces");
      for (const format of ["csv", "excel", "pdf"]) {
        expect((await exportReport(exportRequest(format), { params: params() })).status).toBe(403);
      }
      for (const loader of loaders) expect(loader).not.toHaveBeenCalled();
    });
  }
  test("dashboard without any workspace redirects and another owner only loads their own workspace", async () => {
    currentUser = principals.outsider;
    await redirectsTo(() => dashboard({ searchParams: searchParams() }), "/workspaces");
    expect(dashboardData).not.toHaveBeenCalled();
    currentUser = principals.other_owner;
    await dashboard({ searchParams: searchParams() });
    expect(dashboardData.mock.calls[0]?.[0]).toBe(workspaceB);
  });
  test("an allowed role still fails the subscription feature gate", async () => {
    currentUser = principals.analyst;
    featureGate.mockResolvedValue(new Response("Plan feature required", { status: 402 }));
    const response = await exportReport(exportRequest(), { params: params() });
    expect(response.status).toBe(402);
    expect(exportData).not.toHaveBeenCalled();
    expect(renderPdf).not.toHaveBeenCalled();
  });
  test("anonymous exports return 401 before permission, feature and data access", async () => {
    currentUser = null;
    for (const format of ["csv", "excel", "pdf"]) {
      expect((await exportReport(exportRequest(format), { params: params() })).status).toBe(401);
    }
    for (const loader of loaders) expect(loader).not.toHaveBeenCalled();
  });
});
afterAll(async () => {
  if (!db || !sql) return;
  try {
    const workspaces = [workspaceA, workspaceB].filter(Boolean);
    if (workspaces.length) await db.delete(schema.workspaces).where(inArray(schema.workspaces.id, workspaces));
    const ids = Object.values(principals).map((user) => user.id);
    if (ids.length) await db.delete(schema.users).where(inArray(schema.users.id, ids));
  } finally { await sql.end(); }
});
