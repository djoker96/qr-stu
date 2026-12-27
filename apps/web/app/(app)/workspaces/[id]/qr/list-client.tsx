"use client";

import { useState, useTransition, useRef, useEffect, useOptimistic } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import {
  Search, List, LayoutGrid, Minus, Loader2,
  Tag, Check, Link2, Eye,
  MoreHorizontal, Trash2, Pause, Download, FolderInput,
  ChevronLeft, ChevronRight, QrCode, X, FolderPlus, Archive, Plus, Megaphone,
} from "lucide-react";
import { Popover } from "@base-ui/react/popover";
import { cn } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { PublicQr } from "@qr/qr-core";
import { useOptionalLocale } from "@/lib/intl-client";
import { dashboardText } from "@/lib/dashboard-copy";
import { escapeCsvCell } from "@/lib/csv";
import { QrFilters, QrSort, FormPanel, type ListQuery } from "./list-filters";
import styles from "./list.module.css";

/* ─── helpers ─── */
const STATUS_CLS: Record<string, string> = {
  active:   "border-success/40 bg-success/10 text-success",
  paused:   "border-warning/40 bg-warning/10 text-warning",
  expired:  "border-destructive/40 bg-destructive/8 text-destructive",
  draft:    "border-border bg-secondary text-secondary-foreground",
  archived: "border-border bg-secondary text-muted-foreground",
};
const STATUS_LABEL: Record<string, string> = {
  active: "Đang chạy", paused: "Tạm dừng", expired: "Hết hạn",
  draft: "Nháp", archived: "Lưu trữ",
};

function fmtDate(d: Date | string | null | undefined, locale = "vi") {
  if (!d) return "—";
  const dt = typeof d === "string" ? new Date(d) : d;
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "numeric", year: "numeric", timeZone: "UTC" }).format(dt);
}

type AssignmentKind = "folder" | "campaign";
type AssignmentTarget = { id: string; name: string };

export function needsAssignmentConfirmation(
  qrs: PublicQr[],
  kind: AssignmentKind,
  targetId: string,
) {
  const key = kind === "folder" ? "folderId" : "campaignId";
  return qrs.some((qr) => qr[key] !== null && qr[key] !== targetId);
}

export function CreateFolderButton({ workspaceId }: { workspaceId: string }) {
  const locale = useOptionalLocale();
  const tx = (value: string) => dashboardText(locale, value);
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function createFolder(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !name.trim()) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/workspaces/${workspaceId}/folders`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: name.trim() }),
      });
      if (!response.ok) {
        setError(tx("Không thể tạo thư mục. Vui lòng thử lại."));
        return;
      }
      setName("");
      setOpen(false);
      router.refresh();
    } catch {
      setError(tx("Không thể kết nối. Vui lòng thử lại."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Popover.Root open={open} onOpenChange={next => { setOpen(next); setError(""); }}>
      <Popover.Trigger id="create-folder" className={cn(buttonVariants({ variant: "outline", size: "sm" }), "max-md:h-10")}>
        <FolderPlus className="h-4 w-4" />
        {tx("Tạo thư mục")}
      </Popover.Trigger>
      <FormPanel label={tx("Tạo thư mục")}>
        <form onSubmit={createFolder}>
          <label htmlFor="new-folder-name" className="text-[12px] font-medium text-muted-foreground">{tx("Tên thư mục")}</label>
          <input
            id="new-folder-name"
            value={name}
            disabled={busy}
            onChange={(event) => setName(event.target.value)}
            className="mt-1.5 h-10 w-full rounded-lg border bg-background px-2.5 text-base sm:text-sm"
            placeholder={tx("Ví dụ: Chiến dịch tháng 7")}
            maxLength={255}
          />
          {error && <p role="alert" className="mt-2 text-[12px] text-destructive">{error}</p>}
          <div className="mt-3 flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>{tx("Huỷ")}</Button>
            <Button type="submit" size="sm" disabled={busy || !name.trim()}>{busy ? tx("Đang tạo…") : tx("Tạo")}</Button>
          </div>
        </form>
      </FormPanel>
    </Popover.Root>
  );
}

function EmptyAssignmentItems({ kind, workspaceId }: { kind: AssignmentKind; workspaceId: string }) {
  const router = useRouter();
  const locale = useOptionalLocale();
  const tx = (value: string) => dashboardText(locale, value);
  return (
    <>
      <DropdownMenuItem disabled>
        {tx(kind === "folder" ? "Chưa có thư mục" : "Chưa có chiến dịch nào.")}
      </DropdownMenuItem>
      <DropdownMenuItem
        onClick={() => {
          if (kind === "campaign") {
            router.push(`/workspaces/${workspaceId}/campaigns/new`);
            return;
          }
          const button = document.getElementById("create-folder");
          button?.scrollIntoView({ block: "center" });
          button?.click();
        }}
      >
        <Plus />
        {tx(kind === "folder" ? "Tạo thư mục" : "Tạo chiến dịch")}
      </DropdownMenuItem>
    </>
  );
}

function AssignmentItems({
  kind, targets, currentId, workspaceId, onAssign,
}: {
  kind: AssignmentKind;
  targets: AssignmentTarget[];
  currentId?: string | null;
  workspaceId: string;
  onAssign: (targetId: string) => void;
}) {
  if (targets.length === 0) return <EmptyAssignmentItems kind={kind} workspaceId={workspaceId} />;
  return targets.map((target) => (
    <DropdownMenuItem key={target.id} onClick={() => onAssign(target.id)}>
      <Check className={cn("text-primary", currentId !== target.id && "invisible")} />
      <span className="truncate">{target.name}</span>
    </DropdownMenuItem>
  ));
}

function AssignmentSubmenu({
  kind, targets, currentId, workspaceId, onAssign,
}: {
  kind: AssignmentKind;
  targets: AssignmentTarget[];
  currentId?: string | null;
  workspaceId: string;
  onAssign: (targetId: string) => void;
}) {
  const locale = useOptionalLocale();
  const label = dashboardText(locale, kind === "folder" ? "Thêm vào thư mục" : "Thêm vào chiến dịch");
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>
        {kind === "folder" ? <FolderInput /> : <Megaphone />}
        {label}
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent className={styles.popup}>
        <AssignmentItems kind={kind} targets={targets} currentId={currentId} workspaceId={workspaceId} onAssign={onAssign} />
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  );
}

function AssignmentDropdown({
  kind, targets, workspaceId, onAssign,
}: {
  kind: AssignmentKind;
  targets: AssignmentTarget[];
  workspaceId: string;
  onAssign: (targetId: string) => void;
}) {
  const locale = useOptionalLocale();
  const label = dashboardText(locale, kind === "folder" ? "Thêm vào thư mục" : "Thêm vào chiến dịch");
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger title={label} className={styles.action}>
        {kind === "folder" ? <FolderInput className="h-[14px] w-[14px]" /> : <Megaphone className="h-[14px] w-[14px]" />}
        <span>{label}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className={styles.popup}>
        <AssignmentItems kind={kind} targets={targets} workspaceId={workspaceId} onAssign={onAssign} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/* ─── QR mini thumbnail (icon, not real canvas — 34px is unreadable) ─── */
function QrThumb() {
  return (
    <span className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-[7px] border border-border bg-card">
      <QrCode className="h-[16px] w-[16px] text-muted-foreground" />
    </span>
  );
}

/* ─── Checkbox ─── */
function Ckbox({ label, checked, onChange }: {
  label: string;
  checked: boolean | "mixed";
  onChange: () => void;
}) {
  const Icon = checked === "mixed" ? Minus : Check;
  return (
    <button
      type="button"
      role="checkbox"
      aria-label={label}
      aria-checked={checked}
      onClick={onChange}
      className={styles.checkbox}
    >
      <span><Icon className="size-3.5" strokeWidth={2.5} /></span>
    </button>
  );
}

/* ─── Pagination ─── */
function Pagination({
  page, total, pageSize, onPage,
}: { page: number; total: number; pageSize: number; onPage: (p: number) => void }) {
  const locale = useOptionalLocale();
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (totalPages <= 1) return null;

  const pages: (number | "…")[] = [];
  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i++) pages.push(i);
  } else {
    pages.push(1);
    if (page > 3) pages.push("…");
    for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) pages.push(i);
    if (page < totalPages - 2) pages.push("…");
    pages.push(totalPages);
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3 max-sm:px-2">
      <span className="text-[12.5px] text-muted-foreground">
        {dashboardText(locale, "Hiển thị {from}–{to} / {total}", { from: Math.min((page - 1) * pageSize + 1, total), to: Math.min(page * pageSize, total), total })}
      </span>
      <div className="flex flex-wrap gap-[5px]">
        <button
          type="button"
          aria-label={dashboardText(locale, "Trang trước")}
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
          className="grid h-[30px] min-w-[30px] place-items-center rounded-[7px] border border-border bg-card px-2 font-mono text-[12.5px] disabled:pointer-events-none disabled:opacity-40"
        >
          <ChevronLeft className="h-[15px] w-[15px]" />
        </button>
        {pages.map((p, i) =>
          p === "…" ? (
            <span key={`e${i}`} className="grid h-[30px] min-w-[30px] place-items-center text-[12.5px] text-muted-foreground">…</span>
          ) : (
            <button
              key={p}
              type="button"
              aria-current={page === p ? "page" : undefined}
              onClick={() => onPage(p)}
              className={cn(
                "grid h-[30px] min-w-[30px] place-items-center rounded-[7px] border font-mono text-[12.5px]",
                p === page
                  ? "border-primary bg-primary font-semibold text-primary-foreground"
                  : "border-border bg-card hover:bg-accent",
              )}
            >
              {p}
            </button>
          )
        )}
        <button
          type="button"
          aria-label={dashboardText(locale, "Trang sau")}
          disabled={page >= totalPages}
          onClick={() => onPage(page + 1)}
          className="grid h-[30px] min-w-[30px] place-items-center rounded-[7px] border border-border bg-card px-2 font-mono text-[12.5px] disabled:pointer-events-none disabled:opacity-40"
        >
          <ChevronRight className="h-[15px] w-[15px]" />
        </button>
      </div>
    </div>
  );
}

/* ─── Bulk bar ─── */
export function BulkBar({
  selectedQrs, workspaceId, folders, campaigns, canWrite = true,
  onClear, onBulkDelete, onBulkPause, onBulkArchive, onBulkTag, onAssign, onExport, onToggleAll, allChecked,
}: {
  selectedQrs: PublicQr[];
  canWrite?: boolean;
  workspaceId: string;
  folders: AssignmentTarget[];
  campaigns: AssignmentTarget[];
  onClear: () => void;
  onExport?: () => void;
  onToggleAll?: () => void;
  allChecked?: boolean;
  onBulkDelete: () => void;
  onBulkPause: () => void;
  onBulkArchive: () => void;
  onBulkTag: (tags: string) => void;
  onAssign: (kind: AssignmentKind, targetId: string) => void;
}) {
  const locale = useOptionalLocale();
  const tx = (value: string) => dashboardText(locale, value);
  const [showTagInput, setShowTagInput] = useState(false);
  const tagButton = useRef<HTMLButtonElement>(null);
  const count = selectedQrs.length;

  if (count === 0) return null;
  const canPause = selectedQrs.every(qr => qr.type === "dynamic" && qr.status === "active");

  function closeTags() {
    setShowTagInput(false);
    tagButton.current?.focus();
  }

  return (
    <section className={styles.bulk} aria-label={tx("Thao tác")}>
      {canWrite && showTagInput && (
        <form
          className="flex items-center gap-2 border-b pb-2"
          onKeyDown={event => {
            if (event.key === "Escape") {
              event.preventDefault();
              closeTags();
            }
          }}
          onSubmit={event => {
            event.preventDefault();
            const value = String(new FormData(event.currentTarget).get("tags") ?? "");
            if (!value.split(",").some(tag => tag.trim())) return;
            closeTags();
            onBulkTag(value);
          }}
        >
          <input
            name="tags"
            aria-label={tx("Gắn tag")}
            placeholder={tx("Nhập tag, cách nhau bằng dấu phẩy...")}
            className="h-10 min-w-0 flex-1 rounded-lg border bg-background px-2 text-base sm:text-sm"
            autoFocus
            required
          />
          <Button type="submit" className="h-10">{tx("Áp dụng")}</Button>
        </form>
      )}
      <div className={styles.bulkRow}>
        <div className={styles.selection}>
          {onToggleAll && (
            <Ckbox label={tx("Chọn tất cả trên trang")} checked={allChecked || "mixed"} onChange={onToggleAll} />
          )}
          <span role="status" className="px-2 font-semibold text-primary-contrast">
            {dashboardText(locale, "{count} đã chọn", { count })}
          </span>
        </div>
        <div className={styles.actions}>
          {canWrite && (
            <>
              <button type="button" title={tx(canPause ? "Tạm dừng" : "Chỉ tạm dừng được mã QR động đang chạy")}
                disabled={!canPause} onClick={onBulkPause} className={styles.action}>
                <Pause /><span>{tx("Tạm dừng")}</span>
              </button>
              <button type="button" title={tx("Lưu trữ")} disabled={selectedQrs.every(qr => qr.status === "archived")} onClick={onBulkArchive} className={styles.action}>
                <Archive /><span>{tx("Lưu trữ")}</span>
              </button>
              <button type="button" ref={tagButton} title={tx("Gắn tag")} aria-expanded={showTagInput}
                onClick={() => setShowTagInput(v => !v)} className={styles.action}>
                <Tag /><span>{tx("Gắn tag")}</span>
              </button>
              <AssignmentDropdown kind="folder" targets={folders} workspaceId={workspaceId} onAssign={(id) => onAssign("folder", id)} />
              <AssignmentDropdown kind="campaign" targets={campaigns} workspaceId={workspaceId} onAssign={(id) => onAssign("campaign", id)} />
            </>
          )}
          {onExport && (
            <button type="button" title={tx("Xuất CSV")} onClick={onExport} className={styles.action}>
              <Download /><span>{tx("Xuất CSV")}</span>
            </button>
          )}
          {canWrite && (
            <button type="button" title={tx("Xoá")} onClick={onBulkDelete} className={cn(styles.action, "text-destructive")}>
              <Trash2 /><span>{tx("Xoá")}</span>
            </button>
          )}
        </div>
        <button type="button" aria-label={tx("Bỏ chọn")} onClick={onClear} className={cn(styles.action, "text-muted-foreground")}>
          <X />
        </button>
      </div>
    </section>
  );
}

/* ─── BulkProgress ─── */
function BulkProgress({ status, onDismiss }: { status: string | null; onDismiss: () => void }) {
  const locale = useOptionalLocale();
  if (!status) return null;
  const isProcessing = status === "pending" || status === "processing";
  const isFailed = status === "failed";
  const isDone = status === "completed";

  return (
    <div
      role="status"
      className={cn(
        "flex items-center gap-2 rounded-xl border bg-popover px-4 py-3 text-[13px] shadow-md",
        isProcessing && "border-primary/30",
        isFailed && "border-destructive/40 text-destructive",
        isDone && "border-success/40 text-success",
      )}
    >
      {isProcessing && (
        <>
          <span className="inline-block h-3.5 w-3.5 motion-safe:animate-spin rounded-full border-2 border-primary border-r-transparent" />
          <span>{dashboardText(locale, "Đang xử lý hàng loạt…")}</span>
        </>
      )}
      {isFailed && (
        <>
          <span className="font-semibold">{dashboardText(locale, "Thất bại")}</span>
          <span className="text-muted-foreground">{dashboardText(locale, "Có lỗi xảy ra trong quá trình xử lý.")}</span>
        </>
      )}
      {isDone && (
        <>
          <Check className="h-4 w-4" />
          <span className="font-semibold">{dashboardText(locale, "Hoàn thành")}</span>
        </>
      )}
      {(isDone || isFailed) && (
        <button type="button" onClick={onDismiss} aria-label={dashboardText(locale, "Đóng")} className="ml-auto text-muted-foreground hover:text-foreground">
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

/* ─── Grid card ─── */
function QrActionsMenu({
  qr,
  workspaceId,
  folders,
  campaigns,
  onAction,
  onAssign,
}: {
  qr: PublicQr;
  workspaceId: string;
  folders: AssignmentTarget[];
  campaigns: AssignmentTarget[];
  onAction: (action: "archive" | "delete", qr: PublicQr) => void;
  onAssign: (kind: AssignmentKind, targetId: string, qr: PublicQr) => void;
}) {
  const locale = useOptionalLocale();
  const router = useRouter();
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        className="grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-expanded:bg-accent max-md:size-11"
        aria-label={`${dashboardText(locale, "Mở menu")} ${qr.name}`}
      >
        <MoreHorizontal className="h-4 w-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={6} className={styles.popup}>
        <DropdownMenuItem onClick={() => router.push(`/workspaces/${workspaceId}/qr/${qr.id}`)}>
          <Eye />
          {dashboardText(locale, "Xem chi tiết")}
        </DropdownMenuItem>
        <AssignmentSubmenu
          kind="folder"
          targets={folders}
          currentId={qr.folderId}
          workspaceId={workspaceId}
          onAssign={(targetId) => onAssign("folder", targetId, qr)}
        />
        <AssignmentSubmenu
          kind="campaign"
          targets={campaigns}
          currentId={qr.campaignId}
          workspaceId={workspaceId}
          onAssign={(targetId) => onAssign("campaign", targetId, qr)}
        />
        {qr.status !== "archived" && (
          <DropdownMenuItem onClick={() => onAction("archive", qr)}>
            <Archive />
            {dashboardText(locale, "Lưu trữ")}
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={() => onAction("delete", qr)}>
          <Trash2 />
          {dashboardText(locale, "Xoá")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function QrGridCard({
  qr,
  workspaceId,
  redirectBaseUrl,
  canWrite,
  folders = [],
  campaigns = [],
  onAction,
  checked = false,
  onSelect,
  onAssign = () => {},
}: {
  qr: PublicQr;
  workspaceId: string;
  redirectBaseUrl: string;
  canWrite: boolean;
  checked?: boolean;
  onSelect?: () => void;
  folders?: AssignmentTarget[];
  campaigns?: AssignmentTarget[];
  onAction: (action: "archive" | "delete", qr: PublicQr) => void;
  onAssign?: (kind: AssignmentKind, targetId: string, qr: PublicQr) => void;
}) {
  const locale = useOptionalLocale();
  return (
    <div className={cn(styles.gridCard, "relative min-w-0 overflow-hidden rounded-xl border bg-card")} data-selected={checked || undefined}>
      {onSelect && (
        <div className="absolute top-1 right-1 z-10">
          <Ckbox label={qr.name} checked={checked} onChange={onSelect} />
        </div>
      )}
      <Link href={`/workspaces/${workspaceId}/qr/${qr.id}`} className="block">
        <div className="relative grid place-items-center bg-secondary p-5">
          <span className="absolute left-[10px] top-[10px]">
            <Badge variant="outline" className={cn("text-[10.5px] font-medium", STATUS_CLS[qr.status])}>
              {dashboardText(locale, STATUS_LABEL[qr.status] ?? qr.status)}
            </Badge>
          </span>
          <Badge variant="secondary" className="absolute bottom-[10px] right-[10px] text-[10.5px]">{qr.type}</Badge>
          <span className="grid h-[72px] w-[72px] place-items-center rounded-[8px] border border-border bg-card">
            <QrCode className="h-[32px] w-[32px] text-muted-foreground/60" />
          </span>
        </div>
        <div className="p-[13px] pb-[14px]">
          <div className="truncate text-[13.5px] font-semibold">{qr.name}</div>
          <div className="mt-[3px] flex items-center gap-1 font-mono text-[11.5px] text-muted-foreground">
            <Link2 className="h-[11px] w-[11px]" />
            <span className="truncate">{qr.slug ? `${redirectBaseUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")}/${qr.slug}` : "—"}</span>
          </div>
          <div className="mt-[11px] flex items-center justify-between">
            <span className="text-[12px] text-muted-foreground">
              {dashboardText(locale, "Lượt quét")} · <b className="font-mono text-[13px] text-foreground">{qr.scanCount ?? 0}</b>
            </span>
            <span className="text-[11px] text-muted-foreground">{dashboardText(locale, "Xem chi tiết")}</span>
          </div>
        </div>
      </Link>
      {canWrite && (
        <div className="flex justify-end border-t px-2 py-1">
          <QrActionsMenu
            qr={qr}
            workspaceId={workspaceId}
            folders={folders}
            campaigns={campaigns}
            onAction={onAction}
            onAssign={onAssign}
          />
        </div>
      )}
    </div>
  );
}

/* ─── Main client component ─── */
export default function QrListClient({
  workspaceId,
  redirectBaseUrl,
  items,
  total,
  page,
  pageSize,
  canWrite,
  canExport = false,
  currentSearch,
  currentType,
  currentStatus,
  currentCampaignId,
  currentFolderId,
  currentTag,
  dateFrom,
  dateTo,
  campaigns,
  tags,
  folders,
  currentSort,
  currentOrder,
}: {
  workspaceId: string;
  redirectBaseUrl: string;
  items: PublicQr[];
  total: number;
  page: number;
  pageSize: number;
  canWrite: boolean;
  canExport?: boolean;
  currentSearch: string;
  currentType: string;
  currentStatus: string;
  currentCampaignId: string;
  currentFolderId: string;
  currentTag: string;
  dateFrom: string;
  dateTo: string;
  campaigns: Array<{ id: string; name: string }>;
  tags: string[];
  folders: Array<{ id: string; name: string }>;
  currentSort: string;
  currentOrder: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const locale = useOptionalLocale();
  const tx = (value: string, vars?: Record<string, string | number>) => dashboardText(locale, value, vars);
  const [isPending, startTransition] = useTransition();

  const [view, setView] = useState<"table" | "grid">("table");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [searchVal, setSearchVal] = useState(currentSearch);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const focusPage = useRef(false);
  const canSelect = canWrite || canExport;
  const serverQuery: ListQuery = {
    search: currentSearch, type: currentType, status: currentStatus, campaignId: currentCampaignId,
    folderId: currentFolderId, tag: currentTag, dateFrom, dateTo, sort: currentSort, order: currentOrder, page: String(page),
  };
  const [query, setQuery] = useOptimistic(serverQuery);
  const scope = JSON.stringify([workspaceId, serverQuery]);
  const filtered = currentSearch || currentType || currentStatus || currentCampaignId || currentFolderId || currentTag || dateFrom || dateTo;
  const selectedQrs = items.filter(qr => selected.has(qr.id));
  const allChecked = selectedQrs.length > 0 && selectedQrs.length === items.length;

  function cancelSearch() {
    if (searchTimer.current !== null) clearTimeout(searchTimer.current);
    searchTimer.current = null;
  }

  useEffect(() => {
    function onHistory() {
      cancelSearch();
      setSearchVal(new URLSearchParams(window.location.search).get("search") ?? "");
    }
    window.addEventListener("popstate", onHistory);
    return () => {
      cancelSearch();
      window.removeEventListener("popstate", onHistory);
    };
  }, []);

  // Navigation can also come from the top bar or browser history.
  useEffect(() => {
    setSelected(previous => previous.size ? new Set() : previous);
  }, [scope]);

  useEffect(() => {
    if (isPending) return;
    if (searchTimer.current === null) setSearchVal(currentSearch);
    if (focusPage.current) {
      focusPage.current = false;
      resultRef.current?.focus({ preventScroll: true });
      resultRef.current?.scrollIntoView({ block: "start" });
    }
  }, [currentSearch, isPending]);

  // Apply a pending search and a filter together, including when a previous navigation is still loading.
  function pushParams(changes: Partial<ListQuery>) {
    cancelSearch();
    const next = { ...query, page: "1", search: searchVal, ...changes };
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(next)) {
      if (value) params.set(key, value);
    }
    startTransition(() => {
      setQuery(next);
      router.push(`${pathname}?${params}`, { scroll: false });
    });
  }

  function handleSearch(value: string) {
    cancelSearch();
    setSearchVal(value);
    if (!value) pushParams({ search: "" });
    else searchTimer.current = setTimeout(() => pushParams({ search: value }), 350);
  }

  function handlePage(next: number) {
    if (next === page) return;
    focusPage.current = true;
    pushParams({ page: String(next) });
  }

  function toggleRow(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    if (allChecked) {
      setSelected(new Set());
    } else {
      setSelected(new Set(items.map((q) => q.id)));
    }
  }

  const [bulkStatus, setBulkStatus] = useState<string | null>(null);

  useEffect(() => {
    if (bulkStatus !== "completed" && bulkStatus !== "failed") return;
    const timer = setTimeout(() => setBulkStatus(null), bulkStatus === "completed" ? 2000 : 3000);
    return () => clearTimeout(timer);
  }, [bulkStatus]);

  async function runBulkAction(action: string, tags?: string[], itemIds?: string[], targetId?: string) {
    const ids = itemIds ?? selectedQrs.map(qr => qr.id);
    if (!canWrite || !ids.length || isPending || bulkStatus === "processing") return;
    if (action === "delete" && !confirm(`${tx("Xoá")} ${ids.length} ${tx("mã QR?")}`)) return;
    if (action === "archive" && !confirm(`${tx("Lưu trữ")} ${ids.length} ${tx("mã QR?")}`)) return;

    setBulkStatus("processing");

    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/qr/bulk`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action, ids, tags, targetId }),
      });
      if (!res.ok) throw new Error("bulk_action_failed");
      setSelected(new Set());
      setBulkStatus("completed");
      startTransition(() => router.refresh());
    } catch {
      setBulkStatus("failed");
    }
  }

  function handleItemAction(action: "archive" | "delete", qr: PublicQr) {
    void runBulkAction(action, undefined, [qr.id]);
  }

  function assignQrs(kind: AssignmentKind, targetId: string, itemIds?: string[]) {
    const ids = itemIds ?? selectedQrs.map(qr => qr.id);
    const qrs = items.filter((qr) => ids.includes(qr.id));
    if (
      needsAssignmentConfirmation(qrs, kind, targetId)
      && !confirm(tx(kind === "folder"
        ? "Một số mã QR đang ở thư mục khác. Bạn có muốn chuyển chúng sang thư mục mới?"
        : "Một số mã QR đang ở chiến dịch khác. Bạn có muốn chuyển chúng sang chiến dịch mới?"))
    ) return;

    void runBulkAction(
      kind === "folder" ? "move_to_folder" : "assign_to_campaign",
      undefined,
      ids,
      targetId,
    );
  }

  function handleItemAssignment(kind: AssignmentKind, targetId: string, qr: PublicQr) {
    assignQrs(kind, targetId, [qr.id]);
  }

  function exportSelected() {
    if (!canExport || !selectedQrs.length) return;
    const rows = [
      ["ID", tx("QR"), tx("Loại"), tx("Short link"), tx("Trạng thái"), tx("Lượt quét"), tx("Hết hạn")],
      ...selectedQrs.map(qr => [
        qr.id, qr.name, qr.type, qr.slug ? `${redirectBaseUrl.replace(/\/$/, "")}/${qr.slug}` : "",
        tx(STATUS_LABEL[qr.status] ?? qr.status), qr.scanCount ?? 0, fmtDate(qr.expiresAt, locale),
      ]),
    ];
    const csv = rows.map(row => row.map(escapeCsvCell).join(",")).join("\r\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    link.download = "qr.csv";
    link.click();
    URL.revokeObjectURL(link.href);
  }

  const bulkDelete = () => runBulkAction("delete");
  const bulkPause = () => runBulkAction("pause");
  const bulkArchive = () => runBulkAction("archive");

  const empty = filtered ? tx("Không có kết quả phù hợp.") : (
    <div className="flex flex-col items-center gap-2">
      <p>{tx("Chưa có mã QR nào. Tạo mã đầu tiên!")}</p>
      {canWrite && (
        <Link href={`/workspaces/${workspaceId}/qr/new`} className={buttonVariants({ size: "sm" })}>
          <Plus className="h-4 w-4" />
          {tx("Tạo mã QR đầu tiên")}
        </Link>
      )}
    </div>
  );

  return (
    <div className={styles.list}>
      <div className={styles.tools}>
        <form className={styles.search} role="search" onSubmit={event => { event.preventDefault(); pushParams({}); }}>
          {isPending ? <Loader2 className="size-4 shrink-0 motion-safe:animate-spin" /> : <Search className="size-4 shrink-0" />}
          <input
            ref={searchInput}
            type="search"
            aria-label={tx("Tìm theo tên mã QR…")}
            value={searchVal}
            onChange={event => handleSearch(event.target.value)}
            placeholder={tx("Tìm theo tên mã QR…")}
            className="min-w-0 flex-1 bg-transparent text-[13px] text-foreground outline-none placeholder:text-muted-foreground max-md:text-base"
          />
          {searchVal && (
            <button type="button" className="grid size-8 place-items-center rounded-md hover:bg-accent"
              aria-label={tx("Xoá tìm kiếm")} onClick={() => { handleSearch(""); searchInput.current?.focus(); }}>
              <X className="size-4" />
            </button>
          )}
        </form>
        <QrSort query={query} apply={pushParams} />
        <div className={styles.switcher} data-view={view}>
          {(["table", "grid"] as const).map(v => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}>
              {v === "table" ? <List className="size-4" /> : <LayoutGrid className="size-4" />}
              {tx(v === "table" ? "Bảng" : "Lưới")}
            </button>
          ))}
        </div>
      </div>
      <QrFilters query={query} apply={pushParams} campaigns={campaigns} folders={folders} tags={tags} />
      <div ref={resultRef} role="region" aria-label={tx("QR")} tabIndex={-1}
        className={styles.results} aria-busy={isPending}
        inert={isPending || bulkStatus === "processing"}
        onKeyDown={event => {
          if (event.key === "Escape" && event.currentTarget.contains(event.target as Node)) setSelected(new Set());
        }}
      >
        {view === "table" ? (
          <Card className="py-0">
            <CardContent className="p-0">
              <Table className={styles.table}>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12 pl-1">
                      {canSelect && items.length > 0 && (
                        <Ckbox
                          label={tx("Chọn tất cả trên trang")}
                          checked={allChecked || (selectedQrs.length > 0 ? "mixed" : false)}
                          onChange={toggleAll}
                        />
                      )}
                    </TableHead>
                    <TableHead className={styles.name}>{tx("QR")}</TableHead>
                    <TableHead className={styles.detail}>{tx("Loại")}</TableHead>
                    <TableHead className={styles.detail}>{tx("Short link")}</TableHead>
                    <TableHead className={styles.detail}>{tx("Trạng thái")}</TableHead>
                    <TableHead className={cn(styles.detail, "text-right")}>{tx("Lượt quét")}</TableHead>
                    <TableHead className={styles.detail}>{tx("Hết hạn")}</TableHead>
                    <TableHead className={styles.last}><span className="sr-only">{tx("Thao tác")}</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((q) => {
                    const on = selected.has(q.id);
                    return (
                      <TableRow key={q.id} className={cn(on && "bg-primary/8 hover:bg-primary/10")}>
                        <TableCell className="py-1 pl-1">
                          {canSelect && <Ckbox label={q.name} checked={on} onChange={() => toggleRow(q.id)} />}
                        </TableCell>
                        <TableCell className="max-w-0 min-w-40">
                          <Link
                            href={`/workspaces/${workspaceId}/qr/${q.id}`}
                            className="flex min-w-0 items-center gap-2.5 rounded-md hover:underline"
                          >
                            <span className={styles.detail}><QrThumb /></span>
                            <div className="min-w-0">
                              <div className="truncate font-medium" title={q.name}>{q.name}</div>
                              <div className={cn(styles.detail, "font-mono text-[11px] text-muted-foreground")}>
                                #{q.id.slice(0, 8).toUpperCase()}
                              </div>
                              <div className={styles.summary}>
                                <span className={cn("rounded border px-1.5 py-0.5", STATUS_CLS[q.status])}>{tx(STATUS_LABEL[q.status] ?? q.status)}</span>
                                <span>{q.scanCount ?? 0} {tx("lượt quét")}</span>
                                <span>{q.type}</span>
                                {q.expiresAt && <span>{tx("Hết hạn")} {fmtDate(q.expiresAt, locale)}</span>}
                              </div>
                            </div>
                          </Link>
                        </TableCell>
                        <TableCell className={styles.detail}>
                          <Badge variant="secondary" className="text-[11.5px]">{q.type}</Badge>
                        </TableCell>
                        <TableCell className={styles.detail}>
                          {q.slug ? (
                            <span className="flex max-w-72 items-center gap-1.5 font-mono text-xs text-muted-foreground"
                              title={`${redirectBaseUrl.replace(/\/$/, "")}/${q.slug}`}>
                              <Link2 className="size-3 shrink-0" />
                              <span className="truncate">{redirectBaseUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")}/{q.slug}</span>
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell className={styles.detail}>
                          <Badge variant="outline" className={cn("font-medium text-[11.5px]", STATUS_CLS[q.status])}>
                            {tx(STATUS_LABEL[q.status] ?? q.status)}
                          </Badge>
                        </TableCell>
                        <TableCell className={cn(styles.detail, "text-right")}>
                          <b className="font-mono font-semibold">{q.scanCount ?? 0}</b>
                        </TableCell>
                        <TableCell className={cn(styles.detail, "font-mono text-xs text-muted-foreground")}>
                          {fmtDate(q.expiresAt, locale)}
                        </TableCell>
                        <TableCell className="px-1 text-right">
                          <div className="flex items-center justify-end gap-2 text-muted-foreground">
                            <Link href={`/workspaces/${workspaceId}/qr/${q.id}`}
                              aria-label={`${tx("Xem chi tiết")} ${q.name}`}
                              className={cn(canWrite && styles.detail, "rounded-md p-1.5 hover:bg-accent")}>
                              <Eye className="h-[15px] w-[15px] hover:text-foreground" />
                            </Link>
                            {canWrite && (
                              <QrActionsMenu
                                qr={q}
                                workspaceId={workspaceId}
                                folders={folders}
                                campaigns={campaigns}
                                onAction={handleItemAction}
                                onAssign={handleItemAssignment}
                              />
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {items.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={8} className="py-10 text-center text-muted-foreground">
                        {empty}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(220px,100%),1fr))] gap-4">
            {items.map((q) => (
              <QrGridCard
                key={q.id}
                qr={q}
                workspaceId={workspaceId}
                redirectBaseUrl={redirectBaseUrl}
                canWrite={canWrite}
                checked={selected.has(q.id)}
                onSelect={canSelect ? () => toggleRow(q.id) : undefined}
                folders={folders}
                campaigns={campaigns}
                onAction={handleItemAction}
                onAssign={handleItemAssignment}
              />
            ))}
            {items.length === 0 && (
              <div className="col-span-full py-10 text-center text-muted-foreground">{empty}</div>
            )}
          </div>
        )}
        <Pagination page={page} total={total} pageSize={pageSize} onPage={handlePage} />
      </div>
      <div className={styles.dock}>
        {canSelect && selectedQrs.length > 0 && !isPending && bulkStatus !== "processing" && (
          <BulkBar
            selectedQrs={selectedQrs}
            canWrite={canWrite}
            workspaceId={workspaceId}
            folders={folders}
            campaigns={campaigns}
            onClear={() => setSelected(new Set())}
            onBulkDelete={bulkDelete}
            onBulkPause={bulkPause}
            onBulkArchive={bulkArchive}
            onBulkTag={tags => runBulkAction("tag", tags.split(",").map(t => t.trim()).filter(Boolean))}
            onAssign={assignQrs}
            onExport={canExport ? exportSelected : undefined}
            onToggleAll={view === "grid" ? toggleAll : undefined}
            allChecked={allChecked}
          />
        )}
        <BulkProgress status={bulkStatus} onDismiss={() => setBulkStatus(null)} />
      </div>
    </div>
  );
}
