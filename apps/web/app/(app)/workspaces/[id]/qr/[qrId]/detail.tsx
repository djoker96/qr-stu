"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  ArrowDownRight,
  Copy,
  Download,
  ExternalLink,
  Info,
  Link2,
  Lock,
  Navigation,
  Pencil,
  ScanLine,
  Trash2,
  Archive,
  Clock,
  Repeat2,
  Fingerprint,
  Check,
  X,
  Pause,
  Play,
  Smartphone,
  MapPin,
  Tablet,
  Plus,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { QrDetailData } from "@/lib/qr-detail";
import { QrCodeRenderer } from "@/components/qr-code-renderer";
import {
  defaultDownloadSize,
  downloadFormatOptions,
  downloadSizeOptions,
  downloadStyledQr,
  type QrDownloadFormat,
} from "@/lib/qr-renderer";
import { PLANS, type Tier } from "@/lib/plan-copy";

/* ─── helpers ─── */
function fmt(n: number) {
  return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n);
}
function fmtDate(d: Date | string | null | undefined) {
  if (!d) return "—";
  const dt = typeof d === "string" ? new Date(d) : d;
  return dt.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
}
function fmtDatetime(d: Date | string | null | undefined) {
  if (!d) return "—";
  const dt = typeof d === "string" ? new Date(d) : d;
  return dt.toLocaleString("vi-VN", {
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

const STATUS_CLS: Record<string, string> = {
  active: "border-success/40 bg-success/10 text-success",
  paused: "border-destructive/40 bg-destructive/8 text-destructive",
  expired: "border-destructive/40 bg-destructive/8 text-destructive",
  draft: "border-border bg-secondary text-secondary-foreground",
  archived: "border-border bg-secondary text-muted-foreground",
};
const STATUS_LABEL: Record<string, string> = {
  active: "Đang chạy", paused: "Tạm dừng", expired: "Hết hạn",
  draft: "Nháp", archived: "Lưu trữ",
};

/* ─── mini SVG area chart (same approach as AreaChart.tsx) ─── */
function MiniChart({ data }: { data: { label: string; value: number }[] }) {
  const W = 600, H = 140, PAD = { t: 12, b: 28, l: 8, r: 8 };
  const maxV = Math.max(...data.map((d) => d.value), 1);
  const xs = data.map((_, i) => PAD.l + (i / (data.length - 1)) * (W - PAD.l - PAD.r));
  const ys = data.map((d) => PAD.t + (1 - d.value / maxV) * (H - PAD.t - PAD.b));
  const pts = xs.map((x, i) => `${x},${ys[i]}`).join(" ");
  const area = `M${xs[0]},${H - PAD.b} L${xs.map((x, i) => `${x},${ys[i]}`).join(" L")} L${xs[xs.length - 1]},${H - PAD.b} Z`;
  const id = "qrd-grad";

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ height: H }}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--color-primary)" stopOpacity="0.28" />
          <stop offset="100%" stopColor="var(--color-primary)" stopOpacity="0.03" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${id})`} />
      <polyline points={pts} fill="none" stroke="var(--color-primary)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      {data.map((d, i) => (
        <text key={i} x={xs[i]} y={H - 6} textAnchor="middle" fontSize="9" fill="var(--color-muted-foreground)">
          {i % 2 === 0 ? d.label : ""}
        </text>
      ))}
    </svg>
  );
}

/* ─── Download buttons ─── */
/** Nhãn gắn lên option ngoài gói — khớp wizard tạo QR. */
const LOCKED_CLASS =
  "cursor-not-allowed border-dashed opacity-60 hover:border-primary/40";

function ProTag() {
  return (
    <Badge variant="outline" className="h-4 shrink-0 px-1 text-[8px] leading-none">
      PRO
    </Badge>
  );
}

export function DownloadRow({
  data,
  design,
  logoUrl,
  name,
  tier,
  workspaceId,
}: {
  data: string;
  design: Record<string, unknown>;
  logoUrl?: string;
  name: string;
  tier: Tier;
  workspaceId?: string;
}) {
  // Hiện đủ mọi option; cái ngoài gói khoá lại kèm nhãn PRO thay vì ẩn đi.
  const formats = downloadFormatOptions(tier);
  const sizes = downloadSizeOptions(tier);
  const [loading, setLoading] = useState<QrDownloadFormat | null>(null);
  const [size, setSize] = useState<number>(() => defaultDownloadSize(tier));
  const hasLocked = sizes.some((s) => s.locked) || formats.some((f) => f.locked);

  async function download(format: QrDownloadFormat) {
    setLoading(format);
    try {
      await downloadStyledQr({ data, design, logoUrl, name, format, size, tier });
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="w-full">
      <p className="mb-2 text-[13px] font-semibold">Tải QR xuống</p>
      <p className="mb-2 text-[12px] font-medium text-muted-foreground">
        Kích thước
      </p>
      <div className="grid grid-cols-2 gap-2">
        {sizes.map((option) => {
          const selected = !option.locked && size === option.value;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => !option.locked && setSize(option.value)}
              aria-disabled={option.locked}
              title={option.locked ? "Cần gói Pro trở lên" : undefined}
              className={cn(
                "flex h-8 items-center justify-center gap-1 rounded-[var(--radius)] border text-[11px] font-medium transition-colors",
                option.locked && LOCKED_CLASS,
                selected
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-card text-muted-foreground hover:border-ring hover:text-foreground",
              )}
              aria-pressed={selected}
            >
              {option.locked && <Lock className="h-2.5 w-2.5" />}
              {option.label}
              {option.locked && <ProTag />}
            </button>
          );
        })}
      </div>
      <p className="mb-2 mt-3 text-[12px] font-medium text-muted-foreground">
        Định dạng
      </p>
      <div className="grid grid-cols-3 gap-2">
        {formats.map((format) => (
          <button
            key={format.value}
            type="button"
            onClick={() => !format.locked && void download(format.value)}
            aria-disabled={format.locked}
            title={format.locked ? "Cần gói Pro trở lên" : undefined}
            disabled={!format.locked && loading !== null}
            className={cn(
              "flex h-8 items-center justify-center gap-1 rounded-[var(--radius)] border border-border bg-card text-[12px] font-medium text-muted-foreground transition-colors hover:border-ring hover:text-foreground disabled:cursor-wait disabled:opacity-50",
              format.locked && LOCKED_CLASS,
            )}
          >
            {format.locked ? (
              <Lock className="h-2.5 w-2.5" />
            ) : (
              <Download className="h-3 w-3" />
            )}
            {format.label}
            {format.locked && <ProTag />}
          </button>
        ))}
      </div>
      {hasLocked && workspaceId && (
        <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
          Gói hiện tại xuất tối đa {PLANS[tier].exportMaxSize}px.{" "}
          <Link
            href={`/workspaces/${workspaceId}/billing`}
            className="font-medium text-primary underline"
          >
            Nâng cấp gói
          </Link>
        </p>
      )}
    </div>
  );
}

/* ─── Short link copy ─── */
function ShortLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  if (!url) return null;
  const displayUrl = url.replace(/^https?:\/\//, "");
  function copy() {
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }
  return (
    <button
      type="button"
      onClick={copy}
      className="mt-2.5 flex h-9 w-full cursor-pointer items-center gap-2 rounded-[var(--radius)] border border-border bg-secondary px-3 font-mono text-[12.5px] text-muted-foreground transition-colors hover:border-ring"
    >
      <Link2 className="h-3.5 w-3.5 shrink-0" />
      <span className="flex-1 truncate text-left font-medium text-foreground">{displayUrl}</span>
      {copied
        ? <Check className="h-3.5 w-3.5 shrink-0 text-success" />
        : <Copy className="h-3.5 w-3.5 shrink-0" />}
    </button>
  );
}

/* ─── Danger zone ─── */
function DangerZone({
  qrId, workspaceId, isDynamic, canWrite,
}: { qrId: string; workspaceId: string; isDynamic: boolean; canWrite: boolean }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function doArchive() {
    if (!confirm("Bạn có chắc muốn lưu trữ mã QR này?")) return;
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/workspaces/${workspaceId}/qr/${qrId}/status`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: "archived" }),
      });
      if (!response.ok) throw new Error("archive_failed");
      router.push(`/workspaces/${workspaceId}/qr`);
      router.refresh();
    } catch {
      setError("Không thể lưu trữ mã QR. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  }
  async function doDelete() {
    if (!confirm("Bạn có chắc muốn xoá vĩnh viễn mã QR này?")) return;
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/workspaces/${workspaceId}/qr/${qrId}`, { method: "DELETE" });
      if (!response.ok) throw new Error("delete_failed");
      router.push(`/workspaces/${workspaceId}/qr`);
      router.refresh();
    } catch {
      setError("Không thể xoá mã QR. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  }

  if (!canWrite) return null;

  return (
    <div className="mt-2.5 flex flex-wrap gap-2">
      {isDynamic && (
        <Button variant="outline" size="sm" className="flex-1 justify-center text-[12px]" onClick={doArchive} disabled={loading}>
          <Archive className="h-3.5 w-3.5" />
          Lưu trữ
        </Button>
      )}
      <Button
        variant="destructive"
        size="sm"
        className="flex-1 justify-center text-[12px]"
        onClick={doDelete}
        disabled={loading}
      >
        <Trash2 className="h-3.5 w-3.5" />
        {isDynamic ? "Xoá" : "Xoá vĩnh viễn"}
      </Button>
      {error && <p className="w-full text-[11.5px] text-destructive">{error}</p>}
    </div>
  );
}

function EditQrForm({
  qr,
  workspaceId,
  onClose,
}: {
  qr: QrDetailData["qr"];
  workspaceId: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const [name, setName] = useState(qr.name);
  const [description, setDescription] = useState(qr.description ?? "");
  const [tags, setTags] = useState(qr.tags.join(", "));
  const [expiresAt, setExpiresAt] = useState(qr.expiresAt ? new Date(qr.expiresAt).toISOString().slice(0, 10) : "");
  const [scanLimit, setScanLimit] = useState(qr.scanLimit ? String(qr.scanLimit) : "");
  const [fallbackUrl, setFallbackUrl] = useState(qr.fallbackUrl ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch(`/api/workspaces/${workspaceId}/qr/${qr.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim() || null,
          tags: tags.split(",").map((tag) => tag.trim()).filter(Boolean),
          expiresAt: expiresAt || null,
          scanLimit: scanLimit ? Number(scanLimit) : null,
          fallbackUrl: fallbackUrl.trim() || null,
        }),
      });
      if (!response.ok) {
        setError("Không thể lưu thay đổi. Vui lòng kiểm tra dữ liệu và thử lại.");
        return;
      }
      onClose();
      router.refresh();
    } catch {
      setError("Không thể kết nối. Vui lòng thử lại.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/45 p-4" role="dialog" aria-modal="true" aria-labelledby="edit-qr-title">
      <form onSubmit={save} className="w-full max-w-xl rounded-xl border border-border bg-card p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 id="edit-qr-title" className="text-lg font-semibold">Chỉnh sửa mã QR</h2>
            <p className="text-[12.5px] text-muted-foreground">Cập nhật thông tin quản lý của mã QR.</p>
          </div>
          <Button type="button" variant="ghost" size="icon" onClick={onClose} aria-label="Đóng">
            <X className="h-4 w-4" />
          </Button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="sm:col-span-2 text-[12.5px] font-medium">Tên mã QR
            <Input className="mt-1.5" value={name} onChange={(event) => setName(event.target.value)} maxLength={255} autoFocus required />
          </label>
          <label className="sm:col-span-2 text-[12.5px] font-medium">Mô tả
            <textarea className="mt-1.5 min-h-20 w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring" value={description} onChange={(event) => setDescription(event.target.value)} />
          </label>
          <label className="sm:col-span-2 text-[12.5px] font-medium">Tags
            <Input className="mt-1.5" value={tags} onChange={(event) => setTags(event.target.value)} placeholder="sale, landing-page" />
          </label>
          <label className="text-[12.5px] font-medium">Ngày hết hạn
            <Input className="mt-1.5" type="date" value={expiresAt} onChange={(event) => setExpiresAt(event.target.value)} />
          </label>
          <label className="text-[12.5px] font-medium">Giới hạn lượt quét
            <Input className="mt-1.5" type="number" min="1" value={scanLimit} onChange={(event) => setScanLimit(event.target.value)} placeholder="Không giới hạn" />
          </label>
          {qr.type === "dynamic" && (
            <label className="sm:col-span-2 text-[12.5px] font-medium">Fallback URL
              <Input className="mt-1.5" type="url" value={fallbackUrl} onChange={(event) => setFallbackUrl(event.target.value)} placeholder="https://example.com" />
            </label>
          )}
        </div>
        {error && <p className="mt-3 text-[12.5px] text-destructive">{error}</p>}
        <div className="mt-5 flex justify-end gap-2 border-t pt-4">
          <Button type="button" variant="outline" onClick={onClose}>Huỷ</Button>
          <Button type="submit" disabled={saving || !name.trim()}>{saving ? "Đang lưu…" : "Lưu thay đổi"}</Button>
        </div>
      </form>
    </div>
  );
}

/* ─── Destination edit ─── */
export async function saveQrDestination(
  workspaceId: string,
  qrId: string,
  url: string,
  fetcher: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response> = fetch,
) {
  const response = await fetcher(`/api/workspaces/${workspaceId}/qr/${qrId}/destination`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ url }),
  });
  if (!response.ok) throw new Error("destination_update_failed");
}

function DestinationEdit({
  qrId, workspaceId, initial, canWrite,
}: { qrId: string; workspaceId: string; initial: string; canWrite: boolean }) {
  const [val, setVal] = useState(initial);
  const [savedVal, setSavedVal] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const dirty = val !== savedVal;

  async function save() {
    setSaving(true);
    setError("");
    try {
      await saveQrDestination(workspaceId, qrId, val);
      setSavedVal(val);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch {
      setError("Không thể cập nhật URL đích. Vui lòng thử lại.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <div
        className={cn(
          "flex h-9 items-center gap-2 rounded-[var(--radius)] border bg-card px-2.5 font-mono text-[12.5px] transition-all",
          dirty ? "border-ring shadow-[0_0_0_3px_color-mix(in_oklch,var(--color-ring)_20%,transparent)]" : "border-border",
        )}
      >
        <Link2 className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        <input
          value={val}
          onChange={(e) => setVal(e.target.value)}
          disabled={!canWrite}
          className="min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-muted-foreground"
          placeholder="https://example.com"
        />
      </div>
      {canWrite && (
        <div className="mt-2.5 flex gap-2">
          <Button size="sm" onClick={save} disabled={!dirty || saving} className="text-[12px]">
            {saved ? <Check className="h-3.5 w-3.5" /> : saving ? "Đang lưu…" : "Lưu thay đổi"}
          </Button>
          {dirty && (
            <Button variant="ghost" size="sm" onClick={() => setVal(savedVal)} className="text-[12px]">
              <X className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      )}
      {error && <p className="mt-2 text-[11.5px] text-destructive">{error}</p>}
    </div>
  );
}

/* ─── Stat card ─── */
function StatCard({
  label, value, sub, icon: Icon, trend,
}: {
  label: string;
  value: string;
  sub?: string;
  icon: React.ComponentType<{ className?: string }>;
  trend?: { dir: "up" | "dn" | "flat"; text: string };
}) {
  return (
    <Card>
      <CardContent className="flex flex-col gap-1.5 p-4">
        <div className="flex items-center justify-between">
          <span className="whitespace-nowrap text-[12.5px] font-medium text-muted-foreground">{label}</span>
          <span className="grid h-[30px] w-[30px] place-items-center rounded-[7px] bg-secondary">
            <Icon className="h-[15px] w-[15px] text-muted-foreground" />
          </span>
        </div>
        <div className="font-mono text-[26px] font-semibold leading-none tracking-tight">{value}</div>
        {(sub || trend) && (
          <div className="flex items-center gap-1.5 text-[11.5px] text-muted-foreground">
            {trend && trend.dir !== "flat" && (
              <span
                className={cn(
                  "inline-flex items-center gap-0.5 rounded-[5px] px-[5px] py-[1px] text-[11.5px] font-semibold",
                  trend.dir === "up"
                    ? "bg-success/14 text-success"
                    : "bg-destructive/12 text-destructive",
                )}
              >
                {trend.dir === "up"
                  ? <ArrowUpRight className="h-[11px] w-[11px]" />
                  : <ArrowDownRight className="h-[11px] w-[11px]" />}
                {trend.text}
              </span>
            )}
            {sub && <span>{sub}</span>}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/* ─── Scan table ─── */
function ScanTable({
  scans,
}: {
  scans: QrDetailData["recentScans"];
}) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="pl-0">Thời gian</TableHead>
          <TableHead>Vị trí</TableHead>
          <TableHead>Thiết bị</TableHead>
          <TableHead>OS</TableHead>
          <TableHead className="pr-0 text-right">Bot</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {scans.map((s) => (
          <TableRow key={s.id}>
            <TableCell className="whitespace-nowrap pl-0 font-mono text-[12px] text-muted-foreground">
              {fmtDatetime(s.scannedAt)}
            </TableCell>
            <TableCell>
              <span className="flex items-center gap-1.5">
                <MapPin className="h-[13px] w-[13px] shrink-0 text-muted-foreground" />
                {s.country ?? "—"}
              </span>
            </TableCell>
            <TableCell>{s.device ?? "—"}</TableCell>
            <TableCell>
              {s.os ? <Badge variant="secondary">{s.os}</Badge> : "—"}
            </TableCell>
            <TableCell className="pr-0 text-right">
              {s.isBot && <Badge variant="outline" className="text-[10px]">bot</Badge>}
            </TableCell>
          </TableRow>
        ))}
        {scans.length === 0 && (
          <TableRow>
            <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
              Chưa có lượt quét nào.
            </TableCell>
          </TableRow>
        )}
      </TableBody>
    </Table>
  );
}

/* ─── Rules manager ─── */
interface RuleItem {
  id: string;
  qrId: string;
  priority: number;
  conditions: {
    countries?: string[];
    devices?: ("mobile" | "desktop")[];
    os?: string[];
    browsers?: string[];
  };
  destination: string;
  isActive: boolean;
  createdAt: string;
}

function RulesManager({ workspaceId, qrId, canWrite }: { workspaceId: string; qrId: string; canWrite: boolean }) {
  const [rules, setRules] = useState<RuleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const emptyCond = { countries: [], devices: [], os: [], browsers: [] };
  const [form, setForm] = useState<{
    conditions: RuleItem["conditions"];
    destination: string;
  }>({ conditions: { ...emptyCond }, destination: "" });

  const fetchRules = useCallback(async () => {
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/qr/${qrId}/rules`);
      if (res.ok) { const d = await res.json(); setRules(d.rules ?? []); }
    } catch {} finally { setLoading(false); }
  }, [workspaceId, qrId]);
  useEffect(() => { fetchRules(); }, [fetchRules]);

  function resetForm() { setForm({ conditions: { ...emptyCond }, destination: "" }); setError(null); }

  async function handleCreate() {
    if (!form.destination) { setError("Destination URL is required"); return; }
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/qr/${qrId}/rules`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conditions: form.conditions,
          destination: form.destination,
          priority: rules.length,
        }),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error ?? "Failed"); }
      await fetchRules();
      setShowAdd(false);
      resetForm();
    } catch (e) { setError(e instanceof Error ? e.message : "Failed to create rule"); }
  }

  async function handleUpdate(ruleId: string) {
    if (!form.destination) { setError("Destination URL is required"); return; }
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/qr/${qrId}/rules/${ruleId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conditions: form.conditions,
          destination: form.destination,
        }),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error ?? "Failed"); }
      await fetchRules();
      setEditingId(null);
      resetForm();
    } catch (e) { setError(e instanceof Error ? e.message : "Failed to update rule"); }
  }

  async function handleDelete(ruleId: string) {
    if (!confirm("Xóa rule này?")) return;
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/qr/${qrId}/rules/${ruleId}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete");
      await fetchRules();
    } catch (e) { setError(e instanceof Error ? e.message : "Failed to delete rule"); }
  }

  function startEdit(rule: RuleItem) {
    setEditingId(rule.id);
    setShowAdd(false);
    setForm({
      conditions: {
        countries: rule.conditions.countries ?? [],
        devices: rule.conditions.devices ?? [],
        os: rule.conditions.os ?? [],
        browsers: rule.conditions.browsers ?? [],
      },
      destination: rule.destination,
    });
    setError(null);
  }

  function toggleCond(field: keyof RuleItem["conditions"], value: string) {
    setForm((prev) => {
      const arr = prev.conditions[field] as string[] | undefined ?? [];
      const next = arr.includes(value) ? arr.filter((v) => v !== value) : [...arr, value];
      return { ...prev, conditions: { ...prev.conditions, [field]: next } };
    });
  }

  function fmtRuleChip(rule: RuleItem): string {
    const parts: string[] = [];
    if (rule.conditions.countries?.length) parts.push(`🌍 ${rule.conditions.countries.join(", ")}`);
    if (rule.conditions.devices?.length) parts.push(`📱 ${rule.conditions.devices.join(", ")}`);
    if (rule.conditions.os?.length) parts.push(`💻 ${rule.conditions.os.join(", ")}`);
    if (rule.conditions.browsers?.length) parts.push(`🌐 ${rule.conditions.browsers.join(", ")}`);
    return parts.length ? parts.join(" | ") : "🔀 All traffic";
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <span className="text-[13px] text-muted-foreground">
          {rules.length} rule{rules.length !== 1 ? "s" : ""}
        </span>
        {canWrite && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => { setShowAdd(true); setEditingId(null); resetForm(); }}
          >
            <Plus className="h-4 w-4" />
            Thêm rule
          </Button>
        )}
      </div>

      {/* Add / Edit form */}
      {(showAdd || editingId) && (
        <div className="rounded-lg border bg-muted/20 p-4 space-y-3">
          <div className="flex flex-wrap gap-2">
            {(["countries", "devices", "os", "browsers"] as const).map((field) => {
              const options = field === "countries"
                ? ["VN", "US", "JP", "KR", "SG", "TH", "ID", "MY", "PH", "CN", "GB", "DE", "FR", "AU", "CA"]
                : field === "devices"
                  ? ["mobile", "desktop"]
                  : field === "os"
                    ? ["Android", "iOS", "Windows", "macOS", "Linux"]
                    : ["Chrome", "Firefox", "Safari", "Edge"];
              const selected = form.conditions[field] as string[] ?? [];
              return (
                <div key={field} className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-medium text-muted-foreground uppercase mr-1">
                    {field === "countries" ? "Quốc gia" : field === "devices" ? "T.bị" : field === "os" ? "OS" : "Tr.dụy"}:
                  </span>
                  {options.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => toggleCond(field, opt)}
                      className={cn(
                        "px-2 py-0.5 rounded text-[11px] border transition-colors",
                        selected.includes(opt)
                          ? "bg-primary/10 border-primary/30 text-primary font-medium"
                          : "bg-card border-border text-muted-foreground hover:border-ring",
                      )}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              );
            })}
          </div>
          <Input
            placeholder="Destination URL (https://...)"
            value={form.destination}
            onChange={(e) => setForm((p) => ({ ...p, destination: e.target.value }))}
            className="text-[13px]"
          />
          {error && <p className="text-[12px] text-destructive">{error}</p>}
          <div className="flex gap-2">
            <Button size="sm" onClick={editingId ? () => handleUpdate(editingId) : handleCreate}>
              {editingId ? "Cập nhật" : "Tạo rule"}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => { setShowAdd(false); setEditingId(null); resetForm(); }}>
              Hủy
            </Button>
          </div>
        </div>
      )}

      {/* Rules list */}
      {loading ? (
        <p className="text-[13px] text-muted-foreground py-4 text-center">Đang tải...</p>
      ) : rules.length === 0 && !showAdd ? (
        <div className="flex flex-col items-center gap-3 py-8 text-center">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-secondary">
            <MapPin className="h-5 w-5 text-muted-foreground" />
          </span>
          <div className="text-[14px] font-semibold">Chưa có redirect rules</div>
          <p className="max-w-sm text-[12.5px] text-muted-foreground">
            Tạo rule để chuyển hướng theo quốc gia, thiết bị, OS hoặc trình duyệt.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {rules.map((rule) => (
            <div
              key={rule.id}
              className={cn(
                "rounded-lg border p-3 transition-colors",
                rule.isActive ? "bg-card" : "bg-muted/30 opacity-60",
              )}
            >
              {editingId === rule.id ? null : (
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono text-muted-foreground">
                        #{rule.priority}
                      </span>
                      {!rule.isActive && (
                        <Badge variant="outline" className="text-[10px]">Tắt</Badge>
                      )}
                    </div>
                    <p className="text-[12.5px] font-medium truncate">{fmtRuleChip(rule)}</p>
                    <p className="text-[12px] text-muted-foreground truncate font-mono">
                      → {rule.destination}
                    </p>
                  </div>
                  {canWrite && (
                    <div className="flex gap-1 shrink-0">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7"
                        onClick={() => startEdit(rule)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7 text-destructive"
                        onClick={() => handleDelete(rule.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ─── Main component ─── */
export default function QrDetailView({
  data,
  workspaceId,
  canWrite,
  tier,
}: {
  data: QrDetailData;
  workspaceId: string;
  canWrite: boolean;
  tier: Tier;
}) {
  const { qr, qrData, currentDestination, stats, daily30, breakdown, recentScans } = data;
  const [tab, setTab] = useState<"ana" | "detail" | "rules" | "log">("ana");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [showEdit, setShowEdit] = useState(false);

  async function duplicate() {
    setActionError(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/qr/${qr.id}/duplicate`, { method: "POST" });
      if (!res.ok) { setActionError("Nhân bản thất bại. Vui lòng thử lại."); return; }
      const d = await res.json().catch(() => ({}));
      if (d?.id) router.push(`/workspaces/${workspaceId}/qr/${d.id}`);
      else router.refresh();
    } catch {
      setActionError("Không thể kết nối. Vui lòng thử lại.");
    } finally {
      setBusy(false);
    }
  }
  async function setStatus(status: string) {
    setActionError(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/qr/${qr.id}/status`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) { setActionError("Cập nhật trạng thái thất bại. Vui lòng thử lại."); return; }
      router.refresh();
    } catch {
      setActionError("Không thể kết nối. Vui lòng thử lại.");
    } finally {
      setBusy(false);
    }
  }

  const isDynamic = qr.type === "dynamic";
  const isIntegratedHosted = Boolean(
    isDynamic
    && currentDestination
    && ["pdf", "gallery", "links", "vcard", "menu", "app", "coupon", "social"].includes(qr.contentType ?? "")
    && (() => {
      try { return new URL(currentDestination).pathname === `/p/${qr.id}`; } catch { return false; }
    })(),
  );
  const repeat = Math.max(0, stats.totalScans - stats.uniqueScans);
  const logoFileId = typeof qr.design?.logoFileId === "string" ? qr.design.logoFileId : undefined;
  const logoUrl = logoFileId ? `/api/files/${logoFileId}` : undefined;

  // trend: compare last7 vs prev7
  const trend7 =
    stats.prev7 === 0
      ? { dir: "flat" as const, text: "—" }
      : stats.last7 >= stats.prev7
      ? { dir: "up" as const, text: `+${Math.round(((stats.last7 - stats.prev7) / stats.prev7) * 100)}%` }
      : { dir: "dn" as const, text: `-${Math.round(((stats.prev7 - stats.last7) / stats.prev7) * 100)}%` };

  const TABS: { key: "ana" | "detail" | "rules" | "log"; label: string }[] = [
    { key: "ana", label: "Phân tích" },
    { key: "detail", label: "Chi tiết" },
    ...(isDynamic ? [{ key: "rules" as const, label: "Redirect rules" }] : []),
    { key: "log", label: "Scan log" },
  ];

  return (
    <div className="flex w-full max-w-[1100px] flex-col gap-5 p-6">
      {/* page header */}
      <div className="flex items-start justify-between">
        <div>
          <div className="mb-1 text-[12px] text-muted-foreground">
            <Link href={`/workspaces/${workspaceId}/qr`} className="hover:underline">
              Mã QR
            </Link>
            {" / "}
            <span className="font-mono text-[11px]">#{qr.id.slice(0, 8).toUpperCase()}</span>
          </div>
          <h1 className="text-[23px] font-semibold tracking-tight">{qr.name}</h1>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className={cn("font-medium", STATUS_CLS[qr.status])}>
            {STATUS_LABEL[qr.status] ?? qr.status}
          </Badge>
          {canWrite && (
            <>
              <Button variant="outline" size="sm" onClick={duplicate} disabled={busy}>
                <Copy className="h-4 w-4" />
                Nhân bản
              </Button>
              {isDynamic && qr.status === "active" && (
                <Button variant="outline" size="sm" onClick={() => setStatus("paused")} disabled={busy}>
                  <Pause className="h-4 w-4" />
                  Tạm dừng
                </Button>
              )}
              {isDynamic && qr.status === "paused" && (
                <Button variant="outline" size="sm" onClick={() => setStatus("active")} disabled={busy}>
                  <Play className="h-4 w-4" />
                  Tiếp tục
                </Button>
              )}
              <Button size="sm" onClick={() => setShowEdit(true)}>
                <Pencil className="h-4 w-4" />
                Chỉnh sửa
              </Button>
            </>
          )}
        </div>
      </div>

      {actionError && (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-[13px] text-destructive">
          {actionError}
        </div>
      )}

      {showEdit && <EditQrForm qr={qr} workspaceId={workspaceId} onClose={() => setShowEdit(false)} />}

      {/* 2-col layout */}
      <div className="grid grid-cols-[300px_1fr] items-start gap-5 max-[850px]:grid-cols-1">

        {/* ─── LEFT PANEL ─── */}
        <div className="flex flex-col gap-[14px]">

          {/* QR + download + shortlink + danger */}
          <Card>
            <CardContent className="flex flex-col items-center p-[22px]">
              <QrCodeRenderer
                data={qrData}
                design={qr.design}
                logoUrl={logoUrl}
                size={300}
                className="mb-4 max-w-[220px]"
              />
              <DownloadRow data={qrData} design={qr.design} logoUrl={logoUrl} name={qr.name} tier={tier} workspaceId={workspaceId} />
              {isDynamic && <ShortLink url={qrData} />}
              <DangerZone
                qrId={qr.id}
                workspaceId={workspaceId}
                isDynamic={isDynamic}
                canWrite={canWrite}
              />
            </CardContent>
          </Card>

          {/* Metadata kv */}
          <Card>
            <CardContent className="p-[18px]">
              <div className="mb-[14px] flex items-center gap-2 text-[13px] font-semibold">
                <Info className="h-[15px] w-[15px] text-muted-foreground" />
                Thông tin
              </div>
              <div className="grid grid-cols-2 gap-x-6 gap-y-3">
                {([
                  ["Loại", isDynamic ? `Dynamic · ${qr.contentType ?? qr.type}` : `Static · ${qr.contentType ?? qr.type}`],
                  ["Trạng thái", STATUS_LABEL[qr.status] ?? qr.status],
                  ["Tạo lúc", fmtDate(qr.createdAt)],
                  ["Hết hạn", qr.expiresAt ? fmtDate(qr.expiresAt) : "Không"],
                  ["Giới hạn quét", qr.scanLimit ? String(qr.scanLimit) : "Không"],
                  ["Mật khẩu", qr.hasPassword ? "Có" : "Không"],
                ] as [string, string][]).map(([k, v]) => (
                  <div key={k} className="flex flex-col gap-[3px]">
                    <span className="text-[11.5px] font-medium text-muted-foreground">{k}</span>
                    <span className="text-[13px] font-medium">{v}</span>
                  </div>
                ))}
                {qr.tags.length > 0 && (
                  <div className="col-span-2 flex flex-col gap-[3px]">
                    <span className="text-[11.5px] font-medium text-muted-foreground">Tags</span>
                    <div className="flex flex-wrap gap-1.5">
                      {qr.tags.map((t) => (
                        <span key={t} className="inline-flex items-center rounded-[5px] bg-secondary px-2 py-[2px] text-[11.5px] font-medium text-secondary-foreground">
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {qr.slug && (
                  <div className="col-span-2 flex flex-col gap-[3px]">
                    <span className="text-[11.5px] font-medium text-muted-foreground">Short link</span>
                    <a
                      href={qrData}
                      target="_blank"
                      rel="noopener"
                      className="flex items-center gap-1 font-mono text-[12px] text-foreground hover:underline"
                    >
                      {qrData.replace(/^https?:\/\//, "")}
                      <ExternalLink className="h-3 w-3 text-muted-foreground" />
                    </a>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Destination edit (dynamic only) */}
          {isDynamic && !isIntegratedHosted && (
            <Card>
              <CardContent className="p-[18px]">
                <div className="mb-3 flex items-center gap-2 text-[13px] font-semibold">
                  <Navigation className="h-[15px] w-[15px] text-muted-foreground" />
                  Link đích (Dynamic)
                </div>
                <DestinationEdit
                  qrId={qr.id}
                  workspaceId={workspaceId}
                  initial={currentDestination ?? ""}
                  canWrite={canWrite}
                />
              </CardContent>
            </Card>
          )}
        </div>

        {/* ─── RIGHT PANEL ─── */}
        <div className="flex flex-col gap-4">

          {/* 4 stat cards */}
          <div className="grid grid-cols-4 gap-[14px] max-[1060px]:grid-cols-2">
            <StatCard label="Tổng quét" value={fmt(stats.totalScans)} icon={ScanLine} trend={trend7} sub="so kỳ trước" />
            <StatCard label="Độc nhất" value={fmt(stats.uniqueScans)} icon={Fingerprint} sub="phân biệt visitor" />
            <StatCard label="Hôm nay" value={String(stats.today)} icon={Clock} sub={`7 ngày: ${stats.last7}`} />
            <StatCard label="Quét lại" value={fmt(repeat)} icon={Repeat2} sub="tổng − độc nhất" />
          </div>

          {/* tabs + content */}
          <Card>
            <CardContent className="p-0">
              {/* tab bar */}
              <div className="flex gap-0 border-b border-border px-[18px]">
                {TABS.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setTab(t.key)}
                    className={cn(
                      "-mb-px whitespace-nowrap border-b-2 px-4 py-[9px] text-[13.5px] font-medium text-muted-foreground transition-colors hover:text-foreground",
                      tab === t.key
                        ? "border-primary font-semibold text-foreground"
                        : "border-transparent",
                    )}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="p-[18px]">
                {tab === "ana" && (
                  <div>
                    <div className="mb-2 text-[13px] font-semibold text-muted-foreground">Lượt quét 30 ngày</div>
                    <MiniChart data={daily30} />
                    <div className="mt-[18px] grid grid-cols-3 gap-3 border-t pt-4 max-[640px]:grid-cols-1">
                      {([
                        ["Di động", `${breakdown.mobilePct}%`, Smartphone],
                        [breakdown.topCountry ? `Từ ${breakdown.topCountry.name}` : "Quốc gia", breakdown.topCountry ? `${breakdown.topCountry.pct}%` : "—", MapPin],
                        ["iOS", `${breakdown.iosPct}%`, Tablet],
                      ] as [string, string, React.ComponentType<{ className?: string }>][]).map(([l, v, Ic]) => (
                        <div key={l} className="flex items-center gap-2.5">
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-secondary">
                            <Ic className="h-[15px] w-[15px] text-muted-foreground" />
                          </span>
                          <div>
                            <div className="text-[11.5px] text-muted-foreground">{l}</div>
                            <div className="font-mono text-[16px] font-semibold">{v}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {tab === "detail" && (
                  <div className="grid grid-cols-2 gap-x-7 gap-y-0 max-[640px]:grid-cols-1">
                    {([
                      ["Loại", `${isDynamic ? "Dynamic" : "Static"} · ${qr.contentType ?? qr.type}`, "badge"],
                      ["Short link", qr.slug ? qrData.replace(/^https?:\/\//, "") : "—", "mono"],
                      ["Link đích", currentDestination ?? "—", "mono"],
                      ["Trạng thái", STATUS_LABEL[qr.status] ?? qr.status, "text"],
                      ["Tags", qr.tags.length ? qr.tags.join(", ") : "—", "text"],
                      ["Chiến dịch", String((qr.content as Record<string, unknown>)?.campaign ?? "—"), "text"],
                      ["Thư mục", String((qr.content as Record<string, unknown>)?.folder ?? "—"), "text"],
                      ["Người tạo", String((qr.content as Record<string, unknown>)?.createdByName ?? "—"), "text"],
                      ["Tạo lúc", fmtDatetime(qr.createdAt), "mono"],
                      ["Cập nhật", fmtDatetime(qr.updatedAt), "mono"],
                      ["Hết hạn", qr.expiresAt ? fmtDate(qr.expiresAt) : "Không", "text"],
                      ["Giới hạn quét", qr.scanLimit ? String(qr.scanLimit) : "Không", "text"],
                      ["Mật khẩu", qr.hasPassword ? "Có" : "Không", "text"],
                      ["Fallback", qr.fallbackUrl ?? "—", "mono"],
                    ] as [string, string, string][]).map(([k, v, type]) => (
                      <div key={k} className="border-b py-3">
                        <div className="mb-1 text-[11.5px] text-muted-foreground">{k}</div>
                        <div className={cn("text-[13px] font-medium", type === "mono" && "font-mono text-[12px] break-all")}>
                          {type === "badge" ? (
                            <Badge variant="outline" className="border-primary/40 bg-primary/10 text-primary">{v}</Badge>
                          ) : v}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {tab === "rules" && (
                  <RulesManager workspaceId={workspaceId} qrId={qr.id} canWrite={canWrite} />
                )}

                {tab === "log" && (
                  <div>
                    <ScanTable scans={recentScans} />
                    <div className="flex items-center justify-between border-t pt-3 text-[12.5px] text-muted-foreground">
                      <span>Hiển thị {recentScans.length} / {fmt(stats.totalScans)} lượt</span>
                      <Button variant="outline" size="sm" disabled>
                        <Download className="h-4 w-4" />
                        Xuất CSV (sắp có)
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
