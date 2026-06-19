# Invoice PDF Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cho phép user tải hoá đơn PDF từ trang Billing — mỗi invoice có nút "PDF" và có nút "Tải tất cả".

**Architecture:** `buildInvoicePdfData()` đã có trong `billing-core` (pure domain). Route Next.js render PDF server-side bằng `@react-pdf/renderer`, stream thẳng về browser. BillingPanel truyền `id` invoice để gọi route.

**Tech Stack:** Next.js 16 App Router, `@react-pdf/renderer` ^4, TypeScript, Drizzle ORM, `@qr/billing-core`.

## Global Constraints

- Tiền luôn là **integer minor unit (đồng VND)** — không dùng float.
- Auth pattern: `requireUser()` từ `@/lib/auth-guard.ts`, sau đó `getMembership(db, workspaceId, userId)`.
- Mọi route dùng `export const runtime = "nodejs"` (PDF render cần Node, không chạy trên Edge).
- Không tự bịa scheme chữ ký gateway.
- TDD: viết test trước khi implement.
- Commit sau mỗi task xanh.

---

## File Map

| File | Thay đổi |
|------|----------|
| `apps/web/app/(app)/workspaces/[id]/billing/page.tsx` | Thêm `id` vào invoice query |
| `apps/web/app/(app)/workspaces/[id]/billing/billing-panel.tsx` | Thêm `id` vào `InvoiceRow`, wire nút PDF + "Tải tất cả" |
| `apps/web/components/invoice-pdf.tsx` | **Tạo mới** — React PDF component |
| `apps/web/app/api/workspaces/[id]/invoices/[invoiceId]/pdf/route.ts` | **Tạo mới** — stream PDF |
| `apps/web/app/api/workspaces/[id]/invoices/[invoiceId]/pdf/route.test.ts` | **Tạo mới** — test route |

---

### Task 1: Thêm `id` vào invoice query và InvoiceRow

**Files:**
- Modify: `apps/web/app/(app)/workspaces/[id]/billing/page.tsx`
- Modify: `apps/web/app/(app)/workspaces/[id]/billing/billing-panel.tsx`

**Interfaces:**
- Produces: `InvoiceRow.id: string` — dùng ở Task 4 để gọi route PDF

- [ ] **Step 1: Cập nhật query trong page.tsx — thêm `id` vào select**

Tìm đoạn query invoices (khoảng line 95–106), thêm `id`:

```typescript
// apps/web/app/(app)/workspaces/[id]/billing/page.tsx
// Trong Promise.all, thay đoạn query invoices:
db
  .select({
    id: schema.invoices.id,           // ← thêm dòng này
    number: schema.invoices.number,
    amount: schema.invoices.amount,
    issuedAt: schema.invoices.issuedAt,
    gateway: schema.payments.gateway,
    planTier: schema.payments.planTier,
    status: schema.payments.status,
  })
  .from(schema.invoices)
  .innerJoin(schema.payments, eq(schema.invoices.paymentId, schema.payments.id))
  .where(eq(schema.invoices.workspaceId, id))
  .orderBy(desc(schema.invoices.issuedAt))
  .limit(20),
```

- [ ] **Step 2: Thêm `id` vào map trong page.tsx (khoảng line 153)**

```typescript
// apps/web/app/(app)/workspaces/[id]/billing/page.tsx
const invoices = invoiceRows.map((r) => ({
  id: r.id,                        // ← thêm dòng này
  number: r.number,
  amount: fmtVnd(r.amount),
  issuedAt: r.issuedAt,
  gateway: r.gateway,
  planName: PLANS[r.planTier as Tier]?.name ?? r.planTier,
  paid: r.status === "success",
}));
```

- [ ] **Step 3: Thêm `id` vào interface InvoiceRow trong billing-panel.tsx (line 47)**

```typescript
// apps/web/app/(app)/workspaces/[id]/billing/billing-panel.tsx
interface InvoiceRow {
  id: string;       // ← thêm dòng này
  number: string;
  amount: string;
  issuedAt: Date | string;
  gateway: string;
  planName: string;
  paid: boolean;
}
```

- [ ] **Step 4: Kiểm tra TypeScript compile sạch**

```bash
cd /path/to/xQRcode && npx tsc --noEmit --project apps/web/tsconfig.json 2>&1 | grep "billing"
```

Expected: không có lỗi.

- [ ] **Step 5: Commit**

```bash
git add apps/web/app/\(app\)/workspaces/\[id\]/billing/page.tsx \
        apps/web/app/\(app\)/workspaces/\[id\]/billing/billing-panel.tsx
git commit -m "feat(billing): add invoice id to InvoiceRow for PDF download"
```

---

### Task 2: Cài @react-pdf/renderer + tạo InvoicePDF component

**Files:**
- Create: `apps/web/components/invoice-pdf.tsx`

**Interfaces:**
- Consumes: `InvoicePdfData` từ `@qr/billing-core` — `{ number, issuedAt, amount, currency: "VND", taxInfo }`
- Produces: `<InvoiceDocument data={InvoicePdfData} />` — React component render bằng @react-pdf

- [ ] **Step 1: Cài thư viện**

```bash
cd apps/web && bun add @react-pdf/renderer
```

- [ ] **Step 2: Tạo file component**

```tsx
// apps/web/components/invoice-pdf.tsx
import { Document, Page, Text, View, StyleSheet, Font } from "@react-pdf/renderer";
import type { InvoicePdfData } from "@qr/billing-core";

const styles = StyleSheet.create({
  page: {
    fontFamily: "Helvetica",
    fontSize: 11,
    padding: 48,
    color: "#111",
    backgroundColor: "#fff",
  },
  header: { marginBottom: 32 },
  title: { fontSize: 22, fontWeight: "bold", marginBottom: 4 },
  subtitle: { fontSize: 11, color: "#555" },
  divider: { borderBottom: "1pt solid #e5e7eb", marginVertical: 16 },
  row: { flexDirection: "row", justifyContent: "space-between", marginBottom: 6 },
  label: { color: "#6b7280" },
  value: { fontWeight: "bold" },
  amountBox: {
    backgroundColor: "#f9fafb",
    border: "1pt solid #e5e7eb",
    borderRadius: 4,
    padding: 12,
    marginTop: 20,
  },
  amountLabel: { fontSize: 10, color: "#6b7280", marginBottom: 4 },
  amountValue: { fontSize: 18, fontWeight: "bold" },
  footer: { marginTop: 40, fontSize: 9, color: "#9ca3af", textAlign: "center" },
});

function fmtVnd(n: number): string {
  return n.toLocaleString("vi-VN") + "đ";
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function InvoiceDocument({ data }: { data: InvoicePdfData }) {
  const { number, issuedAt, amount, currency, taxInfo } = data;
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>HOÁ ĐƠN</Text>
          <Text style={styles.subtitle}>xQRcode — Dịch vụ QR Code SaaS</Text>
        </View>

        <View style={styles.divider} />

        {/* Invoice meta */}
        <View style={styles.row}>
          <Text style={styles.label}>Số hoá đơn</Text>
          <Text style={styles.value}>{number}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>Ngày phát hành</Text>
          <Text>{fmtDate(issuedAt)}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>Đơn vị tiền tệ</Text>
          <Text>{currency}</Text>
        </View>

        {/* Tax info (nếu có) */}
        {(taxInfo.companyName || taxInfo.taxCode) && (
          <>
            <View style={styles.divider} />
            <Text style={{ marginBottom: 8, fontWeight: "bold" }}>Thông tin xuất hoá đơn</Text>
            {taxInfo.companyName && (
              <View style={styles.row}>
                <Text style={styles.label}>Đơn vị</Text>
                <Text>{taxInfo.companyName}</Text>
              </View>
            )}
            {taxInfo.taxCode && (
              <View style={styles.row}>
                <Text style={styles.label}>Mã số thuế</Text>
                <Text>{taxInfo.taxCode}</Text>
              </View>
            )}
            {taxInfo.address && (
              <View style={styles.row}>
                <Text style={styles.label}>Địa chỉ</Text>
                <Text>{taxInfo.address}</Text>
              </View>
            )}
            {taxInfo.email && (
              <View style={styles.row}>
                <Text style={styles.label}>Email</Text>
                <Text>{taxInfo.email}</Text>
              </View>
            )}
          </>
        )}

        {/* Amount */}
        <View style={styles.amountBox}>
          <Text style={styles.amountLabel}>TỔNG THANH TOÁN</Text>
          <Text style={styles.amountValue}>{fmtVnd(amount)}</Text>
        </View>

        <View style={styles.footer}>
          <Text>Hoá đơn này được tạo tự động bởi hệ thống xQRcode.</Text>
        </View>
      </Page>
    </Document>
  );
}
```

- [ ] **Step 3: Kiểm tra TypeScript compile**

```bash
npx tsc --noEmit --project apps/web/tsconfig.json 2>&1 | grep "invoice-pdf"
```

Expected: không có lỗi.

- [ ] **Step 4: Commit**

```bash
git add apps/web/components/invoice-pdf.tsx
git commit -m "feat(billing): add InvoiceDocument PDF component with @react-pdf/renderer"
```

---

### Task 3: Tạo API route GET /api/workspaces/[id]/invoices/[invoiceId]/pdf

**Files:**
- Create: `apps/web/app/api/workspaces/[id]/invoices/[invoiceId]/pdf/route.ts`
- Create: `apps/web/app/api/workspaces/[id]/invoices/[invoiceId]/pdf/route.test.ts`

**Interfaces:**
- Consumes: `buildInvoicePdfData()` từ `@qr/billing-core`, `InvoiceDocument` từ Task 2
- Produces: `GET /api/workspaces/:id/invoices/:invoiceId/pdf` → `application/pdf` blob

- [ ] **Step 1: Viết failing test**

```typescript
// apps/web/app/api/workspaces/[id]/invoices/[invoiceId]/pdf/route.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock dependencies
vi.mock("@/lib/auth-guard.ts", () => ({
  requireUser: vi.fn(),
}));
vi.mock("@qr/workspace", () => ({
  getMembership: vi.fn(),
}));
vi.mock("@qr/db", () => ({
  getDb: vi.fn(),
  schema: { invoices: {}, payments: {} },
}));
vi.mock("@react-pdf/renderer", () => ({
  renderToStream: vi.fn(),
}));

import { GET } from "./route";
import { requireUser } from "@/lib/auth-guard.ts";
import { getMembership } from "@qr/workspace";
import { getDb } from "@qr/db";
import { renderToStream } from "@react-pdf/renderer";

describe("GET /api/workspaces/[id]/invoices/[invoiceId]/pdf", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("trả 401 khi chưa đăng nhập", async () => {
    vi.mocked(requireUser).mockRejectedValue(new Error("Unauthorized"));
    const res = await GET(new Request("http://x"), {
      params: Promise.resolve({ id: "ws1", invoiceId: "inv1" }),
    });
    expect(res.status).toBe(401);
  });

  it("trả 403 khi không phải member", async () => {
    vi.mocked(requireUser).mockResolvedValue({ id: "u1" } as any);
    vi.mocked(getMembership).mockResolvedValue(null as any);
    const mockDb = { select: vi.fn().mockReturnThis(), from: vi.fn().mockReturnThis(), where: vi.fn().mockReturnThis(), innerJoin: vi.fn().mockReturnThis(), limit: vi.fn().mockResolvedValue([]) };
    vi.mocked(getDb).mockReturnValue(mockDb as any);
    const res = await GET(new Request("http://x"), {
      params: Promise.resolve({ id: "ws1", invoiceId: "inv1" }),
    });
    expect(res.status).toBe(403);
  });

  it("trả 404 khi invoice không tồn tại", async () => {
    vi.mocked(requireUser).mockResolvedValue({ id: "u1" } as any);
    vi.mocked(getMembership).mockResolvedValue("member" as any);
    const mockDb = { select: vi.fn().mockReturnThis(), from: vi.fn().mockReturnThis(), where: vi.fn().mockReturnThis(), innerJoin: vi.fn().mockReturnThis(), limit: vi.fn().mockResolvedValue([]) };
    vi.mocked(getDb).mockReturnValue(mockDb as any);
    const res = await GET(new Request("http://x"), {
      params: Promise.resolve({ id: "ws1", invoiceId: "inv-not-exist" }),
    });
    expect(res.status).toBe(404);
  });

  it("trả 200 + content-type application/pdf khi invoice tồn tại", async () => {
    vi.mocked(requireUser).mockResolvedValue({ id: "u1" } as any);
    vi.mocked(getMembership).mockResolvedValue("member" as any);
    const fakeInvoice = {
      number: "INV-202606-ABCDEF",
      amount: 199000,
      issuedAt: new Date("2026-06-01"),
      taxInfo: {},
    };
    const mockDb = { select: vi.fn().mockReturnThis(), from: vi.fn().mockReturnThis(), where: vi.fn().mockReturnThis(), innerJoin: vi.fn().mockReturnThis(), limit: vi.fn().mockResolvedValue([fakeInvoice]) };
    vi.mocked(getDb).mockReturnValue(mockDb as any);
    // Mock renderToStream to return a readable stream
    const { Readable } = await import("stream");
    const fakeStream = new Readable({ read() { this.push("PDF-bytes"); this.push(null); } });
    vi.mocked(renderToStream).mockResolvedValue(fakeStream as any);

    const res = await GET(new Request("http://x"), {
      params: Promise.resolve({ id: "ws1", invoiceId: "inv1" }),
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/pdf");
    expect(res.headers.get("content-disposition")).toContain("INV-202606-ABCDEF.pdf");
  });
});
```

- [ ] **Step 2: Chạy test — verify FAIL**

```bash
cd apps/web && bun test app/api/workspaces/\[id\]/invoices/\[invoiceId\]/pdf/route.test.ts
```

Expected: FAIL — "Cannot find module './route'"

- [ ] **Step 3: Implement route**

```typescript
// apps/web/app/api/workspaces/[id]/invoices/[invoiceId]/pdf/route.ts
import { and, eq } from "drizzle-orm";
import { renderToStream } from "@react-pdf/renderer";
import { getDb, schema } from "@qr/db";
import { getMembership } from "@qr/workspace";
import { buildInvoicePdfData } from "@qr/billing-core";
import { requireUser } from "@/lib/auth-guard.ts";
import { InvoiceDocument } from "@/components/invoice-pdf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string; invoiceId: string }> },
) {
  let user;
  try {
    user = await requireUser();
  } catch {
    return new Response("Unauthorized", { status: 401 });
  }

  const { id: workspaceId, invoiceId } = await params;
  const db = getDb();

  const role = await getMembership(db, workspaceId, user.id);
  if (!role) return new Response("Forbidden", { status: 403 });

  const [invoice] = await db
    .select({
      number: schema.invoices.number,
      amount: schema.invoices.amount,
      issuedAt: schema.invoices.issuedAt,
      taxInfo: schema.invoices.taxInfo,
    })
    .from(schema.invoices)
    .where(
      and(
        eq(schema.invoices.id, invoiceId),
        eq(schema.invoices.workspaceId, workspaceId),
      ),
    )
    .limit(1);

  if (!invoice) return new Response("Not Found", { status: 404 });

  const pdfData = buildInvoicePdfData(invoice);
  const stream = await renderToStream(<InvoiceDocument data={pdfData} />);

  // Chuyển Node.js ReadableStream → Web ReadableStream
  const { Readable } = await import("stream");
  const webStream = Readable.toWeb(stream as any) as ReadableStream;

  return new Response(webStream, {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="${pdfData.number}.pdf"`,
    },
  });
}
```

- [ ] **Step 4: Chạy test — verify PASS**

```bash
cd apps/web && bun test app/api/workspaces/\[id\]/invoices/\[invoiceId\]/pdf/route.test.ts
```

Expected: 4/4 PASS

- [ ] **Step 5: Commit**

```bash
git add apps/web/app/api/workspaces/\[id\]/invoices/\[invoiceId\]/pdf/
git commit -m "feat(billing): add GET /invoices/[invoiceId]/pdf route — stream PDF server-side"
```

---

### Task 4: Wire nút PDF trong BillingPanel

**Files:**
- Modify: `apps/web/app/(app)/workspaces/[id]/billing/billing-panel.tsx`

**Interfaces:**
- Consumes: `InvoiceRow.id` từ Task 1, route từ Task 3

- [ ] **Step 1: Thêm state + hàm download vào BillingPanel**

Thêm sau dòng `const [cycle, setCycle] = useState...` (khoảng line 300):

```typescript
// apps/web/app/(app)/workspaces/[id]/billing/billing-panel.tsx
const [downloadingId, setDownloadingId] = useState<string | null>(null);

async function downloadPdf(invoiceId: string, number: string) {
  setDownloadingId(invoiceId);
  try {
    const res = await fetch(`/api/workspaces/${workspaceId}/invoices/${invoiceId}/pdf`);
    if (!res.ok) throw new Error("failed");
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${number}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  } catch {
    alert("Không thể tải hoá đơn. Vui lòng thử lại.");
  } finally {
    setDownloadingId(null);
  }
}
```

- [ ] **Step 2: Wire nút PDF trong từng row (line ~720)**

Thay thế button tĩnh:

```tsx
{/* apps/web/app/(app)/workspaces/[id]/billing/billing-panel.tsx */}
<TableCell className="pr-[18px] text-right">
  <button
    onClick={() => downloadPdf(inv.id, inv.number)}
    disabled={downloadingId === inv.id}
    className="inline-flex items-center gap-1 text-[12.5px] text-muted-foreground cursor-pointer hover:text-foreground transition-colors disabled:opacity-50"
  >
    <Download className="size-3.5" />
    {downloadingId === inv.id ? "Đang tải..." : "PDF"}
  </button>
</TableCell>
```

- [ ] **Step 3: Wire nút "Tải tất cả" (line ~651)**

Nút "Tải tất cả" download từng invoice tuần tự:

```tsx
{/* apps/web/app/(app)/workspaces/[id]/billing/billing-panel.tsx */}
<Button
  variant="outline"
  size="sm"
  className="ml-auto"
  disabled={downloadingId !== null}
  onClick={async () => {
    for (const inv of invoices) {
      await downloadPdf(inv.id, inv.number);
    }
  }}
>
  <Download className="size-4" />
  Tải tất cả
</Button>
```

- [ ] **Step 4: TypeScript compile + web build pass**

```bash
npx tsc --noEmit --project apps/web/tsconfig.json 2>&1 | grep -i "billing\|invoice"
```

Expected: không lỗi.

- [ ] **Step 5: Commit**

```bash
git add apps/web/app/\(app\)/workspaces/\[id\]/billing/billing-panel.tsx
git commit -m "feat(billing): wire PDF download button in BillingPanel — per-invoice + download all"
```

---

## Self-Review

**Spec coverage:**
- [x] `buildInvoicePdfData()` được dùng đúng (domain logic tách rời khỏi render) — Task 3
- [x] PDF có đủ fields: number, issuedAt, amount, currency, taxInfo — Task 2
- [x] Chỉ member của workspace mới tải được PDF — Task 3 (auth + getMembership)
- [x] Filename = invoice number — Task 3 + 4
- [x] Tiền integer VND, không float — dùng `fmtVnd()` chỉ khi hiển thị — Task 2

**Không có placeholder.**

**Type consistency:** `InvoiceRow.id: string` → `downloadPdf(inv.id)` → route param `invoiceId` — nhất quán xuyên suốt.
