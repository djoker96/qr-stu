"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useTabMotion } from "@/components/use-tab-motion";
import styles from "../campaigns.module.css";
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
  campaignId?: string | null;
}

const fmt = (n: number, locale = "vi") => n.toLocaleString(locale);
const fmtDate = (d: string | null | undefined, locale = "vi") =>
  d ? new Date(d).toLocaleDateString(locale, { timeZone: "UTC" }) : "—";

const STATUS_MAP = {
  draft: { label: "Nháp", variant: "outline" as const },
  active: { label: "Đang chạy", variant: "default" as const },
  ended: { label: "Kết thúc", variant: "secondary" as const },
};

function MiniChart({ data }: { data: { date: string; scanCount: number; uniqueCount: number }[] }) {
  const locale = useOptionalLocale();
  const tx = (value: string) => dashboardText(locale, value);
  if (!data.length)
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
  const peak = Math.max(...data.map((d) => Math.max(d.scanCount, d.uniqueCount)), 1);
  const ySteps = 4;
  const yStepVal = Math.ceil(peak / ySteps);
  const max = ySteps * yStepVal;

  // Compute dynamic width: each group = 2 bars + gaps
  const barW = Math.max(6, Math.min(20, Math.floor(700 / data.length / 2.5)));
  const W = Math.max(data.length * (barW * 2 + barGap + groupGap) + PAD.left + PAD.right, 360);
  const groupW = (W - PAD.left - PAD.right) / data.length;
  const step = Math.ceil(42 / groupW);

  function yPos(v: number) { return PAD.top + innerH - (v / max) * innerH; }
  function xPos(groupIdx: number) { return PAD.left + (groupIdx + 0.5) * groupW - barW - barGap / 2; }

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
          <span className="inline-block size-3 rounded-sm" style={{ backgroundColor: "var(--chart-2)" }} />
          {tx("Lượt quét duy nhất")}
        </span>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ minWidth: W, maxHeight: 300 }} preserveAspectRatio="xMidYMid meet">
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
                fill="var(--chart-2)"
                rx={2}
                opacity={0.75}
              />
            </g>
          );
        })}

        {data.map((d, i) => {
          // Reserve room for the final date even when the last interval is shorter.
          const remaining = data.length - 1 - i;
          if (remaining && (i % step || remaining < step)) return null;
          const parts = d.date.split("-");
          const label = `${parts[2]}/${parts[1]}`;
          return (
            <text key={i} x={xPos(i) + barW} y={H - 10} textAnchor="middle" className="fill-muted-foreground" fontSize={11}>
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
  shortHistory,
  canWrite,
}: {
  workspaceId: string;
  campaignId: string;
  canWrite: boolean;
  shortHistory: boolean;
}) {
  const router = useRouter();
  const locale = useOptionalLocale();
  const tx = (value: string, vars?: Record<string, string | number>) => dashboardText(locale, value, vars);
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [report, setReport] = useState<CampaignReport | null>(null);
  const [qrs, setQrs] = useState<QrItem[]>([]);
  const [tab, setTab] = useState<"report" | "qrs">("report");
  const motion = useTabMotion();
  const [period, setPeriod] = useState<"7" | "30" | "all" | "custom">(shortHistory ? "7" : "30");
  const [customFrom, setCustomFrom] = useState(() => {
    const d = new Date(); d.setDate(d.getDate() - (shortHistory ? 6 : 29));
    return d.toISOString().slice(0, 10);
  });
  const [customTo, setCustomTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [range, setRange] = useState({ period: shortHistory ? "7" : "30", from: "", to: "" });
  const [invalid, setInvalid] = useState(false);
  const [reportLoading, setReportLoading] = useState(true);
  const [reportFailed, setReportFailed] = useState(false);
  const [version, setVersion] = useState(0);
  const [matches, setMatches] = useState<QrItem[]>([]);
  const [matchPage, setMatchPage] = useState(1);
  const [matchPages, setMatchPages] = useState(1);
  const dialog = useRef<HTMLDialogElement>(null);
  const [action, setAction] = useState<"end" | "delete">("end");
  const [changing, setChanging] = useState(false);

  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editStart, setEditStart] = useState("");
  const [editEnd, setEditEnd] = useState("");
  const [saving, setSaving] = useState(false);

  const [attachInput, setAttachInput] = useState("");
  const [attaching, setAttaching] = useState(false);

  const base = `/api/workspaces/${workspaceId}/campaigns/${campaignId}`;

  const fetchCampaign = useCallback(async () => {
    const res = await fetch(base);
    if (!res.ok) throw new Error("not_found");
    const data = await res.json();
    const c = data.campaign as Campaign;
    setCampaign(c);
  }, [base]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const q = new URLSearchParams();
    if (range.period === "custom") {
      q.set("from", range.from + "T00:00:00.000Z");
      q.set("to", range.to + "T23:59:59.999Z");
    } else if (range.period !== "all") {
      const now = Date.now();
      q.set("from", new Date(now - Number(range.period) * 86400000).toISOString());
      q.set("to", new Date(now).toISOString());
    }
    setReportLoading(true);
    setReportFailed(false);
    fetch(`${base}/report?${q}`, { signal })
      .then(res => {
        if (!res.ok) throw new Error("report");
        return res.json();
      })
      .then(data => { if (!signal.aborted) setReport(data); })
      .catch(() => {
        if (!signal.aborted) { setReport(null); setReportFailed(true); }
      })
      .finally(() => { if (!signal.aborted) setReportLoading(false); });
    return () => controller.abort();
  }, [base, range, version]);

  const fetchQrs = useCallback(async () => {
    const res = await fetch(`${base}/qrs`);
    if (!res.ok) throw new Error("qrs");
    const data = await res.json();
    const rows: QrItem[] = data.qrs ?? [];
    setQrs(rows);
    return rows;
  }, [base]);

  useEffect(() => {
    setLoading(true);
    Promise.all([fetchCampaign(), fetchQrs()])
      .catch(() => setError(dashboardText(locale, "Không tải được dữ liệu chiến dịch.")))
      .finally(() => setLoading(false));
  }, [fetchCampaign, fetchQrs, locale]);

  async function changeStatus(next: "active" | "ended" | "delete") {
    if (changing) return;
    setChanging(true);
    setError(null);
    try {
      const res = await fetch(base, next === "delete" ? { method: "DELETE" } : {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      if (!res.ok) throw new Error("failed");
      if (next === "delete") router.push(`/workspaces/${workspaceId}/campaigns`);
      else await fetchCampaign();
    } catch {
      setError(tx(next === "delete" ? "Xoá thất bại." : "Cập nhật trạng thái thất bại. Vui lòng thử lại."));
    } finally {
      setChanging(false);
      dialog.current?.close();
    }
  }

  function confirmAction(next: "end" | "delete") {
    setAction(next);
    dialog.current?.showModal();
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

  async function updateQr(qrId: string, operation: "attach" | "detach") {
    setAttaching(true);
    setError(null);
    try {
      const res = await fetch(`${base}/attach`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ qrIds: [qrId], action: operation }),
      });
      if (!res.ok) throw new Error("attach");
      // The endpoint skips codes already assigned elsewhere, even on HTTP 200.
      const rows = await fetchQrs();
      if (rows.some(qr => qr.id === qrId) !== (operation === "attach")) throw new Error("unchanged");
      setMatches([]);
      setAttachInput("");
      setVersion(n => n + 1);
    } catch {
      setError(tx("Không thể lưu thay đổi. Vui lòng kiểm tra dữ liệu và thử lại."));
    } finally {
      setAttaching(false);
    }
  }

  async function attachQr(e: React.FormEvent) {
    e.preventDefault();
    const input = attachInput.trim();
    if (!input || attaching) return;
    if (/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(input)) {
      return updateQr(input, "attach");
    }
    await searchQrs(input, 1);
  }

  async function searchQrs(input: string, page: number) {
    setAttaching(true);
    setError(null);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/qr?search=${encodeURIComponent(input)}&page=${page}`);
      if (!res.ok) throw new Error("search");
      const { items, total, pageSize } = await res.json();
      setMatchPage(page);
      setMatchPages(Math.ceil(total / pageSize));
      setMatches(items);
      if (!items.length) setError(tx("Không tìm thấy QR"));
    } catch {
      setError(tx("Không thể kết nối. Vui lòng thử lại."));
    } finally {
      setAttaching(false);
    }
  }

  if (loading)
    return <div className="p-6 text-[13px] text-muted-foreground">{tx("Đang tải...")}</div>;
  if (!campaign)
    return <div className="p-6 text-[13px] text-destructive">{tx("Không tìm thấy chiến dịch.")}</div>;

  function selectTab(next: "report" | "qrs") {
    motion.moveTo(next === "report" ? 0 : 1);
    setTab(next);
  }

  const statusInfo = { ...STATUS_MAP[campaign.status], label: tx(STATUS_MAP[campaign.status].label) };

  return (
    <div className={styles.detail}>
      {/* Breadcrumb */}
      <div className="flex items-center gap-1 text-[12.5px] text-muted-foreground">
        <Link href={`/workspaces/${workspaceId}/campaigns`} className="hover:underline">
          {tx("Chiến dịch")}
        </Link>
        <span>/</span>
        <span className="font-medium text-[13px]">{campaign.name}</span>
      </div>

      {error && (
        <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-[13px] text-destructive">
          {error}
          <button className="ml-3 underline text-[12px]" onClick={() => setError(null)}>{tx("Đóng")}</button>
        </div>
      )}

      {/* Main layout */}
      <div
        className="grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]"
      >
        {/* Left panel */}
        <div className="flex min-w-0 flex-col gap-4 max-lg:contents">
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
                  <Button variant="outline" size="sm" className="w-full" onClick={() => {
                    setEditName(campaign.name);
                    setEditDesc(campaign.description ?? "");
                    setEditStart(campaign.startDate?.slice(0, 10) ?? "");
                    setEditEnd(campaign.endDate?.slice(0, 10) ?? "");
                    setEditing(true);
                  }}>
                    {tx("Chỉnh sửa")}
                  </Button>
                )}
              </>
            ) : (
              <form onSubmit={saveEdit} className="flex flex-col gap-2">
                <Input
                  autoFocus
                  aria-label={tx("Tên chiến dịch")}
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder={`${tx("Tên chiến dịch")} *`}
                  required
                />
                <Input
                  aria-label={tx("Mô tả")}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  placeholder={`${tx("Mô tả")} ${tx("(tuỳ chọn)")}`}
                />
                <label className="text-[11.5px] text-muted-foreground">{tx("Bắt đầu")}</label>
                <Input type="date" aria-label={tx("Bắt đầu")} value={editStart} onChange={(e) => setEditStart(e.target.value)} />
                <label className="text-[11.5px] text-muted-foreground">{tx("Kết thúc")}</label>
                <Input type="date" min={editStart || undefined} aria-label={tx("Kết thúc")} value={editEnd} onChange={(e) => setEditEnd(e.target.value)} />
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
            <Button variant="outline" size="sm" disabled={changing} onClick={() => changeStatus("active")}>
              {tx("Kích hoạt")}
            </Button>
          )}
          {canWrite && campaign.status === "active" && (
            <Button variant="outline" size="sm" onClick={() => confirmAction("end")}>
              {tx("Kết thúc")}
            </Button>
          )}
          {canWrite && campaign.status === "ended" && (
            <Button variant="outline" size="sm" disabled={changing} onClick={() => changeStatus("active")}>
              {tx("Chạy lại")}
            </Button>
          )}

          {/* Danger zone */}
          {canWrite && (
            <div className="rounded-[var(--radius)] border border-destructive/30 p-4 max-lg:order-last">
              <div className="text-[12px] font-medium text-destructive mb-2">{tx("Vùng nguy hiểm")}</div>
              <Button
                variant="destructive"
                size="sm"
                className="w-full"
                onClick={() => confirmAction("delete")}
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
        <div {...motion.root} className="flex min-w-0 flex-col gap-4">
          {/* Stat cards */}
          <div className="grid grid-cols-2 gap-4">
            <StatCard label={tx("Tổng lượt quét")} value={reportLoading ? "…" : report?.totalScans ?? "—"} />
            <StatCard label={tx("Lượt quét duy nhất")} value={reportLoading ? "…" : report?.uniqueScans ?? "—"} />
          </div>

          <div role="tablist" aria-label={tx("Chiến dịch")} className="flex border-b">
            {(["report", "qrs"] as const).map(t => (
              <button key={t} role="tab" id={`tab-${t}`} aria-controls={`panel-${t}`}
                aria-selected={tab === t} tabIndex={tab === t ? 0 : -1}
                onClick={() => selectTab(t)}
                onKeyDown={event => {
                  if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
                  event.preventDefault();
                  const next = event.key === "Home" ? "report" : event.key === "End" ? "qrs" : t === "report" ? "qrs" : "report";
                  selectTab(next);
                  document.getElementById(`tab-${next}`)?.focus();
                }}
                className="relative px-4 py-2 text-sm font-medium text-muted-foreground aria-selected:text-primary-contrast">
                {tx(t === "report" ? "Báo cáo" : "Mã QR")}
                {tab === t && <span {...motion.indicator} />}
              </button>
            ))}
          </div>

          {tab === "report" && (
            <div id="panel-report" role="tabpanel" aria-labelledby="tab-report" className="flex min-w-0 flex-col gap-4">
              {/* Period selector */}
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[12.5px] text-muted-foreground">{tx("Khoảng thời gian:")}</span>
                  {(["7", "30", "all", "custom"] as const).map((p) => (
                    <button
                      key={p}
                      disabled={shortHistory && (p === "30" || p === "all")}
                      title={shortHistory && (p === "30" || p === "all") ? tx("Nâng gói để mở khoảng thời gian này") : undefined}
                      aria-pressed={period === p}
                      onClick={() => {
                        setInvalid(false);
                        setPeriod(p);
                        if (p !== "custom" && (p !== range.period || reportFailed)) setRange({ period: p, from: "", to: "" });
                      }}
                      className={[
                        "px-3 py-1 rounded-md text-[12.5px] border transition-colors disabled:opacity-50",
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
                  <form className={styles.datesForm} onChange={() => setInvalid(false)}
                    onSubmit={event => {
                      event.preventDefault();
                      if (!customFrom || !customTo || customFrom > customTo) return setInvalid(true);
                      setRange({ period: "custom", from: customFrom, to: customTo });
                    }}>
                    <label>{tx("Từ ngày")}<Input required type="date" min={shortHistory ? new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10) : undefined} value={customFrom} onChange={e => setCustomFrom(e.target.value)} /></label>
                    <label>{tx("Đến ngày")}<Input required type="date" value={customTo} onChange={e => setCustomTo(e.target.value)} /></label>
                    <Button type="submit">{tx("Áp dụng")}</Button>
                    {invalid && <span role="alert" className="text-destructive">{tx("Khoảng ngày không hợp lệ")}</span>}
                  </form>
                )}
              </div>

              <div className="rounded-[var(--radius)] border p-4" aria-busy={reportLoading}>
                <div className="mb-3 flex flex-wrap items-center gap-2 text-[12.5px] font-medium">
                  {tx("Lượt quét theo ngày")}
                  <span className="font-normal text-muted-foreground" role="status">
                    {reportLoading ? tx("Đang tải...") : range.period === "all" ? tx("30 ngày qua")
                      : range.period === "custom"
                        ? `${fmtDate(range.from, locale)} – ${fmtDate(range.to, locale)}`
                        : `${range.period} ${tx("Ngày").toLowerCase()}`}
                  </span>
                </div>
                {reportFailed ? (
                  <div role="alert">{tx("Không tải được dữ liệu chiến dịch.")}
                    <Button variant="outline" onClick={() => setVersion(n => n+1)}>{tx("Thử lại")}</Button>
                  </div>
                ) : <div className={styles.chart} key={reportLoading ? "pending" : "settled"}><MiniChart data={report?.dailyTrend ?? []} /></div>}
              </div>

              {/* Top QRs */}
              {report && report.topQrs.length > 0 && (
                <div aria-busy={reportLoading} className="rounded-[var(--radius)] border aria-busy:opacity-40">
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
            <div id="panel-qrs" role="tabpanel" aria-labelledby="tab-qrs" className="flex min-w-0 flex-col gap-4">
              {canWrite && (
                <form onSubmit={attachQr} className="flex gap-2">
                  <Input
                    aria-label={tx("Nhập ID hoặc tên QR để thêm vào chiến dịch")}
                    value={attachInput}
                    disabled={attaching}
                    onChange={e => { setAttachInput(e.target.value); setMatches([]); }}
                    placeholder={tx("Nhập ID hoặc tên QR để thêm vào chiến dịch")}
                    className="flex-1"
                  />
                  <Button type="submit" disabled={attaching || !attachInput.trim()} size="sm">
                    {attaching ? tx("Đang thêm...") : tx("Thêm")}
                  </Button>
                </form>
              )}

              {canWrite && matches.length > 0 && (
                <div key={matchPage} className="max-h-64 divide-y overflow-auto rounded-lg border">
                  {matches.map(qr => (
                    <button key={qr.id} disabled={attaching || !!qr.campaignId || qrs.some(item => item.id === qr.id)}
                      className="flex min-h-11 w-full items-center justify-between gap-2 px-3 text-left text-sm hover:bg-accent disabled:opacity-50"
                      onClick={() => updateQr(qr.id, "attach")}>
                      <span className="truncate">{qr.name}</span>
                      <span className="truncate text-xs text-muted-foreground">{qr.slug ?? qr.id.slice(0, 8)}</span>
                    </button>
                  ))}
                </div>
              )}
              {canWrite && matches.length > 0 && matchPages > 1 && (
                <div className="flex flex-wrap items-center justify-end gap-2 text-xs">
                  {matchPage} / {matchPages}
                  <Button variant="outline" disabled={attaching || matchPage === 1}
                    onClick={() => searchQrs(attachInput.trim(), matchPage - 1)}>{tx("Trang trước")}</Button>
                  <Button variant="outline" disabled={attaching || matchPage === matchPages}
                    onClick={() => searchQrs(attachInput.trim(), matchPage + 1)}>{tx("Trang sau")}</Button>
                </div>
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
                                disabled={attaching} onClick={() => updateQr(qr.id, "detach")}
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

      <dialog ref={dialog} className={styles.dialog} aria-labelledby="campaign-confirm"
        onCancel={e => { if (changing) e.preventDefault(); }}
        onClick={e => { if (!changing && e.target === e.currentTarget) dialog.current?.close(); }}>
        <div className="p-5">
          <h2 id="campaign-confirm" className="mb-2 font-semibold">
            {tx(action === "end" ? "Kết thúc chiến dịch" : "Xoá chiến dịch")}
          </h2>
          <p className="text-sm text-muted-foreground">
            {tx(action === "end" ? "Bạn có chắc muốn kết thúc chiến dịch này không?" : "Bạn có chắc muốn xoá chiến dịch này không?")}
          </p>
          {action === "delete" && <p className="mt-2 text-xs">{tx("QR codes sẽ không bị xoá, chỉ tách khỏi chiến dịch.")}</p>}
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="outline" disabled={changing} onClick={() => dialog.current?.close()}>{tx("Huỷ")}</Button>
            <Button variant={action === "delete" ? "destructive" : "default"} disabled={changing}
              onClick={() => changeStatus(action === "delete" ? "delete" : "ended")}>
              {tx(changing ? "Đang tải..." : "Xác nhận")}
            </Button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
