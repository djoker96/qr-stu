# Report Export Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Thay thế route export placeholder bằng dữ liệu thực — hỗ trợ CSV và Excel (xlsx), đồng thời wire nút "Xuất báo cáo" trên trang Analytics.

**Architecture:** Route `POST /api/workspaces/[id]/reports/export` nhận `{ format, period, qrIds? }`, query trực tiếp `qr_scan_events` theo date range, trả file CSV hoặc xlsx. Không thay đổi `getWorkspaceAnalytics()` — tạo query export riêng để YAGNI. DashboardHeader đã có wiring, chỉ cần fix route. Analytics page cần thêm onClick.

**Tech Stack:** Next.js 16 App Router, `xlsx` (SheetJS) ^0.18, TypeScript, Drizzle ORM.

## Global Constraints

- Auth pattern: `requireUser()` + `getMembership(db, workspaceId, userId)`.
- `export const runtime = "nodejs"` cho route có xlsx (không chạy Edge).
- Tiền: integer minor unit — không cần trong report scan (chỉ đếm số lượt).
- Không thay đổi signature của `getWorkspaceAnalytics()` — tránh break trang Analytics.
- TDD: viết test trước implement.
- Commit sau mỗi task xanh.

---

## File Map

| File | Thay đổi |
|------|----------|
| `apps/web/app/api/workspaces/[id]/reports/export/route.ts` | **Rewrite** — replace placeholder bằng dữ liệu thực |
| `apps/web/app/api/workspaces/[id]/reports/export/route.test.ts` | **Tạo mới** — test route |
| `apps/web/lib/report-export.ts` | **Tạo mới** — query + format logic |
| `apps/web/lib/report-export.test.ts` | **Tạo mới** — unit test format |
| `apps/web/app/(app)/workspaces/[id]/analytics/analytics-view.tsx` | Wire nút "Xuất báo cáo" |

---

### Task 1: Query + CSV export — thay thế placeholder

**Files:**
- Create: `apps/web/lib/report-export.ts`
- Create: `apps/web/lib/report-export.test.ts`
- Modify: `apps/web/app/api/workspaces/[id]/reports/export/route.ts`

**Interfaces:**
- Produces:
  - `getExportRows(db, workspaceId, from, to, qrIds?): Promise<ExportRow[]>`
  - `rowsToCsv(rows: ExportRow[]): string`
  - `ExportRow = { qrName: string; scannedAt: Date; country: string | null; device: string | null; os: string | null; browser: string | null; isBot: boolean }`

- [ ] **Step 1: Viết failing test cho report-export.ts**

```typescript
// apps/web/lib/report-export.test.ts
import { describe, it, expect } from "vitest";
import { rowsToCsv, periodToDates } from "./report-export";

describe("rowsToCsv", () => {
  it("xuất header CSV đúng format", () => {
    const csv = rowsToCsv([]);
    expect(csv).toContain("QR Name,Scanned At,Country,Device,OS,Browser,Is Bot");
  });

  it("xuất đúng 1 row dữ liệu", () => {
    const rows = [{
      qrName: "My QR",
      scannedAt: new Date("2026-06-01T10:00:00Z"),
      country: "VN",
      device: "Mobile",
      os: "iOS",
      browser: "Safari",
      isBot: false,
    }];
    const csv = rowsToCsv(rows);
    expect(csv).toContain("My QR");
    expect(csv).toContain("2026-06-01");
    expect(csv).toContain("VN");
    expect(csv).toContain("false");
  });

  it("escape dấu phẩy trong tên QR", () => {
    const rows = [{
      qrName: "My, QR",
      scannedAt: new Date("2026-06-01T10:00:00Z"),
      country: null,
      device: null,
      os: null,
      browser: null,
      isBot: false,
    }];
    const csv = rowsToCsv(rows);
    expect(csv).toContain('"My, QR"');
  });
});

describe("periodToDates", () => {
  it("period=7 → 7 ngày trước đến hôm nay", () => {
    const now = new Date("2026-06-18T00:00:00Z");
    const { from, to } = periodToDates("7", now);
    expect(from?.toISOString().slice(0, 10)).toBe("2026-06-11");
    expect(to).toBeUndefined();
  });

  it("period=30 → 30 ngày trước", () => {
    const now = new Date("2026-06-18T00:00:00Z");
    const { from } = periodToDates("30", now);
    expect(from?.toISOString().slice(0, 10)).toBe("2026-05-19");
  });

  it("period=all → không có from/to", () => {
    const { from, to } = periodToDates("all");
    expect(from).toBeUndefined();
    expect(to).toBeUndefined();
  });
});
```

- [ ] **Step 2: Chạy test — verify FAIL**

```bash
cd apps/web && bun test lib/report-export.test.ts
```

Expected: FAIL — "Cannot find module './report-export'"

- [ ] **Step 3: Implement report-export.ts**

```typescript
// apps/web/lib/report-export.ts
import { and, desc, eq, gte, inArray, lt } from "drizzle-orm";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";

export interface ExportRow {
  qrName: string;
  scannedAt: Date;
  country: string | null;
  device: string | null;
  os: string | null;
  browser: string | null;
  isBot: boolean;
}

export function periodToDates(
  period: string,
  now = new Date(),
): { from?: Date; to?: Date } {
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const days = Number(period);
  if (!isNaN(days) && days > 0) {
    return { from: new Date(today.getTime() - days * 86400_000) };
  }
  return {};
}

export async function getExportRows(
  db: Db,
  workspaceId: string,
  from?: Date,
  to?: Date,
  qrIds?: string[],
  limit = 10_000,
): Promise<ExportRow[]> {
  const conds = [eq(schema.qrCodes.workspaceId, workspaceId)];
  if (from) conds.push(gte(schema.qrScanEvents.scannedAt, from));
  if (to) conds.push(lt(schema.qrScanEvents.scannedAt, to));
  if (qrIds?.length) conds.push(inArray(schema.qrScanEvents.qrId, qrIds));

  const rows = await db
    .select({
      qrName: schema.qrCodes.name,
      scannedAt: schema.qrScanEvents.scannedAt,
      country: schema.qrScanEvents.country,
      device: schema.qrScanEvents.device,
      os: schema.qrScanEvents.os,
      browser: schema.qrScanEvents.browser,
      isBot: schema.qrScanEvents.isBot,
    })
    .from(schema.qrScanEvents)
    .innerJoin(schema.qrCodes, eq(schema.qrScanEvents.qrId, schema.qrCodes.id))
    .where(and(...conds))
    .orderBy(desc(schema.qrScanEvents.scannedAt))
    .limit(limit);

  return rows;
}

function escapeCell(val: string): string {
  if (val.includes(",") || val.includes('"') || val.includes("\n")) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return val;
}

export function rowsToCsv(rows: ExportRow[]): string {
  const header = "QR Name,Scanned At,Country,Device,OS,Browser,Is Bot";
  const lines = rows.map((r) =>
    [
      escapeCell(r.qrName),
      r.scannedAt.toISOString().slice(0, 19).replace("T", " "),
      r.country ?? "",
      r.device ?? "",
      r.os ?? "",
      r.browser ?? "",
      String(r.isBot),
    ].join(","),
  );
  return [header, ...lines].join("\n");
}
```

- [ ] **Step 4: Chạy test — verify PASS**

```bash
cd apps/web && bun test lib/report-export.test.ts
```

Expected: 6/6 PASS

- [ ] **Step 5: Rewrite route để trả CSV thật**

```typescript
// apps/web/app/api/workspaces/[id]/reports/export/route.ts
import { getDb } from "@qr/db";
import { getMembership } from "@qr/workspace";
import { requireUser } from "@/lib/auth-guard.ts";
import { getExportRows, rowsToCsv, periodToDates } from "@/lib/report-export";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let user;
  try {
    user = await requireUser();
  } catch {
    return new Response("Unauthorized", { status: 401 });
  }

  const { id: workspaceId } = await params;
  const db = getDb();

  const role = await getMembership(db, workspaceId, user.id);
  if (!role) return new Response("Forbidden", { status: 403 });

  const { format, period, qrIds } = (await request.json()) as {
    format: "csv" | "excel";
    period: string;
    qrIds?: string[];
  };

  const { from, to } = periodToDates(period);
  const rows = await getExportRows(db, workspaceId, from, to, qrIds);

  if (format === "excel") {
    // Excel sẽ implement ở Task 2
    return new Response("Excel chưa hỗ trợ", { status: 501 });
  }

  const csv = rowsToCsv(rows);
  const filename = `report-${period}-${new Date().toISOString().slice(0, 10)}.csv`;

  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${filename}"`,
    },
  });
}
```

- [ ] **Step 6: Viết test cho route**

```typescript
// apps/web/app/api/workspaces/[id]/reports/export/route.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/auth-guard.ts", () => ({ requireUser: vi.fn() }));
vi.mock("@qr/workspace", () => ({ getMembership: vi.fn() }));
vi.mock("@qr/db", () => ({ getDb: vi.fn(), schema: {} }));
vi.mock("@/lib/report-export", () => ({
  getExportRows: vi.fn(),
  rowsToCsv: vi.fn(),
  periodToDates: vi.fn(),
}));

import { POST } from "./route";
import { requireUser } from "@/lib/auth-guard.ts";
import { getMembership } from "@qr/workspace";
import { getExportRows, rowsToCsv, periodToDates } from "@/lib/report-export";

describe("POST /api/workspaces/[id]/reports/export", () => {
  beforeEach(() => vi.clearAllMocks());

  it("401 khi chưa login", async () => {
    vi.mocked(requireUser).mockRejectedValue(new Error("Unauthorized"));
    const res = await POST(new Request("http://x", { method: "POST", body: JSON.stringify({ format: "csv", period: "30" }) }), { params: Promise.resolve({ id: "ws1" }) });
    expect(res.status).toBe(401);
  });

  it("403 khi không phải member", async () => {
    vi.mocked(requireUser).mockResolvedValue({ id: "u1" } as any);
    vi.mocked(getMembership).mockResolvedValue(null as any);
    vi.mocked(getExportRows).mockResolvedValue([]);
    const res = await POST(new Request("http://x", { method: "POST", body: JSON.stringify({ format: "csv", period: "30" }) }), { params: Promise.resolve({ id: "ws1" }) });
    expect(res.status).toBe(403);
  });

  it("200 CSV với content-type đúng", async () => {
    vi.mocked(requireUser).mockResolvedValue({ id: "u1" } as any);
    vi.mocked(getMembership).mockResolvedValue("member" as any);
    vi.mocked(periodToDates).mockReturnValue({ from: new Date() });
    vi.mocked(getExportRows).mockResolvedValue([]);
    vi.mocked(rowsToCsv).mockReturnValue("QR Name,Scanned At,...\n");
    const res = await POST(
      new Request("http://x", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ format: "csv", period: "30" }) }),
      { params: Promise.resolve({ id: "ws1" }) },
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/csv");
    expect(res.headers.get("content-disposition")).toContain(".csv");
  });

  it("501 khi format=excel (chưa implement)", async () => {
    vi.mocked(requireUser).mockResolvedValue({ id: "u1" } as any);
    vi.mocked(getMembership).mockResolvedValue("member" as any);
    vi.mocked(periodToDates).mockReturnValue({});
    vi.mocked(getExportRows).mockResolvedValue([]);
    const res = await POST(
      new Request("http://x", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ format: "excel", period: "all" }) }),
      { params: Promise.resolve({ id: "ws1" }) },
    );
    expect(res.status).toBe(501);
  });
});
```

- [ ] **Step 7: Chạy test route — verify PASS**

```bash
cd apps/web && bun test app/api/workspaces/\[id\]/reports/export/route.test.ts
```

Expected: 4/4 PASS

- [ ] **Step 8: Commit**

```bash
git add apps/web/lib/report-export.ts \
        apps/web/lib/report-export.test.ts \
        apps/web/app/api/workspaces/\[id\]/reports/export/route.ts \
        apps/web/app/api/workspaces/\[id\]/reports/export/route.test.ts
git commit -m "feat(report): implement CSV export with real scan data — replace placeholder"
```

---

### Task 2: Thêm xlsx — Excel export

**Files:**
- Modify: `apps/web/lib/report-export.ts`
- Modify: `apps/web/lib/report-export.test.ts`
- Modify: `apps/web/app/api/workspaces/[id]/reports/export/route.ts`

**Interfaces:**
- Produces: `rowsToXlsx(rows: ExportRow[]): Buffer`

- [ ] **Step 1: Cài thư viện**

```bash
cd apps/web && bun add xlsx
```

- [ ] **Step 2: Viết failing test cho rowsToXlsx**

Thêm vào `apps/web/lib/report-export.test.ts`:

```typescript
import { rowsToXlsx } from "./report-export";
import * as XLSX from "xlsx";

describe("rowsToXlsx", () => {
  it("trả Buffer không rỗng", () => {
    const rows: ExportRow[] = [{
      qrName: "Test QR",
      scannedAt: new Date("2026-06-01T10:00:00Z"),
      country: "VN",
      device: "Mobile",
      os: "Android",
      browser: "Chrome",
      isBot: false,
    }];
    const buf = rowsToXlsx(rows);
    expect(Buffer.isBuffer(buf)).toBe(true);
    expect(buf.length).toBeGreaterThan(100);
  });

  it("workbook có sheet tên Scans", () => {
    const buf = rowsToXlsx([]);
    const wb = XLSX.read(buf, { type: "buffer" });
    expect(wb.SheetNames).toContain("Scans");
  });

  it("sheet có đủ 7 cột header", () => {
    const buf = rowsToXlsx([]);
    const wb = XLSX.read(buf, { type: "buffer" });
    const ws = wb.Sheets["Scans"]!;
    const data = XLSX.utils.sheet_to_json<string[]>(ws, { header: 1 });
    expect(data[0]).toHaveLength(7);
  });
});
```

- [ ] **Step 3: Chạy test — verify FAIL**

```bash
cd apps/web && bun test lib/report-export.test.ts 2>&1 | grep "rowsToXlsx"
```

Expected: FAIL — "rowsToXlsx is not exported"

- [ ] **Step 4: Thêm rowsToXlsx vào report-export.ts**

```typescript
// apps/web/lib/report-export.ts — thêm ở cuối file
import * as XLSX from "xlsx";

export function rowsToXlsx(rows: ExportRow[]): Buffer {
  const data = [
    ["QR Name", "Scanned At", "Country", "Device", "OS", "Browser", "Is Bot"],
    ...rows.map((r) => [
      r.qrName,
      r.scannedAt.toISOString().slice(0, 19).replace("T", " "),
      r.country ?? "",
      r.device ?? "",
      r.os ?? "",
      r.browser ?? "",
      r.isBot,
    ]),
  ];
  const ws = XLSX.utils.aoa_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Scans");
  return XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
}
```

- [ ] **Step 5: Chạy test — verify PASS**

```bash
cd apps/web && bun test lib/report-export.test.ts
```

Expected: tất cả PASS (bao gồm test từ Task 1)

- [ ] **Step 6: Thay 501 bằng Excel thật trong route**

```typescript
// apps/web/app/api/workspaces/[id]/reports/export/route.ts
// Thêm import:
import { getExportRows, rowsToCsv, rowsToXlsx, periodToDates } from "@/lib/report-export";

// Thay đoạn if (format === "excel"):
  if (format === "excel") {
    const buf = rowsToXlsx(rows);
    const filename = `report-${period}-${new Date().toISOString().slice(0, 10)}.xlsx`;
    return new Response(buf, {
      headers: {
        "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "content-disposition": `attachment; filename="${filename}"`,
      },
    });
  }
```

- [ ] **Step 7: Cập nhật test route — thay 501 bằng 200**

```typescript
// apps/web/app/api/workspaces/[id]/reports/export/route.test.ts
// Thêm mock rowsToXlsx trong vi.mock block:
vi.mock("@/lib/report-export", () => ({
  getExportRows: vi.fn(),
  rowsToCsv: vi.fn(),
  rowsToXlsx: vi.fn(),         // ← thêm
  periodToDates: vi.fn(),
}));

// Thay test "501 khi format=excel":
it("200 xlsx khi format=excel", async () => {
  vi.mocked(requireUser).mockResolvedValue({ id: "u1" } as any);
  vi.mocked(getMembership).mockResolvedValue("member" as any);
  vi.mocked(periodToDates).mockReturnValue({});
  vi.mocked(getExportRows).mockResolvedValue([]);
  vi.mocked(rowsToXlsx).mockReturnValue(Buffer.from("fake-xlsx"));
  const res = await POST(
    new Request("http://x", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ format: "excel", period: "all" }) }),
    { params: Promise.resolve({ id: "ws1" }) },
  );
  expect(res.status).toBe(200);
  expect(res.headers.get("content-type")).toContain("spreadsheetml");
  expect(res.headers.get("content-disposition")).toContain(".xlsx");
});
```

- [ ] **Step 8: Chạy tất cả test — verify PASS**

```bash
cd apps/web && bun test lib/report-export.test.ts app/api/workspaces/\[id\]/reports/export/route.test.ts
```

Expected: tất cả PASS

- [ ] **Step 9: Commit**

```bash
git add apps/web/lib/report-export.ts \
        apps/web/lib/report-export.test.ts \
        apps/web/app/api/workspaces/\[id\]/reports/export/route.ts \
        apps/web/app/api/workspaces/\[id\]/reports/export/route.test.ts
git commit -m "feat(report): add Excel (xlsx) export format with SheetJS"
```

---

### Task 3: Wire nút "Xuất báo cáo" trên trang Analytics

**Files:**
- Modify: `apps/web/app/(app)/workspaces/[id]/analytics/analytics-view.tsx`

**Interfaces:**
- Consumes: `POST /api/workspaces/:id/reports/export` từ Task 1+2, nhận `{ format, period, qrIds? }`

- [ ] **Step 1: Thêm state + hàm exportReport vào AnalyticsView**

Thêm sau `const [gran, setGran] = useState` (khoảng line 440):

```typescript
// apps/web/app/(app)/workspaces/[id]/analytics/analytics-view.tsx
const [exporting, setExporting] = useState(false);

async function exportReport(format: "csv" | "excel") {
  setExporting(true);
  try {
    const res = await fetch(`/api/workspaces/${workspaceId}/reports/export`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        format,
        period: "all",
        qrIds: activeQrIds.length ? activeQrIds : undefined,
      }),
    });
    if (!res.ok) throw new Error("Export failed");
    const blob = await res.blob();
    const ext = format === "excel" ? "xlsx" : "csv";
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `analytics-export.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  } catch {
    alert("Không thể xuất báo cáo. Vui lòng thử lại.");
  } finally {
    setExporting(false);
  }
}
```

- [ ] **Step 2: Thay thế nút tĩnh bằng dropdown export (line ~474)**

```tsx
{/* apps/web/app/(app)/workspaces/[id]/analytics/analytics-view.tsx */}
{/* Thay button "Xuất báo cáo" tĩnh: */}
<div className="relative">
  <button
    type="button"
    disabled={exporting}
    onClick={() => exportReport("csv")}
    onContextMenu={(e) => { e.preventDefault(); exportReport("excel"); }}
    className="inline-flex h-9 items-center gap-2 rounded-[var(--radius)] border border-input bg-card px-3 text-[13px] font-medium hover:bg-accent disabled:opacity-50"
    title="Click: CSV | Chuột phải: Excel"
  >
    <Download className="h-3.5 w-3.5" />
    {exporting ? "Đang xuất..." : "Xuất báo cáo"}
  </button>
</div>
```

> **Lưu ý:** Click chuột trái → CSV (format phổ biến, không cần thư viện). Chuột phải → Excel. Nếu muốn dropdown đẹp hơn, thay bằng shadcn `<DropdownMenu>` — nhưng tránh over-engineer cho MVP.

- [ ] **Step 3: Thêm `useState` vào imports nếu chưa có**

Kiểm tra dòng import đầu file:
```typescript
// Đảm bảo có useState trong import:
import { useState, useTransition } from "react";
```

- [ ] **Step 4: TypeScript compile**

```bash
npx tsc --noEmit --project apps/web/tsconfig.json 2>&1 | grep "analytics-view"
```

Expected: không lỗi.

- [ ] **Step 5: Commit**

```bash
git add apps/web/app/\(app\)/workspaces/\[id\]/analytics/analytics-view.tsx
git commit -m "feat(analytics): wire export button — CSV on click, Excel on right-click"
```

---

## Self-Review

**Spec coverage:**
- [x] Export CSV với dữ liệu scan thực từ DB — Task 1
- [x] Export Excel (xlsx) — Task 2
- [x] Filter theo QR cụ thể (qrIds) — Task 1 `getExportRows`
- [x] Filter theo period (7/30/all) — Task 1 `periodToDates`
- [x] Auth: chỉ member workspace mới export được — Task 1 route
- [x] DashboardHeader đã tự wire (có `exportReport` fn + gọi route) — không cần thay đổi
- [x] Analytics page nút "Xuất báo cáo" đã wire — Task 3
- [x] Giới hạn 10.000 rows để tránh OOM — Task 1 `getExportRows(... limit=10_000)`

**Không có placeholder.**

**Type consistency:** `ExportRow` → `rowsToCsv(rows)` / `rowsToXlsx(rows)` — nhất quán. `periodToDates("30")` → `{ from: Date }` — nhất quán với `getExportRows(db, wsId, from, to)`.
