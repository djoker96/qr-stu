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

const fmt = (n: number) => n.toLocaleString("vi-VN");
const fmtDate = (d: string | null | undefined) =>
  d ? new Date(d).toLocaleDateString("vi-VN") : "—";

const STATUS_MAP = {
  draft: { label: "Nháp", variant: "outline" as const },
  active: { label: "Đang chạy", variant: "default" as const },
  ended: { label: "Kết thúc", variant: "secondary" as const },
};

function MiniChart({ data }: { data: { date: string; scanCount: number; uniqueCount: number }[] }) {
  if (data.length < 2)
    return (
      <div className="text-[13px] text-muted-foreground py-4">
        Chưa đủ dữ liệu để hiển thị biểu đồ.
      </div>
    );
  const W = 560;
  const H = 100;
  const max = Math.max(...data.map((d) => Math.max(d.scanCount, d.uniqueCount)), 1);

  function buildPath(fn: (d: (typeof data)[number]) => number): string {
    const pts: [number, number][] = data.map((d, i) => [
      (i / (data.length - 1)) * W,
      H - (fn(d) / max) * (H - 12) - 6,
    ]);
    const line = pts
      .map((p, i) => `${i === 0 ? "M" : "L"}${p[0].toFixed(1)},${p[1].toFixed(1)}`)
      .join(" ");
    return line + ` L${W},${H} L0,${H}Z`;
  }

  const totalArea = buildPath((d) => d.scanCount);
  const uniqueLine = buildPath((d) => d.uniqueCount)
    .replace(` L${W},${H} L0,${H}Z`, "");

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ height: 100 }}>
      <defs>
        <linearGradient id="cg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--color-primary)" stopOpacity={0.25} />
          <stop offset="100%" stopColor="var(--color-primary)" stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={totalArea} fill="url(#cg)" />
      <path d={totalArea.replace(` L${W},${H} L0,${H}Z`, "")} fill="none" stroke="var(--color-primary)" strokeWidth={1.5} strokeLinejoin="round" />
      <path d={uniqueLine} fill="none" stroke="var(--color-chart-2)" strokeWidth={1.5} strokeDasharray="4 3" strokeLinejoin="round" />
    </svg>
  );
}

function StatCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-[var(--radius)] border p-4">
      <div className="text-[11.5px] text-muted-foreground mb-1">{label}</div>
      <div className="text-2xl font-semibold">{typeof value === "number" ? fmt(value) : value}</div>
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
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [report, setReport] = useState<CampaignReport | null>(null);
  const [qrs, setQrs] = useState<QrItem[]>([]);
  const [tab, setTab] = useState<"report" | "qrs">("report");
  const [period, setPeriod] = useState<7 | 30 | 90>(30);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Edit state
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editStart, setEditStart] = useState("");
  const [editEnd, setEditEnd] = useState("");
  const [saving, setSaving] = useState(false);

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

  const fetchReport = useCallback(async (p: number) => {
    const to = new Date();
    const from = new Date();
    from.setDate(from.getDate() - p);
    const q = new URLSearchParams({
      from: from.toISOString(),
      to: to.toISOString(),
    });
    const res = await fetch(`${base}/report?${q}`);
    if (!res.ok) return;
    const data = await res.json();
    setReport(data as CampaignReport);
  }, [base]);

  const fetchQrs = useCallback(async () => {
    const res = await fetch(`${base}/qrs`);
    if (!res.ok) return;
    const data = await res.json();
    setQrs(data.qrs ?? []);
  }, [base]);

  useEffect(() => {
    setLoading(true);
    Promise.all([fetchCampaign(), fetchReport(period), fetchQrs()])
      .catch(() => setError("Không tải được dữ liệu chiến dịch."))
      .finally(() => setLoading(false));
  }, [fetchCampaign, fetchReport, fetchQrs, period]);

  useEffect(() => {
    if (!loading) fetchReport(period);
  }, [period]); // eslint-disable-line react-hooks/exhaustive-deps

  async function changeStatus(newStatus: Campaign["status"]) {
    if (!campaign) return;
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
      setError(err instanceof Error ? err.message : "Lưu thất bại.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteCampaign() {
    if (!confirm("Xóa chiến dịch? QR codes sẽ không bị xóa.")) return;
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
        setError(`Không tìm thấy QR: ${input}`);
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
    return <div className="p-6 text-[13px] text-muted-foreground">Đang tải...</div>;
  if (!campaign)
    return <div className="p-6 text-[13px] text-destructive">Không tìm thấy chiến dịch.</div>;

  const statusInfo = STATUS_MAP[campaign.status];
  const nextStatus: Record<Campaign["status"], Campaign["status"] | null> = {
    draft: "active",
    active: "ended",
    ended: null,
  };
  const nextStatusLabel: Record<Campaign["status"], string | null> = {
    draft: "Kích hoạt",
    active: "Kết thúc",
    ended: null,
  };

  return (
    <div className="flex flex-col gap-5 p-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-1 text-[12.5px] text-muted-foreground">
        <Link href={`/workspaces/${workspaceId}/campaigns`} className="hover:underline">
          Chiến dịch
        </Link>
        <span>/</span>
        <span className="font-mono text-[11px]">#{campaign.id.slice(0, 8).toUpperCase()}</span>
      </div>

      {error && (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-[13px] text-destructive">
          {error}
          <button className="ml-3 underline text-[12px]" onClick={() => setError(null)}>Đóng</button>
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
                  <span className="text-muted-foreground">Bắt đầu</span>
                  <span>{fmtDate(campaign.startDate)}</span>
                  <span className="text-muted-foreground">Kết thúc</span>
                  <span>{fmtDate(campaign.endDate)}</span>
                  <span className="text-muted-foreground">Tạo lúc</span>
                  <span>{fmtDate(campaign.createdAt)}</span>
                </div>
                {canWrite && (
                  <Button variant="outline" size="sm" className="w-full" onClick={() => setEditing(true)}>
                    Chỉnh sửa
                  </Button>
                )}
              </>
            ) : (
              <form onSubmit={saveEdit} className="flex flex-col gap-2">
                <Input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="Tên chiến dịch *"
                  required
                />
                <Input
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  placeholder="Mô tả (tuỳ chọn)"
                />
                <label className="text-[11.5px] text-muted-foreground">Bắt đầu</label>
                <Input type="date" value={editStart} onChange={(e) => setEditStart(e.target.value)} />
                <label className="text-[11.5px] text-muted-foreground">Kết thúc</label>
                <Input type="date" value={editEnd} onChange={(e) => setEditEnd(e.target.value)} />
                <div className="flex gap-2">
                  <Button type="submit" size="sm" disabled={saving} className="flex-1">
                    {saving ? "Đang lưu..." : "Lưu"}
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => setEditing(false)}>
                    Huỷ
                  </Button>
                </div>
              </form>
            )}
          </div>

          {/* Status change */}
          {canWrite && nextStatus[campaign.status] && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => changeStatus(nextStatus[campaign.status]!)}
            >
              {nextStatusLabel[campaign.status]}
            </Button>
          )}

          {/* Danger zone */}
          {canWrite && (
            <div className="rounded-[var(--radius)] border border-destructive/30 p-4">
              <div className="text-[12px] font-medium text-destructive mb-2">Vùng nguy hiểm</div>
              <Button
                variant="destructive"
                size="sm"
                className="w-full"
                onClick={deleteCampaign}
              >
                Xóa chiến dịch
              </Button>
              <p className="text-[11px] text-muted-foreground mt-2">
                QR codes không bị xóa, chỉ tách khỏi chiến dịch.
              </p>
            </div>
          )}
        </div>

        {/* Right panel */}
        <div className="flex flex-col gap-4">
          {/* Stat cards */}
          <div className="grid grid-cols-2 gap-4">
            <StatCard label="Tổng lượt quét" value={report?.totalScans ?? 0} />
            <StatCard label="Lượt quét duy nhất" value={report?.uniqueScans ?? 0} />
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
                {t === "report" ? "Báo cáo" : "QR Codes"}
              </button>
            ))}
          </div>

          {/* Tab: Báo cáo */}
          {tab === "report" && (
            <div className="flex flex-col gap-4">
              {/* Period selector */}
              <div className="flex items-center gap-2">
                <span className="text-[12.5px] text-muted-foreground">Khoảng thời gian:</span>
                {([7, 30, 90] as const).map((p) => (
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
                    {p}N
                  </button>
                ))}
              </div>

              {/* Daily trend chart */}
              <div className="rounded-[var(--radius)] border p-4">
                <div className="text-[12.5px] font-medium mb-3">
                  Lượt quét theo ngày ({period} ngày qua)
                </div>
                <MiniChart data={report?.dailyTrend ?? []} />
              </div>

              {/* Top QRs */}
              {report && report.topQrs.length > 0 && (
                <div className="rounded-[var(--radius)] border">
                  <div className="px-4 pt-3 pb-2 text-[12.5px] font-medium">Top QR Codes</div>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Tên QR</TableHead>
                        <TableHead className="text-right">Lượt quét</TableHead>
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
                  Chưa có dữ liệu quét trong khoảng thời gian này.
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
                    placeholder="Nhập ID hoặc tên QR để thêm vào chiến dịch"
                    className="flex-1"
                  />
                  <Button type="submit" disabled={attaching || !attachInput.trim()} size="sm">
                    {attaching ? "Đang thêm..." : "Thêm"}
                  </Button>
                </form>
              )}

              {qrs.length === 0 ? (
                <div className="text-center text-[13px] text-muted-foreground py-8">
                  Chưa có QR code nào trong chiến dịch.
                </div>
              ) : (
                <div className="rounded-[var(--radius)] border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Tên</TableHead>
                        <TableHead>Loại</TableHead>
                        <TableHead>Slug</TableHead>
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
                                Tách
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
    </div>
  );
}
