import Link from "next/link";
import { getDb } from "@qr/db";
import { formatMoney } from "@qr/billing-core";
import { requireAdmin } from "@/lib/admin-guard";
import { getRevenueSummary, listAdminPayments, parseRevenueFilters } from "@/lib/admin-revenue";

export const dynamic = "force-dynamic";

export default async function AdminRevenuePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const input = await searchParams;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(input)) if (typeof value === "string") query.set(key, value);
  const filters = parseRevenueFilters(query);
  if (!filters) return <div className="p-6"><h1 className="text-2xl font-semibold">Doanh thu</h1><p role="alert">Bộ lọc không hợp lệ. Chọn khoảng ngày tối đa 366 ngày.</p></div>;
  const [summary, payments] = await Promise.all([
    getRevenueSummary(getDb(), filters), listAdminPayments(getDb(), filters),
  ]);
  const max = summary.series.reduce((value, row) => BigInt(row.amount) > value ? BigInt(row.amount) : value, 1n);
  const money = (amount: number | string, currency: "VND" | "USD") => formatMoney(Number(amount), currency, "vi-VN");
  const link = (page: number) => { const p = new URLSearchParams(query); p.set("page", String(page)); return `/admin/revenue?${p}`; };
  const exportQuery = new URLSearchParams(query); exportQuery.delete("page");

  return <div className="mx-auto flex max-w-7xl flex-col gap-5 p-6">
    <div><h1 className="text-2xl font-semibold">Giao dịch và doanh thu</h1>
      <p className="text-sm text-muted-foreground">Tiền thanh toán thành công theo ngày ghi nhận, múi giờ Việt Nam. VND và USD được tính riêng.</p></div>
    <form method="GET" action="/admin/revenue" className="flex flex-wrap items-end gap-3 rounded-xl border bg-card p-4 text-sm">
      <label>Từ ngày<input name="from" type="date" defaultValue={filters.from} required className="mt-1 block rounded-lg border bg-background px-2 py-1.5" /></label>
      <label>Đến ngày<input name="to" type="date" defaultValue={filters.to} required className="mt-1 block rounded-lg border bg-background px-2 py-1.5" /></label>
      <label>Nhóm<select name="group" defaultValue={filters.group} className="mt-1 block rounded-lg border bg-background px-2 py-1.5"><option value="day">Ngày</option><option value="month">Tháng</option></select></label>
      <label>Tiền tệ<select name="currency" defaultValue={filters.currency} className="mt-1 block rounded-lg border bg-background px-2 py-1.5"><option value="">Tất cả</option><option>VND</option><option>USD</option></select></label>
      <label>Cổng<select name="gateway" defaultValue={filters.gateway} className="mt-1 block rounded-lg border bg-background px-2 py-1.5"><option value="">Tất cả</option>{["sepay", "paddle", "vnpay", "momo", "zalopay"].map((g) => <option key={g}>{g}</option>)}</select></label>
      <label>Trạng thái giao dịch<select name="status" defaultValue={filters.status} className="mt-1 block rounded-lg border bg-background px-2 py-1.5"><option value="">Tất cả</option>{["success", "pending", "failed", "refunded"].map((s) => <option key={s}>{s}</option>)}</select></label>
      <button className="rounded-lg bg-primary px-4 py-2 text-primary-foreground">Lọc</button>
    </form>
    <div className="flex flex-wrap gap-3">{(["VND", "USD"] as const).map((currency) => {
      const item = summary.totals.find((row) => row.currency === currency);
      return <div key={currency} className="min-w-44 rounded-xl border bg-card p-4"><div className="text-xs text-muted-foreground">Tiền thu {currency}</div>
        <div className="mt-1 text-xl font-semibold">{money(item?.amount ?? 0, currency)}</div><div className="text-xs">{item?.payments ?? 0} giao dịch</div></div>;
    })}</div>
    <section className="rounded-xl border bg-card p-4"><h2 className="mb-3 font-semibold">Xu hướng tiền thu</h2>
      {summary.series.length === 0 ? <p className="text-sm text-muted-foreground">Chưa có giao dịch thành công trong khoảng này.</p> :
        <div className="max-h-72 space-y-2 overflow-y-auto">{summary.series.map((row) => <div key={`${row.bucket}-${row.currency}`} className="grid grid-cols-[80px_42px_1fr_110px] items-center gap-2 text-xs">
          <span>{row.bucket}</span><span>{row.currency}</span><div className="h-3 rounded bg-secondary"><div className="h-3 rounded bg-primary" style={{ width: `${Number(BigInt(row.amount) * 100n / max)}%` }} /></div><span className="text-right">{money(row.amount, row.currency)}</span>
        </div>)}</div>}
    </section>
    <div className="flex items-center justify-between"><h2 className="font-semibold">Lịch sử giao dịch ({payments.total})</h2>
      <a href={`/api/admin/revenue/export?${exportQuery}`} className="rounded-lg border px-3 py-2 text-sm hover:bg-secondary">Xuất CSV</a></div>
    <div className="overflow-x-auto rounded-xl border bg-card"><table className="w-full text-left text-sm"><thead><tr className="border-b">
      {['Ngày ghi nhận', 'Workspace', 'Chủ', 'Cổng', 'Mã giao dịch', 'Gói', 'Số tiền', 'Trạng thái', 'Hóa đơn'].map((label) => <th key={label} className="p-3">{label}</th>)}
    </tr></thead><tbody>{payments.rows.map((row) => <tr key={row.id} className="border-b last:border-0">
      <td className="whitespace-nowrap p-3">{row.createdAt.toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}</td>
      <td className="p-3">{row.workspaceName}</td><td className="p-3">{row.ownerEmail}</td><td className="p-3">{row.gateway}</td>
      <td className="p-3 font-mono text-xs">{row.gatewayTxnId ?? "—"}</td><td className="p-3">{row.planTier ?? "—"}</td>
      <td className="whitespace-nowrap p-3">{money(row.amount, row.currency)}</td><td className="p-3">{row.status}</td><td className="p-3">{row.invoiceNumber ?? "—"}</td>
    </tr>)}</tbody></table>{payments.rows.length === 0 && <p className="p-5 text-sm text-muted-foreground">Không có giao dịch.</p>}</div>
    <nav aria-label="Phân trang giao dịch" className="flex justify-end gap-4 text-sm">
      {filters.page > 1 && <Link href={link(filters.page - 1)} className="underline">Trang trước</Link>}
      {filters.page * 30 < payments.total && <Link href={link(filters.page + 1)} className="underline">Trang sau</Link>}
    </nav>
    <p className="text-xs text-muted-foreground">Số tiền dựa trên giao dịch thành công đã ghi nhận; chưa trừ phí cổng, thuế hoặc phản ánh tiền quyết toán.</p>
  </div>;
}
