"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useOptionalLocale } from "@/lib/intl-client";
import { dashboardText } from "@/lib/dashboard-copy";

interface Campaign {
  id: string;
  name: string;
  description: string | null;
  status: "draft" | "active" | "ended";
  startDate: string | null;
  endDate: string | null;
  createdAt: string;
}

interface CampaignReport {
  totalScans: number;
  uniqueScans: number;
  topQrs: { qrId: string; qrName: string; scanCount: number }[];
  dailyTrend: { date: string; scanCount: number; uniqueCount: number }[];
}

interface QrItem {
  id: string;
  name: string;
  slug: string | null;
  type: string;
}

const fmt = (n: number, locale = "vi") => n.toLocaleString(locale);
const fmtDate = (d: string | null | undefined, locale = "vi") =>
  d ? new Date(d).toLocaleDateString(locale) : "—";

const STATUS_MAP = {
  draft: { label: "Nháp", variant: "outline" as const },
  active: { label: "Đang chạy", variant: "default" as const },
  ended: { label: "Kết thúc", variant: "secondary" as const },
};

  function MiniChart({ data }: { data: { date: string; scanCount: number; uniqueCount: number }[] }) {
    const locale = useOptionalLocale();
    const tx = (value: string) => dashboardText(locale, value);
    if (data.length < 2)
      return (
        <div className="text-[13px] text-muted-foreground py-8 text-center">
          {tx("Không đủ dữ liệu")}
        </div>
      );

    const PAD = { top: 16, right: 12, bottom: 32, left: 48 };
    const barGap = 2;
    const groupGap = 4;
    const H = 200;
    const innerH = H - PAD.top - PAD.bottom;
    const max = Math.max(...data.map((d) => Math.max(d.scanCount, d.uniqueCount)), 1);
    const ySteps = 4;
    const yStepVal = Math.ceil(max / ySteps / 10) * 10 || 10;

    // Compute dynamic width: each group = 2 bars + gaps
    const barW = Math.max(6, Math.min(20, Math.floor(700 / data.length / 2.5)));
    const groupW = barW * 2 + barGap + groupGap;
    const totalW = data.length * groupW + PAD.left + PAD.right;
    const W = Math.max(totalW, 500);

    function yPos(v: number) { return PAD.top + innerH - (v / max) * innerH; }
    function xPos(groupIdx: number) { return PAD.left + groupIdx * groupW; }

    // Y-axis labels
    const yLabels = Array.from({ length: ySteps + 1 }, (_, i) => yStepVal * (ySteps - i));

    return (
      <div className="flex flex-col gap-3 w-full overflow-x-auto">
        {/* Legend */}
        <div className="flex items-center gap-4 text-[12px]">
          <span className="flex items-center gap-1.5">
            <span className="inline-block size-3 rounded-sm bg-primary" />
            {tx("Tổng lượt quét")}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block size-3 rounded-sm" style={{ backgroundColor: '#6366f1' }} />
            {tx("Lượt quét duy nhất")}
          </span>
        </div>

        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ minHeight: 200, maxHeight: 300 }} preserveAspectRatio="xMidYMid meet">
          {/* Gradient definition */}
          <defs>
            <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-primary)" stopOpacity={0.85} />
              <stop offset="100%" stopColor="var(--color-primary)" stopOpacity={0.5} />
            </linearGradient>
          </defs>

          {/* Grid lines + Y-axis labels */}
          {yLabels.map((val) => {
            const y = yPos(val);
            return (
              <g key={val}>
                <line x1={PAD.left} y1={y} x2={W - PAD.right} y2={y} stroke="var(--color-border)" strokeWidth={1} />
                <text x={PAD.left - 6} y={y + 4} textAnchor="end" className="fill-muted-foreground" fontSize={10}>
                  {val >= 1000 ? `${(val / 1000).toFixed(1)}k` : val}
                </text>
              </g>
            );
          })}

          {/* Bars */}
          {data.map((d, i) => {
            const gx = xPos(i);
            const totalH = (d.scanCount / max) * innerH;
            const uniqueH = (d.uniqueCount / max) * innerH;
            return (
              <g key={i}>
                {/* Total bar */}
                <rect
                  x={gx}
                  y={yPos(d.scanCount)}
                  width={barW}
                  height={totalH}
                  fill="url(#barGrad)"
                  rx={2}
                />
                {/* Unique bar */}
                <rect
                  x={gx + barW + barGap}
                  y={yPos(d.uniqueCount)}
                  width={barW}
                  height={uniqueH}
                  fill="#6366f1"
                  rx={2}
                  opacity={0.75}
                />
              </g>
            );
          })}

          {/* X-axis date labels (show all when <=14 days, otherwise spaced) */}
          {data.map((d, i) => {
            const showAll = data.length <= 14;
            const step = showAll ? 1 : Math.max(1, Math.floor(data.length / 10));
            if (i % step !== 0 && i !== data.length - 1) return null;
            const parts = d.date.split("-");
            const label = `${parts[2]}/${parts[1]}`;
            return (
              <text key={i} x={xPos(i) + barW} y={H - 6} textAnchor="end" className="fill-muted-foreground" fontSize={10} transform={`rotate(-40, ${xPos(i) + barW}, ${H - 6})`}>
                {label}
              </text>
            );
          })}
        </svg>
      </div>
    );
  }

function StatCard({ label, value }: { label: string; value: string | number }) {
  const locale = useOptionalLocale();
  return (
    <div className="rounded-[var(--radius)] border p-4">
      <div className="text-[11.5px] text-muted-foreground mb-1">{label}</div>
      <div className="text-2xl font-semibold">{typeof value === "number" ? fmt(value, locale) : value}</div>
    </div>
  );
}

export default function CampaignDetailClient({
  workspaceId,
  campaignId,
  canWrite,
}: {
  workspaceId: string;
  campaignId: string;
  canWrite: boolean;
}) {
  const router = useRouter();
  const locale = useOptionalLocale();
  const tx = (value: string, vars?: Record<string, string | number>) => dashboardText(locale, value, vars);
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [report, setReport] = useState<CampaignReport | null>(null);
  const [qrs, setQrs] = useState<QrItem[]>([]);
  const [tab, setTab] = useState<"report" | "qrs">("report");
  const [period, setPeriod] = useState<"7" | "30" | "all" | "custom">("30");
  const [customFrom, setCustomFrom] = useState(() => {
    const d = new Date(); d.setDate(d.getDate() - 30);
    return d.toISOString().slice(0, 10);
  });
  const [customTo, setCustomTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Edit state
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editStart, setEditStart] = useState("");
  const [editEnd, setEditEnd] = useState("");
  const [saving, setSaving] = useState(false);

  // End campaign confirmation
  const [showEndModal, setShowEndModal] = useState(false);
  // Delete campaign confirmation
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  // Attach QR state
  const [attachInput, setAttachInput] = useState("");
  const [attaching, setAttaching] = useState(false);

  const base = `/api/workspaces/${workspaceId}/campaigns/${campaignId}`;

  const fetchCampaign = useCallback(async () => {
    const res = await fetch(base);
    if (!res.ok) throw new Error("not_found");
    const data = await res.json();
    const c = data.campaign as Campaign;
    setCampaign(c);
    setEditName(c.name);
    setEditDesc(c.description ?? "");
    setEditStart(c.startDate ? c.startDate.slice(0, 10) : "");
    setEditEnd(c.endDate ? c.endDate.slice(0, 10) : "");
  }, [base]);

  const fetchReport = useCallback(async (from?: string, to?: string) => {
    const q = new URLSearchParams();
    if (from) q.set("from", from);
    if (to) q.set("to", to);
    const res = await fetch(`${base}/report?${q}`);
    if (!res.ok) return;
    const data = await res.json();
    setReport(data as CampaignReport);
  }, [base]);

  function getPeriodDates(p: string): { from?: string; to?: string } {
    if (p === "custom") {
      return { from: new Date(customFrom).toISOString(), to: new Date(customTo).toISOString() };
    }
    if (p === "all") {
      return {}; // Không gửi from/to → API trả về toàn bộ
    }
    const to = new Date();
    const from = new Date();
    from.setDate(from.getDate() - parseInt(p));
    return { from: from.toISOString(), to: to.toISOString() };
  }

  const fetchQrs = useCallback(async () => {
    const res = await fetch(`${base}/qrs`);
    if (!res.ok) return;
    const data = await res.json();
    setQrs(data.qrs ?? []);
  }, [base]);

  useEffect(() => {
    setLoading(true);
    const dates = getPeriodDates(period);
    Promise.all([fetchCampaign(), fetchReport(dates.from, dates.to), fetchQrs()])
      .catch(() => setError(tx("Không tải được dữ liệu chiến dịch.")))
      .finally(() => setLoading(false));
  }, [fetchCampaign, fetchReport, fetchQrs, period]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!loading) {
      const dates = getPeriodDates(period);
      fetchReport(dates.from, dates.to);
    }
  }, [period]); // eslint-disable-line react-hooks/exhaustive-deps

  async function changeStatus(newStatus: Campaign["status"]) {
    if (!campaign) return;
    // Không cho phép chuyển về Nháp nếu chiến dịch đã có dữ liệu
    if (newStatus === "draft" && (report?.totalScans ?? 0) > 0) {
      setError(tx("Không thể chuyển về Nháp vì chiến dịch đã có dữ liệu."));
      return;
    }
    await fetch(base, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: newStatus }),
    });
    await fetchCampaign();
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(base, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName.trim() || undefined,
          description: editDesc.trim() || null,
          startDate: editStart || null,
          endDate: editEnd || null,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error ?? "failed");
      }
      await fetchCampaign();
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : tx("Lưu thất bại."));
    } finally {
      setSaving(false);
    }
  }

  async function deleteCampaign() {
    await fetch(base, { method: "DELETE" });
    router.push(`/workspaces/${workspaceId}/campaigns`);
  }

  async function detachQr(qrId: string) {
    await fetch(`${base}/attach`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ qrIds: [qrId], action: "detach" }),
    });
    await fetchQrs();
  }

  async function attachQr(e: React.FormEvent) {
    e.preventDefault();
    const input = attachInput.trim();
    if (!input) return;
    setAttaching(true);
    try {
      // input có thể là UUID hoặc slug — API /qrs?search tìm, lấy id
      // thử xem input là valid UUID trước
      const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      let qrId = uuidRe.test(input) ? input : null;

      if (!qrId) {
        // tìm qua list endpoint của workspace
        const searchRes = await fetch(
          `/api/workspaces/${workspaceId}/qr-codes?search=${encodeURIComponent(input)}&limit=1`
        );
        if (searchRes.ok) {
          const d = await searchRes.json();
          qrId = d.qrs?.[0]?.id ?? null;
        }
      }

      if (!qrId) {
        setError(`${tx("Không tìm thấy QR")}: ${input}`);
        return;
      }

      await fetch(`${base}/attach`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ qrIds: [qrId], action: "attach" }),
      });
      setAttachInput("");
      await fetchQrs();
    } finally {
      setAttaching(false);
    }
  }

  if (loading)
    return <div className="p-6 text-[13px] text-muted-foreground">{tx("Đang tải...")}</div>;
  if (!campaign)
    return <div className="p-6 text-[13px] text-destructive">{tx("Không tìm thấy chiến dịch.")}</div>;

  const statusInfo = { ...STATUS_MAP[campaign.status], label: tx(STATUS_MAP[campaign.status].label) };

  return (
    <div className="flex flex-col gap-5 p-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-1 text-[12.5px] text-muted-foreground">
        <Link href={`/workspaces/${workspaceId}/campaigns`} className="hover:underline">
          {tx("Chiến dịch")}
        </Link>
        <span>/</span>
        <span className="font-medium text-[13px]">{campaign.name}</span>
      </div>

      {error && (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-[13px] text-destructive">
          {error}
          <button className="ml-3 underline text-[12px]" onClick={() => setError(null)}>{tx("Đóng")}</button>
        </div>
      )}

      {/* Main layout */}
      <div
        className="grid gap-6"
        style={{ gridTemplateColumns: "300px 1fr" }}
      >
        {/* Left panel */}
        <div className="flex flex-col gap-4">
          <div className="rounded-[var(--radius)] border p-4 flex flex-col gap-3">
            {!editing ? (
              <>
                <div className="flex items-start justify-between gap-2">
                  <h1 className="text-[17px] font-semibold leading-tight">{campaign.name}</h1>
                  <Badge variant={statusInfo.variant} className="text-[11px] shrink-0">
                    {statusInfo.label}
                  </Badge>
                </div>
                {campaign.description && (
                  <p className="text-[13px] text-muted-foreground">{campaign.description}</p>
                )}
                <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[12.5px]">
                  <span className="text-muted-foreground">{tx("Bắt đầu")}</span>
                  <span>{fmtDate(campaign.startDate, locale)}</span>
                  <span className="text-muted-foreground">{tx("Kết thúc")}</span>
                  <span>{fmtDate(campaign.endDate, locale)}</span>
                  <span className="text-muted-foreground">{tx("Tạo lúc")}</span>
                  <span>{fmtDate(campaign.createdAt, locale)}</span>
                </div>
                {canWrite && (
                  <Button variant="outline" size="sm" className="w-full" onClick={() => setEditing(true)}>
                    {tx("Chỉnh sửa")}
                  </Button>
                )}
              </>
            ) : (
              <form onSubmit={saveEdit} className="flex flex-col gap-2">
                <Input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder={`${tx("Tên chiến dịch")} *`}
                  required
                />
                <Input
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  placeholder={`${tx("Mô tả")} ${tx("(tuỳ chọn)")}`}
                />
                <label className="text-[11.5px] text-muted-foreground">{tx("Bắt đầu")}</label>
                <Input type="date" value={editStart} onChange={(e) => setEditStart(e.target.value)} />
                <label className="text-[11.5px] text-muted-foreground">{tx("Kết thúc")}</label>
                <Input type="date" value={editEnd} onChange={(e) => setEditEnd(e.target.value)} />
                <div className="flex gap-2">
                  <Button type="submit" size="sm" disabled={saving} className="flex-1">
                    {saving ? tx("Đang lưu...") : tx("Lưu")}
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => setEditing(false)}>
                    {tx("Huỷ")}
                  </Button>
                </div>
              </form>
            )}
          </div>

          {/* Status change */}
          {canWrite && campaign.status === "draft" && (
            <Button variant="outline" size="sm" onClick={() => changeStatus("active")}>
              {tx("Kích hoạt")}
            </Button>
          )}
          {canWrite && campaign.status === "active" && (
            <Button variant="outline" size="sm" onClick={() => setShowEndModal(true)}>
              {tx("Kết thúc")}
            </Button>
          )}
          {canWrite && campaign.status === "ended" && (
            <Button variant="outline" size="sm" onClick={() => changeStatus("active")}>
              {tx("Chạy lại")}
            </Button>
          )}

          {/* Danger zone */}
          {canWrite && (
            <div className="rounded-[var(--radius)] border border-destructive/30 p-4">
              <div className="text-[12px] font-medium text-destructive mb-2">{tx("Vùng nguy hiểm")}</div>
              <Button
                variant="destructive"
                size="sm"
                className="w-full"
                onClick={() => setShowDeleteModal(true)}
              >
                {tx("Xoá chiến dịch")}
              </Button>
              <p className="text-[11px] text-muted-foreground mt-2">
                {tx("QR codes không bị xóa, chỉ tách khỏi chiến dịch.")}
              </p>
            </div>
          )}
        </div>

        {/* Right panel */}
        <div className="flex flex-col gap-4">
          {/* Stat cards */}
          <div className="grid grid-cols-2 gap-4">
            <StatCard label={tx("Tổng lượt quét")} value={report?.totalScans ?? 0} />
            <StatCard label={tx("Lượt quét duy nhất")} value={report?.uniqueScans ?? 0} />
          </div>

          {/* Tabs */}
          <div className="flex border-b gap-0">
            {(["report", "qrs"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={[
                  "px-4 py-2 text-[13px] font-medium -mb-px border-b-2 transition-colors",
                  tab === t
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                ].join(" ")}
              >
                {t === "report" ? tx("Báo cáo") : tx("Mã QR")}
              </button>
            ))}
          </div>

          {/* Tab: Báo cáo */}
          {tab === "report" && (
            <div className="flex flex-col gap-4">
              {/* Period selector */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-[12.5px] text-muted-foreground">{tx("Khoảng thời gian:")}</span>
                  {(["7", "30", "all", "custom"] as const).map((p) => (
                    <button
                      key={p}
                      onClick={() => setPeriod(p)}
                      className={[
                        "px-3 py-1 rounded-md text-[12.5px] border transition-colors",
                        period === p
                          ? "bg-primary text-primary-foreground border-primary"
                          : "border-border text-muted-foreground hover:border-foreground",
                      ].join(" ")}
                    >
                      {p === "all" ? tx("Toàn thời gian") : p === "custom" ? tx("Tuỳ chỉnh ngày") : `${p} ${tx("Ngày").toLowerCase()}`}
                    </button>
                  ))}
                </div>
                {period === "custom" && (
                  <div className="flex items-center gap-2 ml-1">
                    <Input
                      type="date"
                      value={customFrom}
                      onChange={(e) => setCustomFrom(e.target.value)}
                      className="h-8 w-[160px] text-[12.5px]"
                    />
                    <span className="text-[12.5px] text-muted-foreground">→</span>
                    <Input
                      type="date"
                      value={customTo}
                      onChange={(e) => setCustomTo(e.target.value)}
                      className="h-8 w-[160px] text-[12.5px]"
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 text-[12px]"
                      onClick={() => {
                        const dates = getPeriodDates("custom");
                        fetchReport(dates.from, dates.to);
                      }}
                    >
                      {tx("Áp dụng")}
                    </Button>
                  </div>
                )}
              </div>

              {/* Daily trend chart */}
              <div className="rounded-[var(--radius)] border p-4">
                <div className="text-[12.5px] font-medium mb-3">
                  {tx("Lượt quét theo ngày")}
                  <span className="font-normal text-muted-foreground">
                    {period === "all"
                      ? tx("Toàn bộ thời gian")
                      : period === "custom"
                        ? `${new Date(customFrom).toLocaleDateString(locale)} – ${new Date(customTo).toLocaleDateString(locale)}`
                        : `${period} ${tx("Ngày").toLowerCase()}`}
                  </span>
                </div>
                <MiniChart data={report?.dailyTrend ?? []} />
              </div>

              {/* Top QRs */}
              {report && report.topQrs.length > 0 && (
                <div className="rounded-[var(--radius)] border">
                  <div className="px-4 pt-3 pb-2 text-[12.5px] font-medium">{tx("Top QR Codes")}</div>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{tx("Tên QR")}</TableHead>
                        <TableHead className="text-right">{tx("Lượt quét")}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {report.topQrs.map((q) => (
                        <TableRow key={q.qrId}>
                          <TableCell className="text-[13px]">{q.qrName}</TableCell>
                          <TableCell className="text-right text-[13px]">{fmt(q.scanCount)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}

              {report && report.topQrs.length === 0 && (
                <div className="text-center text-[13px] text-muted-foreground py-8">
                  {tx("Chưa có dữ liệu quét trong khoảng thời gian này.")}
                </div>
              )}
            </div>
          )}

          {/* Tab: QR Codes */}
          {tab === "qrs" && (
            <div className="flex flex-col gap-4">
              {canWrite && (
                <form onSubmit={attachQr} className="flex gap-2">
                  <Input
                    value={attachInput}
                    onChange={(e) => setAttachInput(e.target.value)}
                    placeholder={tx("Nhập ID hoặc tên QR để thêm vào chiến dịch")}
                    className="flex-1"
                  />
                  <Button type="submit" disabled={attaching || !attachInput.trim()} size="sm">
                    {attaching ? tx("Đang thêm...") : tx("Thêm")}
                  </Button>
                </form>
              )}

              {qrs.length === 0 ? (
                <div className="text-center text-[13px] text-muted-foreground py-8">
                  {tx("Chưa có QR code nào trong chiến dịch.")}
                </div>
              ) : (
                <div className="rounded-[var(--radius)] border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{tx("Tên")}</TableHead>
                        <TableHead>{tx("Loại")}</TableHead>
                        <TableHead>{tx("Slug")}</TableHead>
                        {canWrite && <TableHead />}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {qrs.map((qr) => (
                        <TableRow key={qr.id}>
                          <TableCell>
                            <Link
                              href={`/workspaces/${workspaceId}/qr/${qr.id}`}
                              className="text-[13px] font-medium hover:underline"
                            >
                              {qr.name}
                            </Link>
                          </TableCell>
                          <TableCell className="text-[12.5px] text-muted-foreground capitalize">
                            {qr.type}
                          </TableCell>
                          <TableCell className="font-mono text-[11.5px] text-muted-foreground">
                            {qr.slug ?? "—"}
                          </TableCell>
                          {canWrite && (
                            <TableCell>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-destructive hover:text-destructive text-[12px]"
                                onClick={() => detachQr(qr.id)}
                              >
                                {tx("Tách")}
                              </Button>
                            </TableCell>
                          )}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Confirmation modal — Kết thúc chiến dịch */}
      {showEndModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          {/* Overlay */}
          <div className="absolute inset-0 bg-black/50" onClick={() => setShowEndModal(false)} />
          {/* Modal */}
          <div className="relative bg-background rounded-xl border shadow-xl p-6 w-full max-w-sm mx-4">
            <h2 className="text-[15px] font-semibold mb-2">{tx("Kết thúc chiến dịch")}</h2>
            <p className="text-[13px] text-muted-foreground mb-6">
              {tx("Bạn có chắc muốn kết thúc chiến dịch này không?")}
            </p>
            <div className="flex gap-3 justify-end">
              <Button variant="outline" size="sm" onClick={() => setShowEndModal(false)}>
                {tx("Huỷ")}
              </Button>
              <Button
                variant="default"
                size="sm"
                onClick={() => {
                  setShowEndModal(false);
                  changeStatus("ended");
                }}
              >
                {tx("Xác nhận")}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation modal — Xoá chiến dịch */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50" onClick={() => setShowDeleteModal(false)} />
          <div className="relative bg-background rounded-xl border shadow-xl p-6 w-full max-w-sm mx-4">
            <h2 className="text-[15px] font-semibold mb-2">{tx("Xoá chiến dịch")}</h2>
            <p className="text-[13px] text-muted-foreground mb-1">
              {tx("Bạn có chắc muốn xoá chiến dịch này không?")}
            </p>
            <p className="text-[12px] text-muted-foreground mb-6">
              {tx("QR codes sẽ không bị xoá, chỉ tách khỏi chiến dịch.")}
            </p>
            <div className="flex gap-3 justify-end">
              <Button variant="outline" size="sm" onClick={() => setShowDeleteModal(false)}>
                {tx("Huỷ")}
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => {
                  setShowDeleteModal(false);
                  deleteCampaign();
                }}
              >
                {tx("Xác nhận")}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
