"use client";

import { useState, useCallback, useTransition, useRef, useEffect } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import {
  Search, List, LayoutGrid, Plus, Shapes, CircleDot, Folder,
  Tag, Calendar, ArrowDownNarrowWide, Check, Link2, Eye,
  MoreHorizontal, Trash2, Pause, Download, FolderInput,
  ChevronLeft, ChevronRight, QrCode, X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import type { PublicQr } from "@qr/qr-core";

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
const STATUS_OPTIONS = ["", "active", "paused", "expired", "draft"] as const;
const STATUS_FILTER_LABEL: Record<string, string> = {
  "": "Tất cả", active: "Đang chạy", paused: "Tạm dừng",
  expired: "Hết hạn", draft: "Nháp",
};

function fmtDate(d: Date | string | null | undefined) {
  if (!d) return "—";
  const dt = typeof d === "string" ? new Date(d) : d;
  return `${dt.getUTCDate()}/${dt.getUTCMonth() + 1}/${dt.getUTCFullYear()}`;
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
function Ckbox({ checked, onChange }: { checked: boolean; onChange: () => void }) {
  return (
    <button
      type="button"
      onClick={(e) => { e.stopPropagation(); onChange(); }}
      className={cn(
        "inline-grid h-[17px] w-[17px] shrink-0 place-items-center rounded-[5px] border-[1.5px] transition-colors",
        checked ? "border-primary bg-primary" : "border-border bg-card",
      )}
    >
      <Check className={cn("h-3 w-3 text-primary-foreground", !checked && "opacity-0")} />
    </button>
  );
}

/* ─── Pagination ─── */
function Pagination({
  page, total, pageSize, onPage,
}: { page: number; total: number; pageSize: number; onPage: (p: number) => void }) {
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
    <div className="flex items-center justify-between border-t px-4 py-3">
      <span className="text-[12.5px] text-muted-foreground">
        Hiển thị {Math.min((page - 1) * pageSize + 1, total)}–{Math.min(page * pageSize, total)} / {total}
      </span>
      <div className="flex gap-[5px]">
        <button
          type="button"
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
              onClick={() => onPage(p as number)}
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

/* ─── Filter button ─── */
function FilterBtn({
  icon: Icon, label, active, count, onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  active?: boolean;
  count?: number;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex h-[34px] items-center gap-[7px] rounded-[var(--radius)] border px-[11px] text-[12.5px] font-medium transition-colors",
        active
          ? "border-border bg-card text-foreground"
          : "border-dashed border-border bg-card text-muted-foreground hover:border-ring hover:text-foreground",
      )}
    >
      <Icon className="h-[14px] w-[14px]" />
      {label}
      {count !== undefined && count > 0 && (
        <span className="rounded-[5px] bg-secondary px-[6px] font-mono text-[11px]">{count}</span>
      )}
    </button>
  );
}

/* ─── Status filter dropdown ─── */
function StatusDropdown({
  value, onChange, onClose,
}: { value: string; onChange: (v: string) => void; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function handle(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    }
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, [onClose]);

  return (
    <div
      ref={ref}
      className="absolute z-50 mt-1 min-w-[160px] rounded-[var(--radius)] border border-border bg-card py-1 shadow-md"
    >
      {STATUS_OPTIONS.map((s) => (
        <button
          key={s}
          type="button"
          onClick={() => { onChange(s); onClose(); }}
          className={cn(
            "flex w-full items-center gap-2 px-3 py-[7px] text-[13px] hover:bg-accent",
            value === s && "font-semibold text-foreground",
          )}
        >
          {value === s && <Check className="h-3.5 w-3.5 text-primary" />}
          {value !== s && <span className="w-3.5" />}
          {STATUS_FILTER_LABEL[s]}
        </button>
      ))}
    </div>
  );
}

/* ─── Sort dropdown ─── */
const SORT_OPTIONS = [
  { sort: "createdAt", order: "desc", label: "Mới nhất" },
  { sort: "createdAt", order: "asc",  label: "Cũ nhất" },
  { sort: "name",      order: "asc",  label: "Tên A→Z" },
  { sort: "name",      order: "desc", label: "Tên Z→A" },
  { sort: "expiresAt", order: "asc",  label: "Hết hạn sớm nhất" },
  { sort: "scanCount", order: "desc", label: "Nhiều lượt quét nhất" },
  { sort: "scanCount", order: "asc",  label: "Ít lượt quét nhất" },
] as const;

function SortDropdown({
  sort, order, onChange, onClose,
}: {
  sort: string; order: string;
  onChange: (sort: string, order: string) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function handle(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    }
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, [onClose]);

  return (
    <div
      ref={ref}
      className="absolute right-0 z-50 mt-1 min-w-[180px] rounded-[var(--radius)] border border-border bg-card py-1 shadow-md"
    >
      {SORT_OPTIONS.map((o) => {
        const active = o.sort === sort && o.order === order;
        return (
          <button
            key={o.label}
            type="button"
            onClick={() => { onChange(o.sort, o.order); onClose(); }}
            className={cn(
              "flex w-full items-center gap-2 px-3 py-[7px] text-[13px] hover:bg-accent",
              active && "font-semibold text-foreground",
            )}
          >
            {active ? <Check className="h-3.5 w-3.5 text-primary" /> : <span className="w-3.5" />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/* ─── Type filter dropdown ─── */
function TypeDropdown({
  value, onChange, onClose,
}: {
  value: string;
  onChange: (v: string) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function handle(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    }
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, [onClose]);

  const opts = [
    { id: "", label: "Tất cả" },
    { id: "dynamic", label: "Dynamic" },
    { id: "static", label: "Static" },
  ];

  return (
    <div
      ref={ref}
      className="absolute z-50 mt-1 min-w-[140px] rounded-[var(--radius)] border border-border bg-card py-1 shadow-md"
    >
      {opts.map((opt) => (
        <button
          key={opt.id}
          type="button"
          onClick={() => { onChange(opt.id); onClose(); }}
          className={cn(
            "flex w-full items-center gap-2 px-3 py-[7px] text-[13px] hover:bg-accent",
            value === opt.id && "font-semibold text-foreground",
          )}
        >
          {value === opt.id && <Check className="h-3.5 w-3.5 text-primary" />}
          {value !== opt.id && <span className="w-3.5" />}
          <span>{opt.label}</span>
        </button>
      ))}
    </div>
  );
}

/* ─── Folder filter dropdown ─── */
function FolderDropdown({
  value, folders, onChange, onClose,
}: {
  value: string;
  folders: Array<{ id: string; name: string }>;
  onChange: (v: string) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function handle(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    }
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, [onClose]);

  return (
    <div
      ref={ref}
      className="absolute z-50 mt-1 min-w-[180px] max-h-[260px] overflow-y-auto rounded-[var(--radius)] border border-border bg-card py-1 shadow-md"
    >
      <button
        type="button"
        onClick={() => { onChange(""); onClose(); }}
        className={cn(
          "flex w-full items-center gap-2 px-3 py-[7px] text-[13px] hover:bg-accent",
          !value && "font-semibold text-foreground",
        )}
      >
        {!value && <Check className="h-3.5 w-3.5 text-primary" />}
        {value && <span className="w-3.5" />}
        <span>Tất cả</span>
      </button>
      <button
        type="button"
        onClick={() => { onChange("none"); onClose(); }}
        className={cn(
          "flex w-full items-center gap-2 px-3 py-[7px] text-[13px] hover:bg-accent",
          value === "none" && "font-semibold text-foreground",
        )}
      >
        {value === "none" && <Check className="h-3.5 w-3.5 text-primary" />}
        {value !== "none" && <span className="w-3.5" />}
        <span className="text-muted-foreground">Không có thư mục</span>
      </button>
      {folders.length === 0 && (
        <div className="px-3 py-2 text-[12px] text-muted-foreground">Chưa có thư mục</div>
      )}
      {folders.map((f) => (
        <button
          key={f.id}
          type="button"
          onClick={() => { onChange(f.id); onClose(); }}
          className={cn(
            "flex w-full items-center gap-2 px-3 py-[7px] text-[13px] hover:bg-accent",
            value === f.id && "font-semibold text-foreground",
          )}
        >
          {value === f.id && <Check className="h-3.5 w-3.5 text-primary" />}
          {value !== f.id && <span className="w-3.5" />}
          <span className="truncate">{f.name}</span>
        </button>
      ))}
    </div>
  );
}

/* ─── Tags filter dropdown ─── */
function TagsDropdown({
  value, tags, onChange, onClose,
}: {
  value: string;
  tags: string[];
  onChange: (v: string) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function handle(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    }
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, [onClose]);

  return (
    <div
      ref={ref}
      className="absolute z-50 mt-1 min-w-[160px] max-h-[260px] overflow-y-auto rounded-[var(--radius)] border border-border bg-card py-1 shadow-md"
    >
      <button
        type="button"
        onClick={() => { onChange(""); onClose(); }}
        className={cn(
          "flex w-full items-center gap-2 px-3 py-[7px] text-[13px] hover:bg-accent",
          !value && "font-semibold text-foreground",
        )}
      >
        {!value && <Check className="h-3.5 w-3.5 text-primary" />}
        {value && <span className="w-3.5" />}
        <span>Tất cả</span>
      </button>
      {tags.length === 0 && (
        <div className="px-3 py-2 text-[12px] text-muted-foreground">Chưa có tag nào</div>
      )}
      {tags.map((t) => (
        <button
          key={t}
          type="button"
          onClick={() => { onChange(t); onClose(); }}
          className={cn(
            "flex w-full items-center gap-2 px-3 py-[7px] text-[13px] hover:bg-accent",
            value === t && "font-semibold text-foreground",
          )}
        >
          {value === t && <Check className="h-3.5 w-3.5 text-primary" />}
          {value !== t && <span className="w-3.5" />}
          <span className="truncate">{t}</span>
        </button>
      ))}
    </div>
  );
}

/* ─── Date range filter dropdown ─── */
function DateRangeDropdown({
  dateFrom, dateTo, onChange, onClose,
}: {
  dateFrom: string;
  dateTo: string;
  onChange: (from: string, to: string) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function handle(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    }
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, [onClose]);

  const [f, setF] = useState(dateFrom);
  const [t, setT] = useState(dateTo);

  function apply() {
    onChange(f, t);
    onClose();
  }

  function clear() {
    onChange("", "");
    onClose();
  }

  return (
    <div
      ref={ref}
      className="absolute z-50 mt-1 min-w-[230px] rounded-[var(--radius)] border border-border bg-card p-3 shadow-md"
    >
      <div className="flex flex-col gap-2">
        <label className="text-[12px] font-medium text-muted-foreground">Từ ngày</label>
        <input
          type="date"
          value={f}
          onChange={(e) => setF(e.target.value)}
          className="h-9 w-full rounded-[var(--radius)] border border-border bg-background px-2.5 text-[13px] outline-none focus:border-ring"
        />
      </div>
      <div className="mt-2 flex flex-col gap-2">
        <label className="text-[12px] font-medium text-muted-foreground">Đến ngày</label>
        <input
          type="date"
          value={t}
          onChange={(e) => setT(e.target.value)}
          className="h-9 w-full rounded-[var(--radius)] border border-border bg-background px-2.5 text-[13px] outline-none focus:border-ring"
        />
      </div>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={apply}
          className="flex-1 rounded-[var(--radius)] bg-primary px-3 py-1.5 text-[12.5px] font-medium text-primary-foreground hover:bg-primary/90"
        >
          Áp dụng
        </button>
        <button
          type="button"
          onClick={clear}
          className="rounded-[var(--radius)] border border-border px-3 py-1.5 text-[12.5px] font-medium text-muted-foreground hover:text-foreground"
        >
          Xoá
        </button>
      </div>
    </div>
  );
}

/* ─── Campaign filter dropdown ─── */
function CampaignDropdown({
  value, campaigns, onChange, onClose,
}: {
  value: string;
  campaigns: Array<{ id: string; name: string }>;
  onChange: (v: string) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function handle(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    }
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, [onClose]);

  const allOptions = [
    { id: "", label: "Tất cả" },
    { id: "none", label: "Không có chiến dịch" },
    ...campaigns.map((c) => ({ id: c.id, label: c.name })),
  ];

  return (
    <div
      ref={ref}
      className="absolute z-50 mt-1 min-w-[200px] max-h-[300px] overflow-y-auto rounded-[var(--radius)] border border-border bg-card py-1 shadow-md"
    >
      {allOptions.map((opt) => (
        <button
          key={opt.id}
          type="button"
          onClick={() => { onChange(opt.id); onClose(); }}
          className={cn(
            "flex w-full items-center gap-2 px-3 py-[7px] text-[13px] hover:bg-accent",
            value === opt.id && "font-semibold text-foreground",
          )}
        >
          {value === opt.id && <Check className="h-3.5 w-3.5 text-primary" />}
          {value !== opt.id && <span className="w-3.5" />}
          <span className="truncate">{opt.label}</span>
        </button>
      ))}
    </div>
  );
}

/* ─── Bulk bar ─── */
function BulkBar({
  count, onClear, onBulkDelete, onBulkPause, onBulkArchive, onBulkTag,
}: {
  count: number;
  onClear: () => void;
  onBulkDelete: () => void;
  onBulkPause: () => void;
  onBulkArchive: () => void;
  onBulkTag: (tags: string) => void;
}) {
  const [tagInput, setTagInput] = useState("");
  const [showTagInput, setShowTagInput] = useState(false);

  if (count === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-[10px] rounded-[var(--radius)] border border-primary/35 bg-primary/10 px-[14px] py-[9px] text-[13px]">
        <span className="font-semibold text-primary/80 dark:text-primary">
          {count} đã chọn
        </span>
        <span className="h-[18px] w-px bg-primary/30" />
        <button type="button" onClick={onBulkPause} className="inline-flex items-center gap-1.5 text-foreground hover:text-primary">
          <Pause className="h-[14px] w-[14px]" /><span>Tạm dừng</span>
        </button>
        <button type="button" onClick={onBulkArchive} className="inline-flex items-center gap-1.5 text-foreground hover:text-primary">
          <FolderInput className="h-[14px] w-[14px]" /><span>Lưu trữ</span>
        </button>
        <button type="button" onClick={() => setShowTagInput((v) => !v)} className="inline-flex items-center gap-1.5 text-foreground hover:text-primary">
          <Tag className="h-[14px] w-[14px]" /><span>Gắn tag</span>
        </button>
        <button type="button" className="inline-flex items-center gap-1.5 text-foreground hover:text-primary">
          <Download className="h-[14px] w-[14px]" /><span>Xuất</span>
        </button>
        <span className="flex-1" />
        <button type="button" onClick={onBulkDelete} className="inline-flex items-center gap-1.5 text-destructive hover:text-destructive/80">
          <Trash2 className="h-[14px] w-[14px]" /><span>Xoá</span>
        </button>
        <button type="button" onClick={onClear} className="ml-1 text-muted-foreground hover:text-foreground">
          <X className="h-4 w-4" />
        </button>
      </div>
      {showTagInput && (
        <div className="flex items-center gap-2 rounded-[var(--radius)] border border-border bg-card px-[14px] py-[7px]">
          <input
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            placeholder="Nhập tag, cách nhau bằng dấu phẩy..."
            className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-muted-foreground"
            autoFocus
          />
          <button
            type="button"
            onClick={() => { onBulkTag(tagInput); setTagInput(""); setShowTagInput(false); }}
            disabled={!tagInput.trim()}
            className="text-[12px] font-medium text-primary hover:text-primary/80 disabled:text-muted-foreground"
          >
            Áp dụng
          </button>
        </div>
      )}
    </div>
  );
}

/* ─── BulkProgress ─── */
function BulkProgress({ status, onDismiss }: { status: string | null; onDismiss: () => void }) {
  if (!status) return null;
  const isProcessing = status === "pending" || status === "processing";
  const isFailed = status === "failed";
  const isDone = status === "completed";

  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-[var(--radius)] border px-[14px] py-[9px] text-[13px]",
        isProcessing && "border-primary/30 bg-primary/5",
        isFailed && "border-destructive/40 bg-destructive/10 text-destructive",
        isDone && "border-success/40 bg-success/10 text-success",
      )}
    >
      {isProcessing && (
        <>
          <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-primary border-r-transparent" />
          <span>Đang xử lý hàng loạt…</span>
        </>
      )}
      {isFailed && (
        <>
          <span className="font-semibold">Thất bại</span>
          <span className="text-muted-foreground">Có lỗi xảy ra trong quá trình xử lý.</span>
        </>
      )}
      {isDone && (
        <>
          <Check className="h-4 w-4" />
          <span className="font-semibold">Hoàn thành</span>
        </>
      )}
      {(isDone || isFailed) && (
        <button type="button" onClick={onDismiss} className="ml-auto text-muted-foreground hover:text-foreground">
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

/* ─── Grid card ─── */
function QrGridCard({ qr, workspaceId }: { qr: PublicQr; workspaceId: string }) {
  return (
    <Link href={`/workspaces/${workspaceId}/qr/${qr.id}`} className="block">
      <div className="overflow-hidden rounded-[var(--radius)] border border-border bg-card transition-all hover:border-ring hover:shadow-[0_4px_14px_oklch(0_0_0/.08)]">
        <div className="relative grid place-items-center bg-secondary p-5">
          <span className="absolute left-[10px] top-[10px]">
            <Badge variant="outline" className={cn("text-[10.5px] font-medium", STATUS_CLS[qr.status])}>
              {STATUS_LABEL[qr.status] ?? qr.status}
            </Badge>
          </span>
          <span className="absolute right-[10px] top-[10px]">
            <Badge variant="secondary" className="text-[10.5px]">{qr.type}</Badge>
          </span>
          <span className="grid h-[72px] w-[72px] place-items-center rounded-[8px] border border-border bg-card">
            <QrCode className="h-[32px] w-[32px] text-muted-foreground/60" />
          </span>
        </div>
        <div className="p-[13px] pb-[14px]">
          <div className="truncate text-[13.5px] font-semibold">{qr.name}</div>
          <div className="mt-[3px] flex items-center gap-1 font-mono text-[11.5px] text-muted-foreground">
            <Link2 className="h-[11px] w-[11px]" />
            {qr.slug ? `qrs.io/${qr.slug}` : "—"}
          </div>
          <div className="mt-[11px] flex items-center justify-between">
            <span className="text-[12px] text-muted-foreground">
              Lượt quét · <b className="font-mono text-[13px] text-foreground">{qr.scanCount ?? 0}</b>
            </span>
            <Eye className="h-[15px] w-[15px] text-muted-foreground" />
          </div>
        </div>
      </div>
    </Link>
  );
}

/* ─── Main client component ─── */
export default function QrListClient({
  workspaceId,
  items,
  total,
  page,
  pageSize,
  canWrite,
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
  items: PublicQr[];
  total: number;
  page: number;
  pageSize: number;
  canWrite: boolean;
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
  const [isPending, startTransition] = useTransition();

  const [view, setView] = useState<"table" | "grid">("table");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [searchVal, setSearchVal] = useState(currentSearch);
  const [showTypeDrop, setShowTypeDrop] = useState(false);
  const [showTagDrop, setShowTagDrop] = useState(false);
  const [showDateDrop, setShowDateDrop] = useState(false);
  const [showStatusDrop, setShowStatusDrop] = useState(false);
  const [showCampaignDrop, setShowCampaignDrop] = useState(false);
  const [showFolderDrop, setShowFolderDrop] = useState(false);
  const [showSortDrop, setShowSortDrop] = useState(false);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function pushParams(overrides: Record<string, string>) {
    const p = new URLSearchParams();
    const merged = {
      search: currentSearch,
      type: currentType,
      status: currentStatus,
      campaignId: currentCampaignId,
      folderId: currentFolderId,
      tag: currentTag,
      dateFrom: dateFrom,
      dateTo: dateTo,
      sort: currentSort,
      order: currentOrder,
      page: String(page),
      ...overrides,
    };
    for (const [k, v] of Object.entries(merged)) {
      if (v && v !== "1" || k === "page") {
        if (v) p.set(k, v);
      }
    }
    startTransition(() => router.push(`${pathname}?${p.toString()}`));
  }

  function handleSearch(val: string) {
    setSearchVal(val);
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => {
      pushParams({ search: val, page: "1" });
    }, 350);
  }

  function handleType(s: string) {
    pushParams({ type: s, page: "1" });
  }

  function handleStatus(s: string) {
    pushParams({ status: s, page: "1" });
  }

  function handleCampaign(c: string) {
    pushParams({ campaignId: c, page: "1" });
  }

  function handleFolder(f: string) {
    pushParams({ folderId: f, page: "1" });
  }

  function handleTag(t: string) {
    pushParams({ tag: t, page: "1" });
  }

  function handleDateRange(from: string, to: string) {
    const p: Record<string, string> = { page: "1" };
    if (from) p.dateFrom = from;
    if (to) p.dateTo = to;
    if (!from) p.dateFrom = "";
    if (!to) p.dateTo = "";
    pushParams(p);
  }

  function handleSort(sort: string, order: string) {
    pushParams({ sort, order, page: "1" });
  }

  function handlePage(p: number) {
    pushParams({ page: String(p) });
  }

  function toggleRow(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function toggleAll() {
    if (selected.size === items.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(items.map((q) => q.id)));
    }
  }

  const [bulkJobId, setBulkJobId] = useState<string | null>(null);
  const [bulkStatus, setBulkStatus] = useState<string | null>(null);

  async function runBulkAction(action: string, tags?: string[]) {
    const ids = [...selected];
    if (ids.length === 0) return;
    if (action === "delete" && !confirm(`Xoá ${ids.length} mã QR?`)) return;

    setBulkJobId(null);
    setBulkStatus("processing");

    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/bulk`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ type: action, qrIds: ids, tags }),
      });
      const data = await res.json();
      if (data.job) {
        setBulkJobId(data.job.id);
        setBulkStatus(data.job.status);
        if (data.job.status === "completed" || data.job.status === "failed") {
          setSelected(new Set());
          setTimeout(() => { setBulkJobId(null); setBulkStatus(null); }, 2000);
          startTransition(() => router.refresh());
          return;
        }
        // Poll if still processing
        pollJob(data.job.id);
      }
    } catch {
      setBulkStatus("failed");
      setTimeout(() => setBulkStatus(null), 3000);
    }
  }

  async function pollJob(jobId: string) {
    const maxAttempts = 30;
    for (let i = 0; i < maxAttempts; i++) {
      await new Promise((r) => setTimeout(r, 500));
      try {
        const res = await fetch(`/api/workspaces/${workspaceId}/bulk/${jobId}`);
        const data = await res.json();
        if (data.job) {
          setBulkStatus(data.job.status);
          if (data.job.status === "completed" || data.job.status === "failed") {
            setSelected(new Set());
            setTimeout(() => { setBulkJobId(null); setBulkStatus(null); }, 3000);
            startTransition(() => router.refresh());
            return;
          }
        }
      } catch {
        break;
      }
    }
    setBulkStatus(null);
    setBulkJobId(null);
  }

  const bulkDelete = () => runBulkAction("delete");
  const bulkPause = () => runBulkAction("pause");
  const bulkArchive = () => runBulkAction("archive");

  const sortLabel = SORT_OPTIONS.find(
    (o) => o.sort === currentSort && o.order === currentOrder,
  )?.label ?? "Mới nhất";

  return (
    <div className={cn("flex flex-col gap-3", isPending && "opacity-70 pointer-events-none")}>
      {/* toolbar */}
      <div className="flex flex-wrap items-center gap-[10px]">
        {/* search */}
        <div className="flex h-[34px] max-w-[280px] min-w-[180px] flex-1 items-center gap-2 rounded-[var(--radius)] border border-input bg-card px-[11px]">
          <Search className="h-[15px] w-[15px] shrink-0 text-muted-foreground" />
          <input
            value={searchVal}
            onChange={(e) => handleSearch(e.target.value)}
            placeholder="Tìm theo tên, link, ID…"
            className="min-w-0 flex-1 bg-transparent text-[13px] text-foreground outline-none placeholder:text-muted-foreground"
          />
          {searchVal && (
            <button type="button" onClick={() => handleSearch("")}>
              <X className="h-3.5 w-3.5 text-muted-foreground hover:text-foreground" />
            </button>
          )}
        </div>

        {/* filter chips */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <FilterBtn
              icon={CircleDot}
              label="Trạng thái"
              active={!!currentStatus}
              count={currentStatus ? 1 : 0}
              onClick={() => { setShowStatusDrop((v) => !v); setShowTypeDrop(false); setShowCampaignDrop(false); setShowSortDrop(false); }}
            />
            {showStatusDrop && (
              <StatusDropdown
                value={currentStatus}
                onChange={handleStatus}
                onClose={() => setShowStatusDrop(false)}
              />
            )}
          </div>
          <div className="relative">
            <FilterBtn
              icon={Folder}
              label="Chiến dịch"
              active={!!currentCampaignId}
              count={currentCampaignId ? 1 : 0}
              onClick={() => { setShowCampaignDrop((v) => !v); setShowStatusDrop(false); setShowSortDrop(false); }}
            />
            {showCampaignDrop && (
              <CampaignDropdown
                value={currentCampaignId}
                campaigns={campaigns}
                onChange={handleCampaign}
                onClose={() => setShowCampaignDrop(false)}
              />
            )}
          </div>
          <div className="relative">
            <FilterBtn
              icon={Folder}
              label="Thư mục"
              active={!!currentFolderId}
              count={currentFolderId ? 1 : 0}
              onClick={() => { setShowFolderDrop((v) => !v); setShowTypeDrop(false); setShowTagDrop(false); setShowDateDrop(false); setShowStatusDrop(false); setShowCampaignDrop(false); setShowSortDrop(false); }}
            />
            {showFolderDrop && (
              <FolderDropdown
                value={currentFolderId}
                folders={folders}
                onChange={handleFolder}
                onClose={() => setShowFolderDrop(false)}
              />
            )}
          </div>
          <div className="relative">
            <FilterBtn
              icon={Shapes}
              label="Loại"
              active={!!currentType}
              count={currentType ? 1 : 0}
              onClick={() => { setShowTypeDrop((v) => !v); setShowTagDrop(false); setShowDateDrop(false); setShowFolderDrop(false); setShowStatusDrop(false); setShowCampaignDrop(false); setShowSortDrop(false); }}
            />
            {showTypeDrop && (
              <TypeDropdown
                value={currentType}
                onChange={handleType}
                onClose={() => setShowTypeDrop(false)}
              />
            )}
          </div>
          <div className="relative">
            <FilterBtn
              icon={Tag}
              label="Tags"
              active={!!currentTag}
              count={currentTag ? 1 : 0}
              onClick={() => { setShowTagDrop((v) => !v); setShowTypeDrop(false); setShowStatusDrop(false); setShowCampaignDrop(false); setShowSortDrop(false); }}
            />
            {showTagDrop && (
              <TagsDropdown
                value={currentTag}
                tags={tags}
                onChange={handleTag}
                onClose={() => setShowTagDrop(false)}
              />
            )}
          </div>
          <div className="relative">
            <FilterBtn
              icon={Calendar}
              label="Khoảng ngày"
              active={!!(dateFrom || dateTo)}
              count={(dateFrom || dateTo) ? 1 : 0}
              onClick={() => { setShowDateDrop((v) => !v); setShowTypeDrop(false); setShowTagDrop(false); setShowStatusDrop(false); setShowCampaignDrop(false); setShowSortDrop(false); }}
            />
            {showDateDrop && (
              <DateRangeDropdown
                dateFrom={dateFrom}
                dateTo={dateTo}
                onChange={handleDateRange}
                onClose={() => setShowDateDrop(false)}
              />
            )}
          </div>
        </div>

        <div className="flex-1" />

        {/* sort */}
        <div className="relative">
          <FilterBtn
            icon={ArrowDownNarrowWide}
            label={sortLabel}
            onClick={() => { setShowSortDrop((v) => !v); setShowStatusDrop(false); }}
          />
          {showSortDrop && (
            <SortDropdown
              sort={currentSort}
              order={currentOrder}
              onChange={handleSort}
              onClose={() => setShowSortDrop(false)}
            />
          )}
        </div>

        {/* view toggle */}
        <div className="flex rounded-[var(--radius)] border border-border bg-secondary p-0.5">
          {(["table", "grid"] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setView(v)}
              className={cn(
                "flex h-7 items-center gap-1.5 rounded-[calc(var(--radius)-2px)] px-2.5 text-[12.5px] font-medium text-muted-foreground transition-colors",
                view === v && "bg-card font-semibold text-foreground shadow-sm",
              )}
            >
              {v === "table" ? <List className="h-3.5 w-3.5" /> : <LayoutGrid className="h-3.5 w-3.5" />}
              {v === "table" ? "Bảng" : "Lưới"}
            </button>
          ))}
        </div>
      </div>

      {/* bulk bar */}
      <BulkBar
        count={selected.size}
        onClear={() => setSelected(new Set())}
        onBulkDelete={bulkDelete}
        onBulkPause={bulkPause}
        onBulkArchive={bulkArchive}
        onBulkTag={(tags) => runBulkAction("tag", tags.split(",").map((t) => t.trim()).filter(Boolean))}
      />
      <BulkProgress status={bulkStatus} onDismiss={() => { setBulkJobId(null); setBulkStatus(null); }} />

      {/* TABLE VIEW */}
      {view === "table" && (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[42px] pl-4">
                    {canWrite && (
                      <Ckbox
                        checked={selected.size === items.length && items.length > 0}
                        onChange={toggleAll}
                      />
                    )}
                  </TableHead>
                  <TableHead>QR</TableHead>
                  <TableHead>Loại</TableHead>
                  <TableHead>Short link</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead className="text-right">Lượt quét</TableHead>
                  <TableHead>Hết hạn</TableHead>
                  <TableHead className="w-[80px]" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((q) => {
                  const on = selected.has(q.id);
                  return (
                    <TableRow key={q.id} className={cn(on && "bg-primary/8")}>
                      <TableCell className="pl-4">
                        {canWrite && <Ckbox checked={on} onChange={() => toggleRow(q.id)} />}
                      </TableCell>
                      <TableCell>
                        <Link
                          href={`/workspaces/${workspaceId}/qr/${q.id}`}
                          className="flex items-center gap-[11px] hover:underline"
                        >
                          <QrThumb />
                          <div>
                            <div className="whitespace-nowrap font-medium">{q.name}</div>
                            <div className="font-mono text-[11px] text-muted-foreground">
                              #{q.id.slice(0, 8).toUpperCase()}
                            </div>
                          </div>
                        </Link>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="text-[11.5px]">{q.type}</Badge>
                      </TableCell>
                      <TableCell>
                        {q.slug ? (
                          <span className="inline-flex items-center gap-[5px] font-mono text-[12px] text-muted-foreground">
                            <Link2 className="h-3 w-3" />
                            qrs.io/{q.slug}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={cn("font-medium text-[11.5px]", STATUS_CLS[q.status])}>
                          {STATUS_LABEL[q.status] ?? q.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <b className="font-mono font-semibold">{q.scanCount ?? 0}</b>
                      </TableCell>
                      <TableCell className="font-mono text-[12px] text-muted-foreground">
                        {fmtDate(q.expiresAt)}
                      </TableCell>
                      <TableCell className="pr-4 text-right">
                        <div className="flex items-center justify-end gap-2 text-muted-foreground">
                          <Link href={`/workspaces/${workspaceId}/qr/${q.id}`}>
                            <Eye className="h-[15px] w-[15px] hover:text-foreground" />
                          </Link>
                          <MoreHorizontal className="h-[15px] w-[15px] cursor-pointer hover:text-foreground" />
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
                {items.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={8} className="py-10 text-center text-muted-foreground">
                      {currentSearch || currentStatus
                        ? "Không có kết quả phù hợp."
                        : "Chưa có mã QR nào. Tạo mã đầu tiên!"}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
            <Pagination page={page} total={total} pageSize={pageSize} onPage={handlePage} />
          </CardContent>
        </Card>
      )}

      {/* GRID VIEW */}
      {view === "grid" && (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-4">
            {items.map((q) => (
              <QrGridCard key={q.id} qr={q} workspaceId={workspaceId} />
            ))}
            {items.length === 0 && (
              <p className="col-span-full py-10 text-center text-muted-foreground">
                Không có kết quả phù hợp.
              </p>
            )}
          </div>
          <Pagination page={page} total={total} pageSize={pageSize} onPage={handlePage} />
        </div>
      )}
    </div>
  );
}
