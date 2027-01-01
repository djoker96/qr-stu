"use client";

import styles from "./edit.module.css";
import { useRef, useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import { TrialBadge, useTrialFeature, useTrialDownload } from "@/components/ProTrial";
import { Dialog } from "@base-ui/react/dialog";
import { useRouter } from "next/navigation";
import {
  Copy,
  Download,
  ExternalLink,
  Info,
  Link2,
  Lock,
  Navigation,
  Pencil,
  Trash2,
  Archive,
  Check,
  X,
  Pause,
  Play,
  MapPin,
  Plus,
  UploadCloud,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { billingCountryOptions } from "@/lib/billing-country";
import { TimeWindow } from "@/components/qr-destinations";
import type { RuleCondition } from "@qr/qr-core/route-matching";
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
  EPS_TRANSPARENCY_NOTICE,
  qrExportErrorMessage,
  type QrDownloadFormat,
} from "@/lib/qr-renderer";
import { PLANS, type Tier } from "@/lib/plan-copy";
import { useOptionalLocale, useOptionalTranslations } from "@/lib/intl-client";
import { dashboardText } from "@/lib/dashboard-copy";
import type { ReportPeriod } from "@/lib/report-export";
import QrDetailAnalytics from "./qr-detail-analytics";
import { ContentForm, replaceWorkspaceAsset, UtmBuilder } from "../new/content-forms";
import { localDateTime } from "../new/link-options";
import { createPdfThumbnail } from "../new/pdf-thumbnail";
import { buildContentPayload, hydrateMenuContents, validateWizardContent, type WizardContents } from "../new/wizard-model";

/* ─── helpers ─── */
function fmt(n: number) {
  return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n);
}
function fmtDate(d: Date | string | null | undefined, locale = "vi") {
  if (!d) return "—";
  const dt = typeof d === "string" ? new Date(d) : d;
  return dt.toLocaleDateString(locale, { day: "2-digit", month: "2-digit", year: "numeric" });
}
function fmtDatetime(d: Date | string | null | undefined, locale = "vi") {
  if (!d) return "—";
  const dt = typeof d === "string" ? new Date(d) : d;
  return dt.toLocaleString(locale, {
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

const STATUS_CLS: Record<string, string> = {
  active: "border-success/40 bg-success/10 text-success-contrast",
  paused: "border-destructive/40 bg-destructive/8 text-destructive-contrast",
  expired: "border-destructive/40 bg-destructive/8 text-destructive-contrast",
  draft: "border-border bg-secondary text-secondary-foreground",
  archived: "border-border bg-secondary text-muted-foreground",
};
const STATUS_LABEL: Record<string, string> = {
  active: "Đang chạy", paused: "Tạm dừng", expired: "Hết hạn",
  draft: "Nháp", archived: "Lưu trữ",
};
const QR_TYPE_APP_KEYS: Record<string, string> = {
  url: "qrTypeUrlLabel", pdf: "qrTypePdfLabel", links: "qrTypeLinksLabel", bio: "qrTypeBioLabel",
  landing: "qrTypeLandingLabel", vcard: "qrTypeVcardLabel", gallery: "qrTypeGalleryLabel",
  menu: "qrTypeMenuLabel", app: "qrTypeAppLabel", coupon: "qrTypeCouponLabel",
  wifi: "qrTypeWifiLabel", social: "qrTypeSocialLabel",
};
const QR_TYPE_COPY: Record<string, string> = {
  url: "URL", pdf: "Thông tin PDF", links: "Danh sách liên kết", bio: "Hồ sơ BIO & VCard",
  landing: "Trang landing", vcard: "vCard", gallery: "Hình ảnh", menu: "Thực đơn",
  app: "Ứng dụng", coupon: "Ưu đãi", wifi: "Mạng Wi‑Fi", social: "Mạng xã hội",
  text: "Nội dung text", dynamic: "Dynamic", static: "Static",
};

/* ─── Download buttons ─── */
/** Nhãn gắn lên option ngoài gói — khớp wizard tạo QR. */
const LOCKED_CLASS =
  "cursor-not-allowed border-dashed opacity-60 hover:border-primary/40";

function ProTag() {
  return (
    <Badge variant="outline" className="h-5 shrink-0 px-1 text-xs leading-none">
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
  qrId,
}: {
  data: string;
  design: Record<string, unknown>;
  logoUrl?: string;
  name: string;
  tier: Tier;
  workspaceId?: string;
  qrId?: string;
}) {
  const locale = useOptionalLocale();
  const tx = (value: string, vars?: Record<string, string | number>) => dashboardText(locale, value, vars);
  const trial = useTrialFeature();
  const trialDownload = useTrialDownload(download);
  const formats = downloadFormatOptions(tier);
  const sizes = downloadSizeOptions(tier);
  const [loading, setLoading] = useState<QrDownloadFormat | null>(null);
  const [size, setSize] = useState<number>(() => defaultDownloadSize(tier));
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const hasLocked = sizes.some((s) => s.locked) || formats.some((f) => f.locked);

  async function download(format: QrDownloadFormat) {
    setLoading(format);
    setError(undefined);
    setNotice(undefined);
    try {
      const warning = await downloadStyledQr({ data, design, logoUrl, name, format, size, tier, workspaceId, qrId });
      if (warning) setNotice(tx(EPS_TRANSPARENCY_NOTICE));
    } catch (error) {
      setError(tx(qrExportErrorMessage(error)));
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="w-full">
      <p className="mb-2 text-[13px] font-semibold">{tx("Tải QR xuống")}</p>
      <p className="mb-2 text-[12px] font-medium text-muted-foreground">
        {tx("Kích thước")}
      </p>
      <div className={cn("grid grid-cols-2 gap-2", trial && "auto-rows-fr")}>
        {sizes.map((option) => {
          const selected = !option.locked && size === option.value;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => option.locked ? trial?.open(() => setSize(option.value)) : setSize(option.value)}
              aria-disabled={option.locked && !trial}
              title={option.locked ? trial?.label ?? tx("Cần gói Pro trở lên") : undefined}
              className={cn(
                "flex h-8 items-center justify-center gap-1 rounded-[var(--radius)] border text-xs font-medium transition-colors",
                trial && "h-auto min-h-10",
                option.locked && (trial ? "flex-col py-1.5" : LOCKED_CLASS),
                selected
                  ? "border-primary bg-primary/10 text-primary-contrast"
                  : "border-border bg-card text-muted-foreground hover:border-ring hover:text-foreground",
              )}
              aria-pressed={selected}
            >
              {option.locked && !trial && <Lock className="h-2.5 w-2.5" />}
              {option.label}
              {option.locked && (trial ? <TrialBadge /> : <ProTag />)}
            </button>
          );
        })}
      </div>
      <p className="mb-2 mt-3 text-[12px] font-medium text-muted-foreground">
        {tx("Định dạng")}
      </p>
      <div className={cn("grid gap-2", trial ? "grid-cols-2" : "grid-cols-3")}>
        {formats.map((format) => (
          <button
            key={format.value}
            type="button"
            onClick={() => format.locked ? trialDownload(format.value) : void download(format.value)}
            aria-disabled={format.locked && !trial}
            title={format.locked ? trial?.label ?? tx("Cần gói Pro trở lên") : undefined}
            disabled={!format.locked && loading !== null}
            className={cn(
              "flex h-8 items-center justify-center gap-1 rounded-[var(--radius)] border border-border bg-card text-[12px] font-medium text-muted-foreground transition-colors hover:border-ring hover:text-foreground disabled:cursor-wait disabled:opacity-50",
              trial && "h-auto min-h-10",
              format.locked && (trial ? "flex-col py-1.5" : LOCKED_CLASS),
            )}
          >
            {format.locked && !trial && <Lock className="size-2.5" />}
            {!format.locked && <Download className="size-3" />}
            {format.label}
            {format.locked && (trial ? <TrialBadge /> : <ProTag />)}
          </button>
        ))}
      </div>
      {error && <p role="alert" data-testid="qr-export-errors" className="mt-3 text-xs text-destructive-contrast">{error}</p>}
      {notice && <p role="status" data-testid="qr-export-notice" className="mt-3 text-xs text-muted-foreground">{notice}</p>}
      {hasLocked && workspaceId && (
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
          {tx("Gói hiện tại xuất tối đa {size}px.", { size: PLANS[tier].exportMaxSize })}{" "}
          <Link
            href={`/workspaces/${workspaceId}/billing`}
            className="font-medium text-primary underline"
          >
            {tx("Nâng cấp gói")}
          </Link>
        </p>
      )}
    </div>
  );
}

/* ─── Short link copy ─── */
function ShortLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  const locale = useOptionalLocale();
  const tx = (value: string) => dashboardText(locale, value);
  const [error, setError] = useState(false);
  if (!url) return null;
  const displayUrl = url.replace(/^https?:\/\//, "");
  async function copy() {
    setCopied(false);
    setError(false);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setError(true);
    }
  }
  return (
    <div className="w-full">
      <button
        type="button"
        onClick={copy}
        aria-label={tx("Sao chép liên kết")}
        className="mt-2.5 flex h-9 w-full cursor-pointer items-center gap-2 rounded-[var(--radius)] border border-border bg-secondary px-3 font-mono text-[12.5px] text-muted-foreground transition-colors hover:border-ring"
      >
        <Link2 className="h-3.5 w-3.5 shrink-0" />
        <span className="flex-1 truncate text-left font-medium text-foreground">{displayUrl}</span>
        {copied
          ? <Check className="h-3.5 w-3.5 shrink-0 text-success-contrast" />
          : <Copy className="h-3.5 w-3.5 shrink-0" />}
      </button>
      <span role="status" className="sr-only">{copied ? tx("Đã sao chép liên kết") : ""}</span>
      {error && <div role="alert" className="mt-2 text-xs text-destructive-contrast">
        <p>{tx("Không thể sao chép. Hãy chọn và sao chép liên kết.")}</p>
        <Input aria-label={tx("Short link")} value={url} readOnly onFocus={(event) => event.target.select()} className="mt-2 font-mono text-xs" />
      </div>}
    </div>
  );
}

/* ─── Danger zone ─── */
function DangerZone({
  qrId, workspaceId, isDynamic, canWrite,
}: { qrId: string; workspaceId: string; isDynamic: boolean; canWrite: boolean }) {
  const router = useRouter();
  const locale = useOptionalLocale();
  const tx = (value: string) => dashboardText(locale, value);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function doArchive() {
    if (!confirm(tx("Bạn có chắc muốn lưu trữ mã QR này?"))) return;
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
      setError(tx("Không thể lưu trữ mã QR. Vui lòng thử lại."));
    } finally {
      setLoading(false);
    }
  }
  async function doDelete() {
    if (!confirm(tx("Bạn có chắc muốn xoá vĩnh viễn mã QR này?"))) return;
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/workspaces/${workspaceId}/qr/${qrId}`, { method: "DELETE" });
      if (!response.ok) throw new Error("delete_failed");
      router.push(`/workspaces/${workspaceId}/qr`);
      router.refresh();
    } catch {
      setError(tx("Không thể xoá mã QR. Vui lòng thử lại."));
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
          {tx("Lưu trữ")}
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
        {isDynamic ? tx("Xoá") : tx("Xoá vĩnh viễn")}
      </Button>
      {error && <p className="w-full text-xs text-destructive-contrast">{error}</p>}
    </div>
  );
}

function EditDialog({
  menu = false, dirty, saving, error, onClose, onSave, children,
}: {
  menu?: boolean;
  dirty: boolean;
  saving: boolean;
  error: string;
  onClose: (saved?: boolean) => void;
  onSave: () => void;
  children: React.ReactNode;
}) {
  const locale = useOptionalLocale();
  const tx = (value: string) => dashboardText(locale, value);
  const [confirm, setConfirm] = useState(false);
  const body = useRef<HTMLDivElement>(null);
  const resume = useRef<HTMLButtonElement>(null);
  const lastField = useRef<HTMLElement | null>(null);
  const firstField = () => body.current?.querySelector<HTMLInputElement>("input:not([type=hidden])") ?? null;

  function dismiss() {
    if (saving) return;
    if (!dirty) onClose();
    else setConfirm(current => !current);
  }

  useEffect(() => {
    if (confirm) resume.current?.focus();
    else if (lastField.current?.isConnected) lastField.current.focus();
  }, [confirm]);

  const actions = (
    <div className={cn(styles.footer, "border-t p-4")}>
      {confirm ? (
        <div className={styles.feedback}>
          <p role="alert" className="mb-3 text-sm font-medium">{tx("Bỏ các thay đổi chưa lưu?")}</p>
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" ref={resume} onClick={() => setConfirm(false)}>{tx("Tiếp tục chỉnh sửa")}</Button>
            <Button type="button" variant="destructive" onClick={() => onClose()}>{tx("Bỏ thay đổi")}</Button>
          </div>
        </div>
      ) : (
        <>
          {error && <p role="alert" className="mb-3 text-xs text-destructive-contrast">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" disabled={saving} variant="outline" onClick={dismiss}>{tx("Huỷ")}</Button>
            <Button type={menu ? "button" : "submit"} onClick={menu ? onSave : undefined} disabled={!dirty || saving}>
              {saving ? tx("Đang lưu…") : menu ? tx("Lưu nội dung") : tx("Lưu thay đổi")}
            </Button>
          </div>
        </>
      )}
    </div>
  );
  const fields = (
    <div ref={body} inert={confirm || saving} className="min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-5"
      onFocus={event => { lastField.current = event.target; }}>
      {children}
    </div>
  );
  return (
    <Dialog.Root open disablePointerDismissal onOpenChange={open => { if (!open) dismiss(); }}>
      <Dialog.Portal>
        <Dialog.Backdrop onPointerDown={event => event.preventDefault()} className="fixed inset-0 z-50 bg-black/45" />
        <Dialog.Popup initialFocus={firstField}
          className={cn(styles.editor, "fixed left-1/2 top-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2 flex-col rounded-xl border bg-card shadow-2xl", menu ? "max-w-3xl" : "max-w-xl")}>
          <div className="flex items-center justify-between gap-2 border-b p-4">
            <div>
              <Dialog.Title className="text-lg font-semibold">{menu ? tx("Sửa nội dung Menu") : tx("Chỉnh sửa mã QR")}</Dialog.Title>
              <Dialog.Description className="text-xs text-muted-foreground">
                {menu ? tx("Slug và hình QR được giữ nguyên khi lưu.") : tx("Cập nhật thông tin quản lý của mã QR.")}
              </Dialog.Description>
            </div>
            <Button type="button" variant="ghost" size="icon" disabled={saving} onClick={dismiss} aria-label={tx("Đóng")}><X /></Button>
          </div>
          {menu ? <>{fields}{actions}</> : (
            <form className="flex min-h-0 flex-col" onSubmit={event => {
              event.preventDefault();
              if (!confirm && dirty && !saving) onSave();
            }}>{fields}{actions}</form>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function EditQrForm({
  qr,
  workspaceId,
  onClose,
}: {
  qr: QrDetailData["qr"];
  workspaceId: string;
  onClose: (saved?: boolean) => void;
}) {
  const router = useRouter();
  const locale = useOptionalLocale();
  const tx = (value: string) => dashboardText(locale, value);
  const [name, setName] = useState(qr.name);
  const [description, setDescription] = useState(qr.description ?? "");
  const [tags, setTags] = useState(qr.tags.join(", "));
  const dynamic = qr.type === "dynamic";
  const canSchedule = dynamic && qr.contentType === "url";
  const initialStart = qr.startsAt ? localDateTime(qr.startsAt) : "";
  const initialExpiry = qr.expiresAt ? localDateTime(qr.expiresAt) : "";
  const [startsAt, setStartsAt] = useState(initialStart);
  const [expiresAt, setExpiresAt] = useState(initialExpiry);
  const [password, setPassword] = useState("");
  const [removePassword, setRemovePassword] = useState(false);
  const [scanLimit, setScanLimit] = useState(qr.scanLimit ? String(qr.scanLimit) : "");
  const [fallbackUrl, setFallbackUrl] = useState(qr.fallbackUrl ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const parsedTags = tags.split(",").map(tag => tag.trim()).filter(Boolean);
  const patch = {
    ...(name.trim() !== qr.name && { name: name.trim() }),
    ...(description.trim() !== (qr.description ?? "") && { description: description.trim() || null }),
    ...(JSON.stringify(parsedTags) !== JSON.stringify(qr.tags) && { tags: parsedTags }),
    ...(canSchedule && startsAt !== initialStart && { startsAt: startsAt ? new Date(startsAt) : null }),
    ...(dynamic && expiresAt !== initialExpiry && { expiresAt: expiresAt ? new Date(expiresAt) : null }),
    ...(dynamic && scanLimit !== String(qr.scanLimit ?? "") && { scanLimit: scanLimit ? Number(scanLimit) : null }),
    ...(dynamic && fallbackUrl.trim() !== (qr.fallbackUrl ?? "") && { fallbackUrl: fallbackUrl.trim() || null }),
    ...(dynamic && (removePassword || password) && { password: removePassword ? null : password }),
  };

  async function save() {
    if (!name.trim() || saving) return;
    if (canSchedule && (patch.startsAt || patch.expiresAt) && startsAt && expiresAt && startsAt >= expiresAt) {
      setError(locale === "vi" ? "Giờ hết hạn phải sau giờ bắt đầu." : "Expiration must be later than the start time.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const response = await fetch(`/api/workspaces/${workspaceId}/qr/${qr.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!response.ok) {
        setError(tx("Không thể lưu thay đổi. Vui lòng kiểm tra dữ liệu và thử lại."));
        return;
      }
      onClose(true);
      router.refresh();
    } catch {
      setError(tx("Không thể kết nối. Vui lòng thử lại."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <EditDialog dirty={Object.keys(patch).length > 0} saving={saving} error={error}
      onClose={onClose} onSave={save}>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="sm:col-span-2 text-[12.5px] font-medium">{tx("Tên mã QR")}
          <Input id="edit-qr-name" className="mt-1.5" value={name} onChange={(event) => setName(event.target.value)} maxLength={200} required pattern=".*\S.*" />
        </label>
        <label className="sm:col-span-2 text-[12.5px] font-medium">{tx("Mô tả")}
          <textarea maxLength={2000} className="mt-1.5 min-h-20 w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring" value={description} onChange={(event) => setDescription(event.target.value)} />
        </label>
        <label className="sm:col-span-2 text-[12.5px] font-medium">{tx("Tags")}
          <Input className="mt-1.5" value={tags} onChange={(event) => setTags(event.target.value)} placeholder="sale, landing-page" />
        </label>
        {dynamic && <>
          {canSchedule && <label className="min-w-0 text-[12.5px] font-medium">{tx("Bắt đầu")}
            <Input className="mt-1.5" type="datetime-local" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} />
          </label>}
          <label className="min-w-0 text-[12.5px] font-medium">{tx("Ngày hết hạn")}
            <Input className="mt-1.5" type="datetime-local" value={expiresAt} onChange={(event) => setExpiresAt(event.target.value)} />
          </label>
          <label className="text-[12.5px] font-medium">{tx("Giới hạn lượt quét")}
            <Input className="mt-1.5" type="number" min="1" max="2147483647" value={scanLimit} onChange={(event) => setScanLimit(event.target.value)} placeholder={tx("Không giới hạn")} />
          </label>
          <div className="space-y-2 text-[12.5px] font-medium">
            <label>{tx(qr.hasPassword ? "Mật khẩu mới" : "Mật khẩu truy cập")}
              <Input className="mt-1.5" type="password" autoComplete="new-password" maxLength={200} pattern=".*\S.*"
                value={password} disabled={removePassword} onChange={(event) => setPassword(event.target.value)}
                placeholder={qr.hasPassword ? (locale === "vi" ? "Để trống để giữ nguyên" : "Leave blank to keep it") : undefined} />
            </label>
            {qr.hasPassword && <label className="flex items-center gap-2">
              <input type="checkbox" checked={removePassword} onChange={(event) => {
                setRemovePassword(event.target.checked);
                setPassword("");
              }} />
              {locale === "vi" ? "Gỡ mật khẩu" : "Remove password"}
            </label>}
          </div>
          <label className="sm:col-span-2 text-[12.5px] font-medium">{tx("Fallback URL")}
            <Input className="mt-1.5" type="url" value={fallbackUrl} onChange={(event) => setFallbackUrl(event.target.value)} placeholder="https://example.com" />
          </label>
        </>}
      </div>
    </EditDialog>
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
  const locale = useOptionalLocale();
  const tx = (value: string) => dashboardText(locale, value);
  const [val, setVal] = useState(initial);
  const [savedVal, setSavedVal] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const dirty = val.trim() !== savedVal;
  const router = useRouter();

  function edit(value: string) {
    setVal(value);
    setSaved(false);
    setError("");
  }

  async function save() {
    if (!dirty || saving || !canWrite) return;
    setSaving(true);
    setError("");
    try {
      await saveQrDestination(workspaceId, qrId, val.trim());
      setSavedVal(val.trim());
      setSaved(true);
      router.refresh();
    } catch {
      setError(tx("Không thể cập nhật URL đích. Vui lòng thử lại."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={event => { event.preventDefault(); void save(); }}>
      <div className="relative">
        <Link2 aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          aria-label={tx("Link đích")}
          type="url"
          value={val}
          required readOnly={saving}
          onChange={event => edit(event.target.value)}
          onKeyDown={event => {
            if (event.key === "Escape" && !saving) edit(savedVal);
          }}
          disabled={!canWrite}
          className={cn("h-9 pl-9 font-mono text-[12.5px]", dirty && "border-ring")}
          placeholder="https://example.com"
        />
      </div>
      {canWrite && <fieldset disabled={saving} className="mt-2.5 min-w-0">
        <UtmBuilder value={val} onChange={edit} />
      </fieldset>}
      {canWrite && (
        <div className="mt-2.5 flex gap-2">
          <Button size="sm" type="submit" disabled={!dirty || !val.trim() || saving} className="text-[12px]">
            {saving ? tx("Đang lưu…") : tx("Lưu thay đổi")}
          </Button>
          {saved && <span role="status" className={cn(styles.feedback, "flex items-center gap-1 text-xs text-success")}><Check className="size-4" />{tx("Đã lưu thay đổi.")}</span>}
          {dirty && (
            <Button aria-label={tx("Huỷ thay đổi")} variant="ghost" size="sm" type="button" disabled={saving} onClick={() => edit(savedVal)} className="text-[12px]">
              <X className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      )}
      {error && <p role="alert" className="mt-2 text-xs text-destructive-contrast">{error}</p>}
    </form>
  );
}

function ReplacePdfPanel({ workspaceId, content, canWrite }: { workspaceId: string; content: Record<string, unknown>; canWrite: boolean }) {
  const locale = useOptionalLocale();
  const tx = (value: string) => dashboardText(locale, value);
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const fileId = typeof content.fileId === "string" ? content.fileId : "";
  const thumbnailFileId = typeof content.thumbnailFileId === "string" ? content.thumbnailFileId : "";

  async function replace() {
    if (!file || !fileId) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await replaceWorkspaceAsset(workspaceId, fileId, file);
      if (thumbnailFileId) {
        try {
          await replaceWorkspaceAsset(workspaceId, thumbnailFileId, await createPdfThumbnail(file));
        } catch {
          setMessage(tx("PDF đã được thay. Thumbnail chưa thể cập nhật; tài liệu công khai vẫn dùng file mới."));
        }
      }
      setMessage((value) => value || tx("Đã thay PDF và giữ nguyên mã QR."));
      setFile(null);
      router.refresh();
    } catch {
      setError(tx("Không thể thay PDF. Hãy kiểm tra file PDF không quá 10MB và thử lại."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="mb-3 flex items-center gap-2 text-[13px] font-semibold"><UploadCloud className="size-4 text-muted-foreground" aria-hidden="true" />{tx("Thay PDF")}</div>
      <p className="mb-3 text-xs leading-5 text-muted-foreground">{tx("File mới thay trên cùng file ID; short link và hình QR không đổi.")}</p>
      <input type="file" accept="application/pdf,.pdf" disabled={!canWrite || busy} onChange={(event) => setFile(event.target.files?.[0] ?? null)} className="block w-full text-xs file:mr-3 file:rounded-md file:border file:bg-background file:px-3 file:py-2 file:font-medium" />
      {canWrite && <Button type="button" size="sm" className="mt-3" disabled={!file || !fileId || busy} onClick={replace}>{busy ? tx("Đang thay…") : tx("Thay PDF")}</Button>}
      {message && <p role="status" className="mt-2 text-xs text-success-contrast">{message}</p>}
      {error && <p role="alert" className="mt-2 text-xs text-destructive-contrast">{error}</p>}
    </div>
  );
}

function MenuContentEditor({
  workspaceId,
  qrId,
  content,
  onClose,
}: {
  workspaceId: string;
  qrId: string;
  content: Record<string, unknown>;
  onClose: (saved?: boolean) => void;
}) {
  const locale = useOptionalLocale();
  const tx = (value: string) => dashboardText(locale, value);
  const router = useRouter();
  const [initial] = useState(() => hydrateMenuContents(content));
  const [contents, setContents] = useState<WizardContents>(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    const errors = validateWizardContent("menu", contents);
    if (errors.length > 0) { setError(errors[0] ?? tx("Nội dung Menu chưa hợp lệ.")); return; }
    setSaving(true);
    setError("");
    try {
      const response = await fetch(`/api/workspaces/${workspaceId}/qr/${qrId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ content: buildContentPayload("menu", contents) }),
      });
      if (!response.ok) throw new Error("menu_update_failed");
      onClose(true);
      router.refresh();
    } catch {
      setError(tx("Không thể cập nhật Menu. Vui lòng kiểm tra dữ liệu và thử lại."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <EditDialog menu dirty={JSON.stringify(contents.menu) !== JSON.stringify(initial.menu)}
      saving={saving} error={error} onClose={onClose} onSave={save}>
      <ContentForm type="menu" contents={contents} workspaceId={workspaceId} onChange={setContents} />
    </EditDialog>
  );
}

/* ─── Scan table ─── */
function ScanTable({
  scans,
}: {
  scans: QrDetailData["recentScans"];
}) {
  const locale = useOptionalLocale();
  const tx = (value: string) => dashboardText(locale, value);
  return (
    <>
      <div className="sm:hidden">
        {scans.length ? <ul className="divide-y">
          {scans.map((scan) => <li key={scan.id} className="space-y-2 py-3 text-xs">
            <time className="font-mono text-muted-foreground" dateTime={new Date(scan.scannedAt).toISOString()}>{fmtDatetime(scan.scannedAt, locale)}</time>
            <dl className="grid grid-cols-2 gap-2">
              {[[tx("Vị trí"), scan.country ?? "—"], [tx("Thiết bị"), scan.device ?? "—"], ["OS", scan.os ?? "—"], ["Bot", scan.isBot ? tx("Có") : tx("Không")]].map(([label, value]) => <div key={label}><dt className="text-muted-foreground">{label}</dt><dd className="mt-0.5 break-words font-medium">{value}</dd></div>)}
            </dl>
          </li>)}
        </ul> : <p className="py-8 text-center text-sm text-muted-foreground">{tx("Chưa có lượt quét nào.")}</p>}
      </div>
      <div className="hidden sm:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-0">{tx("Thời gian")}</TableHead>
              <TableHead>{tx("Vị trí")}</TableHead>
              <TableHead>{tx("Thiết bị")}</TableHead>
              <TableHead>OS</TableHead>
              <TableHead className="pr-0 text-right">Bot</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {scans.map((s) => (
              <TableRow key={s.id}>
                <TableCell className="whitespace-nowrap pl-0 font-mono text-[12px] text-muted-foreground">
                  {fmtDatetime(s.scannedAt, locale)}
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
                  {tx("Chưa có lượt quét nào.")}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </>
  );
}

/* ─── Rules manager ─── */
interface RuleItem {
  id: string;
  qrId: string;
  priority: number;
  conditions: RuleCondition;
  destination: string;
  isActive: boolean;
  createdAt: string;
}

function RulesManager({ workspaceId, qrId, canWrite }: { workspaceId: string; qrId: string; canWrite: boolean }) {
  const locale = useOptionalLocale();
  const tx = (value: string) => dashboardText(locale, value);
  const [rules, setRules] = useState<RuleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const countries = useMemo(() => billingCountryOptions(locale), [locale]);
  const [form, setForm] = useState<{
    conditions: RuleCondition;
    destination: string;
  }>({ conditions: {}, destination: "" });

  const [loadError, setLoadError] = useState(false);

  const fetchRules = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/qr/${qrId}/rules`);
      if (!res.ok) throw new Error("rules_load_failed");
      const d = await res.json();
      setRules(d.rules ?? []);
    } catch { setLoadError(true); } finally { setLoading(false); }
  }, [workspaceId, qrId]);
  useEffect(() => { fetchRules(); }, [fetchRules]);

  function resetForm() { setForm({ conditions: {}, destination: "" }); setError(null); }

  async function handleCreate() {
    if (!form.destination) { setError(tx("Destination URL is required")); return; }
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/qr/${qrId}/rules`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conditions: form.conditions,
          destination: form.destination,
        }),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error ?? tx("Failed")); }
      await fetchRules();
      setShowAdd(false);
      resetForm();
    } catch (e) { setError(e instanceof Error ? e.message : tx("Failed to create rule")); }
  }

  async function handleUpdate(ruleId: string) {
    if (!form.destination) { setError(tx("Destination URL is required")); return; }
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/qr/${qrId}/rules/${ruleId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conditions: form.conditions,
          destination: form.destination,
        }),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error ?? tx("Failed")); }
      await fetchRules();
      setEditingId(null);
      resetForm();
    } catch (e) { setError(e instanceof Error ? e.message : tx("Failed to update rule")); }
  }

  async function handleDelete(ruleId: string) {
    if (!confirm(tx("Xóa rule này?"))) return;
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/qr/${qrId}/rules/${ruleId}`, { method: "DELETE" });
      if (!res.ok) throw new Error(tx("Failed to delete"));
      await fetchRules();
    } catch (e) { setError(e instanceof Error ? e.message : tx("Failed to delete rule")); }
  }

  function startEdit(rule: RuleItem) {
    setEditingId(rule.id);
    setShowAdd(false);
    setForm({ conditions: rule.conditions, destination: rule.destination });
    setError(null);
  }

  function toggleCond(field: Exclude<keyof RuleCondition, "time">, value: string) {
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
    if (rule.conditions.languages?.length) parts.push(`${tx("Ngôn ngữ")} · ${rule.conditions.languages.join(", ")}`);
    const { time } = rule.conditions;
    if (time) parts.push(`${time.start}–${time.end} (${time.timeZone})`);
    return parts.length ? parts.join(" | ") : `🔀 ${tx("All traffic")}`;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <span className="text-[13px] text-muted-foreground">
          {!loading && !loadError && <>{rules.length} {rules.length === 1 ? tx("rule") : tx("rules")}</>}
        </span>
        {canWrite && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => { setShowAdd(true); setEditingId(null); resetForm(); }}
          >
            <Plus className="h-4 w-4" />
            {tx("Thêm rule")}
          </Button>
        )}
      </div>

      {/* Add / Edit form */}
      {(showAdd || editingId) && (
        <form className="rounded-lg border bg-muted/20 p-4 space-y-3" onSubmit={event => {
          event.preventDefault();
          if (editingId) void handleUpdate(editingId);
          else void handleCreate();
        }}>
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
                  <span className="text-xs font-medium text-muted-foreground uppercase mr-1">
                    {field === "countries" ? tx("Quốc gia") : field === "devices" ? tx("Thiết bị") : field === "os" ? "OS" : tx("Trình duyệt")}:
                  </span>
                  {Array.from(new Set([...options, ...selected])).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => toggleCond(field, opt)}
                      aria-pressed={selected.includes(opt)}
                      className={cn(
                        "min-h-8 min-w-8 px-2 py-1 rounded text-xs border transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        selected.includes(opt)
                          ? "bg-primary/10 border-primary/30 text-primary-contrast font-medium"
                          : "bg-card border-border text-muted-foreground hover:border-ring",
                      )}
                    >
                      {opt}
                    </button>
                  ))}
                  {field === "countries" && (
                    <select aria-label={tx("Chọn quốc gia")} value="" className="h-8 max-w-full rounded border bg-card px-2 text-xs"
                      onChange={event => toggleCond("countries", event.target.value)}>
                      <option value="" disabled>{tx("Chọn quốc gia")}</option>
                      {countries.map(({ code, name }) => (
                        <option key={code} value={code} disabled={selected.includes(code)}>{name} ({code})</option>
                      ))}
                    </select>
                  )}
                </div>
              );
            })}
          </div>
          <label className="block text-xs font-medium">{tx("Ngôn ngữ")}
            <Input type="text" className="mt-1.5" autoComplete="off" autoCapitalize="none"
              placeholder="vi, en, fr" pattern="[a-z]{2,3}(,[a-z]{2,3})*"
              title={locale === "vi" ? "Nhập mã ngôn ngữ cách nhau bằng dấu phẩy, ví dụ vi,en" : "Enter comma-separated language codes, e.g. vi,en"}
              value={form.conditions.languages?.join(",") ?? ""}
              onChange={event => {
                const value = event.target.value.toLowerCase().replaceAll(" ", "");
                setForm(prev => ({ ...prev, conditions: { ...prev.conditions, languages: value ? value.split(",") : [] } }));
              }} />
          </label>
          <TimeWindow standalone time={form.conditions.time} vi={locale === "vi"}
            onChange={time => setForm(prev => ({ ...prev, conditions: { ...prev.conditions, time } }))} />
          <Input
            type="url" required
            aria-label={tx("Link đích")}
            placeholder={tx("Destination URL (https://...)")}
            value={form.destination}
            onChange={(e) => setForm((p) => ({ ...p, destination: e.target.value }))}
            className="text-[13px]"
          />
          {error && <p role="alert" className="text-[12px] text-destructive-contrast">{error}</p>}
          <div className="flex gap-2">
            <Button size="sm" type="submit">
              {editingId ? tx("Cập nhật") : tx("Tạo rule")}
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => { setShowAdd(false); setEditingId(null); resetForm(); }}>
              {tx("Hủy")}
            </Button>
          </div>
        </form>
      )}

      {/* Rules list */}
      {loading ? (
        <p className="text-[13px] text-muted-foreground py-4 text-center">{tx("Đang tải...")}</p>
      ) : loadError ? (
        <div role="alert" className="space-y-3 py-6 text-center">
          <p className="text-sm text-destructive-contrast">{tx("Không thể tải redirect rules. Vui lòng thử lại.")}</p>
          <Button variant="outline" onClick={() => void fetchRules()}>{tx("Thử lại")}</Button>
        </div>
      ) : rules.length === 0 && !showAdd ? (
        <div className="flex flex-col items-center gap-3 py-8 text-center">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-secondary">
            <MapPin className="h-5 w-5 text-muted-foreground" />
          </span>
          <div className="text-[14px] font-semibold">{tx("Chưa có redirect rules")}</div>
          <p className="max-w-sm text-[12.5px] text-muted-foreground">
            {locale === "vi" ? "Chuyển hướng theo quốc gia, thiết bị, hệ điều hành, trình duyệt, ngôn ngữ hoặc khung giờ."
              : "Redirect by country, device, OS, browser, language, or time window."}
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
                      <span className="text-xs font-mono text-muted-foreground">
                        #{rule.priority}
                      </span>
                      {!rule.isActive && (
                        <Badge variant="outline" className="text-[10px]">{tx("Tắt")}</Badge>
                      )}
                    </div>
                    <p className="text-[12.5px] font-medium break-words">{fmtRuleChip(rule)}</p>
                    <p className="text-[12px] text-muted-foreground break-all font-mono">
                      → {rule.destination}
                    </p>
                  </div>
                  {canWrite && (
                    <div className="flex gap-1 shrink-0">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8"
                        aria-label={tx("Chỉnh sửa rule")}
                        onClick={() => startEdit(rule)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8 text-destructive-contrast"
                        aria-label={tx("Xoá rule")}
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
  allowedPeriods,
  advancedAnalytics,
  from,
  to,
}: {
  data: QrDetailData;
  workspaceId: string;
  canWrite: boolean;
  tier: Tier;
  allowedPeriods: readonly ReportPeriod[] | "all";
  advancedAnalytics: boolean;
  from?: string;
  to?: string;
}) {
  const { qr, qrData, currentDestination, stats, recentScans } = data;
  const locale = useOptionalLocale();
  const tx = (value: string, vars?: Record<string, string | number>) => dashboardText(locale, value, vars);
  const appT = useOptionalTranslations("App");
  const [tab, setTab] = useState<"ana" | "detail" | "rules" | "log">("ana");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [editor, setEditor] = useState<"info" | "menu" | "saved" | null>(null);
  useEffect(() => {
    if (editor !== "saved") return;
    const timer = setTimeout(() => setEditor(null), 3000);
    return () => clearTimeout(timer);
  }, [editor]);

  function closeEditor(saved = false) {
    setEditor(saved ? "saved" : null);
  }

  async function duplicate() {
    setActionError(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/qr/${qr.id}/duplicate`, { method: "POST" });
      if (!res.ok) { setActionError(tx("Nhân bản thất bại. Vui lòng thử lại.")); return; }
      const d = await res.json().catch(() => ({}));
      if (d?.id) router.push(`/workspaces/${workspaceId}/qr/${d.id}`);
      else router.refresh();
    } catch {
      setActionError(tx("Không thể kết nối. Vui lòng thử lại."));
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
      if (!res.ok) { setActionError(tx("Cập nhật trạng thái thất bại. Vui lòng thử lại.")); return; }
      router.refresh();
    } catch {
      setActionError(tx("Không thể kết nối. Vui lòng thử lại."));
    } finally {
      setBusy(false);
    }
  }

  const isDynamic = qr.type === "dynamic";
  const rawContentType = qr.contentType ?? qr.type;
  const appTypeKey = QR_TYPE_APP_KEYS[rawContentType];
  const appTypeLabel = appTypeKey ? appT(appTypeKey) : "";
  const contentTypeLabel = appTypeLabel && !appTypeLabel.startsWith("App.")
    ? appTypeLabel
    : tx(QR_TYPE_COPY[rawContentType] ?? rawContentType);
  const isIntegratedHosted = Boolean(
    isDynamic
    && currentDestination
    && ["pdf", "gallery", "links", "vcard", "menu", "app", "coupon", "social"].includes(qr.contentType ?? "")
    && (() => {
      try { return new URL(currentDestination).pathname === `/p/${qr.id}`; } catch { return false; }
    })(),
  );
  const logoFileId = typeof qr.design?.logoFileId === "string" ? qr.design.logoFileId : undefined;
  const logoUrl = logoFileId ? `/api/files/${logoFileId}` : undefined;

  const TABS: { key: "ana" | "detail" | "rules" | "log"; label: string }[] = [
    { key: "ana", label: tx("Phân tích") },
    { key: "detail", label: tx("Chi tiết") },
    ...(isDynamic ? [{ key: "rules" as const, label: tx("Redirect rules") }] : []),
    { key: "log", label: tx("Scan log") },
  ];

  return (
    <div className="flex w-full flex-col gap-5 p-6">
      {/* page header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="mb-1 text-[12px] text-muted-foreground">
            <Link href={`/workspaces/${workspaceId}/qr`} className="hover:underline">
              {tx("Mã QR")}
            </Link>
            {" / "}
            <span className="font-mono text-xs">#{qr.id.slice(0, 8).toUpperCase()}</span>
          </div>
          <h1 className="text-[23px] font-semibold tracking-tight">{qr.name}</h1>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <div className="w-full sm:w-auto"><Badge variant="outline" className={cn("font-medium", STATUS_CLS[qr.status])}>
            {tx(STATUS_LABEL[qr.status] ?? qr.status)}
          </Badge></div>
          {canWrite && (
            <div className="flex w-full gap-2 sm:w-auto [&>button]:h-8 [&>button]:flex-1 sm:[&>button]:flex-none">
              <Button variant="outline" size="sm" onClick={duplicate} disabled={busy}>
                <Copy className="h-4 w-4" />
                {tx("Nhân bản")}
              </Button>
              {isDynamic && qr.status === "active" && (
                <Button variant="outline" size="sm" onClick={() => setStatus("paused")} disabled={busy}>
                  <Pause className="h-4 w-4" />
                  {tx("Tạm dừng")}
                </Button>
              )}
              {isDynamic && qr.status === "paused" && (
                <Button variant="outline" size="sm" onClick={() => setStatus("active")} disabled={busy}>
                  <Play className="h-4 w-4" />
                  {tx("Tiếp tục")}
                </Button>
              )}
              <Button size="sm" onClick={() => setEditor("info")}>
                <Pencil className="h-4 w-4" />
                {tx("Chỉnh sửa")}
              </Button>
            </div>
          )}
        </div>
      </div>

      {actionError && (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-[13px] text-destructive-contrast">
          {actionError}
        </div>
      )}

      {editor === "saved" && (
        <p role="status" className={cn(styles.feedback, "flex items-center gap-2 text-sm text-success")}>
          <Check className="size-4" /> {tx("Đã lưu thay đổi.")}
        </p>
      )}
      {editor === "info" && <EditQrForm qr={qr} workspaceId={workspaceId} onClose={closeEditor} />}
      {editor === "menu" && <MenuContentEditor workspaceId={workspaceId} qrId={qr.id} content={qr.content as Record<string, unknown>} onClose={closeEditor} />}

      {/* Summary above, full-width detail tabs below. */}
      <div className="grid grid-cols-[300px_1fr] items-start gap-5 max-[850px]:grid-cols-1">

        {/* ─── LEFT PANEL ─── */}
        <div className="col-span-2 grid grid-cols-[300px_1fr] gap-[14px] max-[850px]:grid-cols-1">

          {/* QR + download + shortlink + danger */}
          <Card className="row-span-2">
            <CardContent className="flex flex-col items-center p-[22px]">
              <QrCodeRenderer
                data={qrData}
                design={qr.design}
                logoUrl={logoUrl}
                size={300}
                className="mb-4 max-w-[220px]"
              />
              <DownloadRow data={qrData} design={qr.design} logoUrl={logoUrl} name={qr.name} tier={tier} workspaceId={workspaceId} qrId={qr.id} />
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
                {tx("Thông tin")}
              </div>
              <div className="grid grid-cols-2 gap-x-6 gap-y-3">
                {([
                  [tx("Loại"), `${tx(isDynamic ? "Dynamic" : "Static")} · ${contentTypeLabel}`],
                  [tx("Trạng thái"), tx(STATUS_LABEL[qr.status] ?? qr.status)],
                  [tx("Tạo lúc"), fmtDate(qr.createdAt, locale)],
                  ...(qr.startsAt ? [[tx("Bắt đầu"), fmtDatetime(qr.startsAt, locale)]] : []),
                  [tx("Hết hạn"), qr.expiresAt ? fmtDatetime(qr.expiresAt, locale) : tx("Không")],
                  [tx("Giới hạn quét"), qr.scanLimit ? String(qr.scanLimit) : tx("Không")],
                  [tx("Mật khẩu"), qr.hasPassword ? tx("Có") : tx("Không")],
                ] as [string, string][]).map(([k, v]) => (
                  <div key={k} className="flex flex-col gap-[3px]">
                    <span className="text-xs font-medium text-muted-foreground">{k}</span>
                    <span className="text-[13px] font-medium">{v}</span>
                  </div>
                ))}
                {qr.tags.length > 0 && (
                  <div className="col-span-2 flex flex-col gap-[3px]">
                    <span className="text-xs font-medium text-muted-foreground">{tx("Tags")}</span>
                    <div className="flex flex-wrap gap-1.5">
                      {qr.tags.map((t) => (
                        <span key={t} className="inline-flex items-center rounded-[5px] bg-secondary px-2 py-[2px] text-xs font-medium text-secondary-foreground">
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {qr.slug && (
                  <div className="col-span-2 flex flex-col gap-[3px]">
                    <span className="text-xs font-medium text-muted-foreground">{tx("Short link")}</span>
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
                  {tx("Link đích (Dynamic)")}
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
          {isIntegratedHosted && qr.contentType === "pdf" && (
            <Card><CardContent className="p-[18px]"><ReplacePdfPanel workspaceId={workspaceId} content={qr.content as Record<string, unknown>} canWrite={canWrite} /></CardContent></Card>
          )}
          {isIntegratedHosted && qr.contentType === "menu" && (
            <Card><CardContent className="p-[18px]"><div className="flex items-center justify-between gap-4"><div><p className="text-[13px] font-semibold">{tx("Nội dung Menu")}</p><p className="mt-1 text-xs text-muted-foreground">{tx("Sửa nhóm món, giá và thông tin quán trên cùng mã QR.")}</p></div>{canWrite && <Button type="button" size="sm" onClick={() => setEditor("menu")}><Pencil className="size-3.5" />{tx("Sửa nội dung")}</Button>}</div></CardContent></Card>
          )}
        </div>

        {/* ─── RIGHT PANEL ─── */}
        <div className="contents">

          {/* tabs + content */}
          <Card className="col-span-2 max-[850px]:col-span-1">
            <CardContent className="p-0">
              {/* tab bar */}
              <div className="grid grid-cols-2 gap-0 border-b border-border px-[18px] sm:flex" role="tablist" aria-label={tx("Chi tiết mã QR")}>
                {TABS.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    role="tab"
                    aria-selected={tab === t.key}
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
                  <QrDetailAnalytics
                    data={data}
                    allowedPeriods={allowedPeriods}
                    advancedAnalytics={advancedAnalytics}
                    from={from}
                    to={to}
                  />
                )}

                {tab === "detail" && (
                  <div className="grid grid-cols-2 gap-x-7 gap-y-0 max-[640px]:grid-cols-1">
                    {([
                      [tx("Loại"), `${tx(isDynamic ? "Dynamic" : "Static")} · ${contentTypeLabel}`, "badge"],
                      [tx("Short link"), qr.slug ? qrData.replace(/^https?:\/\//, "") : "—", "mono"],
                      [tx("Link đích"), currentDestination ?? "—", "mono"],
                      [tx("Trạng thái"), tx(STATUS_LABEL[qr.status] ?? qr.status), "text"],
                      [tx("Tags"), qr.tags.length ? qr.tags.join(", ") : "—", "text"],
                      [tx("Chiến dịch"), String((qr.content as Record<string, unknown>)?.campaign ?? "—"), "text"],
                      [tx("Thư mục"), String((qr.content as Record<string, unknown>)?.folder ?? "—"), "text"],
                      [tx("Người tạo"), String((qr.content as Record<string, unknown>)?.createdByName ?? "—"), "text"],
                      [tx("Tạo lúc"), fmtDatetime(qr.createdAt, locale), "mono"],
                      [tx("Cập nhật"), fmtDatetime(qr.updatedAt, locale), "mono"],
                      ...(qr.startsAt ? [[tx("Bắt đầu"), fmtDatetime(qr.startsAt, locale), "text"]] : []),
                      [tx("Hết hạn"), qr.expiresAt ? fmtDatetime(qr.expiresAt, locale) : tx("Không"), "text"],
                      [tx("Giới hạn quét"), qr.scanLimit ? String(qr.scanLimit) : tx("Không"), "text"],
                      [tx("Mật khẩu"), qr.hasPassword ? tx("Có") : tx("Không"), "text"],
                      [tx("Fallback"), qr.fallbackUrl ?? "—", "mono"],
                    ] as [string, string, string][]).map(([k, v, type]) => (
                      <div key={k} className="border-b py-3">
                        <div className="mb-1 text-xs text-muted-foreground">{k}</div>
                        <div className={cn("text-[13px] font-medium", type === "mono" && "font-mono text-[12px] break-all")}>
                          {type === "badge" ? (
                            <Badge variant="outline" className="border-primary/40 bg-primary/10 text-primary-contrast">{v}</Badge>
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
                      <span>{tx("Hiển thị {shown} / {total} lượt", { shown: recentScans.length, total: fmt(stats.totalScans) })}</span>
                      <Button variant="outline" size="sm" disabled>
                        <Download className="h-4 w-4" />
                        {tx("Xuất CSV (sắp có)")}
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
