"use client";

import { useState, useTransition, useRef, useEffect } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import {
  Search, List, LayoutGrid, Shapes, CircleDot, Folder,
  Tag, Calendar, ArrowDownNarrowWide, Check, Link2, Eye,
  MoreHorizontal, Trash2, Pause, Download, FolderInput,
  ChevronLeft, ChevronRight, QrCode, X, FolderPlus, Archive, Plus, Megaphone,
} from "lucide-react";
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
const STATUS_OPTIONS = ["", "active", "paused", "expired", "draft", "archived"] as const;
const STATUS_FILTER_LABEL: Record<string, string> = {
  "": "Tất cả", active: "Đang chạy", paused: "Tạm dừng",
  expired: "Hết hạn", draft: "Nháp",
  archived: "Lưu trữ",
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
    if (!name.trim()) return;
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
    <div id="create-folder" className="relative">
      <Button type="button" variant="outline" size="sm" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
        <FolderPlus className="h-4 w-4" />
        {tx("Tạo thư mục")}
      </Button>
      {open && (
        <form onSubmit={createFolder} className="absolute right-0 z-50 mt-2 w-72 rounded-[var(--radius)] border border-border bg-card p-3 shadow-lg">
          <label htmlFor="new-folder-name" className="text-[12px] font-medium text-muted-foreground">{tx("Tên thư mục")}</label>
          <input
            id="new-folder-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="mt-1.5 h-9 w-full rounded-[var(--radius)] border border-border bg-background px-2.5 text-[13px] outline-none focus:border-ring"
            placeholder={tx("Ví dụ: Chiến dịch tháng 7")}
            maxLength={255}
            autoFocus
          />
          {error && <p className="mt-2 text-[12px] text-destructive">{error}</p>}
          <div className="mt-3 flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>{tx("Huỷ")}</Button>
            <Button type="submit" size="sm" disabled={busy || !name.trim()}>{busy ? tx("Đang tạo…") : tx("Tạo")}</Button>
          </div>
        </form>
      )}
    </div>
  );
}

function EmptyAssignmentItems({ kind, workspaceId }: { kind: AssignmentKind; workspaceId: string }) {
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
            window.location.assign(`/workspaces/${workspaceId}/campaigns/new`);
            return;
          }
          const button = document.querySelector<HTMLElement>("#create-folder button");
          button?.click();
          button?.scrollIntoView({ behavior: "smooth", block: "center" });
          button?.focus();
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
      <DropdownMenuSubContent>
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
    <DropdownMenu>
      <DropdownMenuTrigger className="inline-flex items-center gap-1.5 text-foreground outline-none hover:text-primary">
        {kind === "folder" ? <FolderInput className="h-[14px] w-[14px]" /> : <Megaphone className="h-[14px] w-[14px]" />}
        <span>{label}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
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
    <div className="flex items-center justify-between border-t px-4 py-3">
      <span className="text-[12.5px] text-muted-foreground">
        {dashboardText(locale, "Hiển thị {from}–{to} / {total}", { from: Math.min((page - 1) * pageSize + 1, total), to: Math.min(page * pageSize, total), total })}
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
  const locale = useOptionalLocale();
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
          {dashboardText(locale, STATUS_FILTER_LABEL[s] ?? s)}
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
  const locale = useOptionalLocale();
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
            {dashboardText(locale, o.label)}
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
  const locale = useOptionalLocale();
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
          <span>{dashboardText(locale, opt.label)}</span>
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
  const locale = useOptionalLocale();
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
        <span>{dashboardText(locale, "Tất cả")}</span>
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
        <span className="text-muted-foreground">{dashboardText(locale, "Không có thư mục")}</span>
      </button>
      {folders.length === 0 && (
        <div className="px-3 py-2 text-[12px] text-muted-foreground">{dashboardText(locale, "Chưa có thư mục")}</div>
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
  const locale = useOptionalLocale();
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
        <span>{dashboardText(locale, "Tất cả")}</span>
      </button>
      {tags.length === 0 && (
        <div className="px-3 py-2 text-[12px] text-muted-foreground">{dashboardText(locale, "Chưa có tag nào")}</div>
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
  const locale = useOptionalLocale();
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    function handle(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    }
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, [onClose]);

  function apply(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    onChange(String(form.get("dateFrom") ?? ""), String(form.get("dateTo") ?? ""));
    onClose();
  }

  function clear() {
    onChange("", "");
    onClose();
  }

  return (
    <form
      ref={ref}
      onSubmit={apply}
      className="absolute z-50 mt-1 min-w-[230px] rounded-[var(--radius)] border border-border bg-card p-3 shadow-md"
    >
      <div className="flex flex-col gap-2">
        <label htmlFor="qr-date-from" className="text-[12px] font-medium text-muted-foreground">{dashboardText(locale, "Từ ngày")}</label>
        <input
          id="qr-date-from"
          name="dateFrom"
          type="date"
          defaultValue={dateFrom}
          className="h-9 w-full rounded-[var(--radius)] border border-border bg-background px-2.5 text-[13px] outline-none focus:border-ring"
        />
      </div>
      <div className="mt-2 flex flex-col gap-2">
        <label htmlFor="qr-date-to" className="text-[12px] font-medium text-muted-foreground">{dashboardText(locale, "Đến ngày")}</label>
        <input
          id="qr-date-to"
          name="dateTo"
          type="date"
          defaultValue={dateTo}
          className="h-9 w-full rounded-[var(--radius)] border border-border bg-background px-2.5 text-[13px] outline-none focus:border-ring"
        />
      </div>
      <div className="mt-3 flex gap-2">
        <button
          type="submit"
          className="flex-1 rounded-[var(--radius)] bg-primary px-3 py-1.5 text-[12.5px] font-medium text-primary-foreground hover:bg-primary/90"
        >
          {dashboardText(locale, "Áp dụng")}
        </button>
        <button
          type="button"
          onClick={clear}
          className="rounded-[var(--radius)] border border-border px-3 py-1.5 text-[12.5px] font-medium text-muted-foreground hover:text-foreground"
        >
          {dashboardText(locale, "Xoá")}
        </button>
      </div>
    </form>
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
  const locale = useOptionalLocale();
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
          <span className="truncate">{dashboardText(locale, opt.label)}</span>
        </button>
      ))}
    </div>
  );
}

/* ─── Bulk bar ─── */
export function BulkBar({
  selectedQrs, workspaceId, folders, campaigns,
  onClear, onBulkDelete, onBulkPause, onBulkArchive, onBulkTag, onAssign,
}: {
  selectedQrs: PublicQr[];
  workspaceId: string;
  folders: AssignmentTarget[];
  campaigns: AssignmentTarget[];
  onClear: () => void;
  onBulkDelete: () => void;
  onBulkPause: () => void;
  onBulkArchive: () => void;
  onBulkTag: (tags: string) => void;
  onAssign: (kind: AssignmentKind, targetId: string) => void;
}) {
  const locale = useOptionalLocale();
  const [tagInput, setTagInput] = useState("");
  const [showTagInput, setShowTagInput] = useState(false);
  const count = selectedQrs.length;

  if (count === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-[10px] rounded-[var(--radius)] border border-primary/35 bg-primary/10 px-[14px] py-[9px] text-[13px]">
        <span className="font-semibold text-primary/80 dark:text-primary">
          {dashboardText(locale, "{count} đã chọn", { count })}
        </span>
        <span className="h-[18px] w-px bg-primary/30" />
        <button type="button" onClick={onBulkPause} className="inline-flex items-center gap-1.5 text-foreground hover:text-primary">
          <Pause className="h-[14px] w-[14px]" /><span>{dashboardText(locale, "Tạm dừng")}</span>
        </button>
        <button type="button" onClick={onBulkArchive} className="inline-flex items-center gap-1.5 text-foreground hover:text-primary">
          <FolderInput className="h-[14px] w-[14px]" /><span>{dashboardText(locale, "Lưu trữ")}</span>
        </button>
        <button type="button" onClick={() => setShowTagInput((v) => !v)} className="inline-flex items-center gap-1.5 text-foreground hover:text-primary">
          <Tag className="h-[14px] w-[14px]" /><span>{dashboardText(locale, "Gắn tag")}</span>
        </button>
        <AssignmentDropdown kind="folder" targets={folders} workspaceId={workspaceId} onAssign={(targetId) => onAssign("folder", targetId)} />
        <AssignmentDropdown kind="campaign" targets={campaigns} workspaceId={workspaceId} onAssign={(targetId) => onAssign("campaign", targetId)} />
        <button type="button" className="inline-flex items-center gap-1.5 text-foreground hover:text-primary">
          <Download className="h-[14px] w-[14px]" /><span>{dashboardText(locale, "Xuất")}</span>
        </button>
        <span className="flex-1" />
        <button type="button" onClick={onBulkDelete} className="inline-flex items-center gap-1.5 text-destructive hover:text-destructive/80">
          <Trash2 className="h-[14px] w-[14px]" /><span>{dashboardText(locale, "Xoá")}</span>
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
            placeholder={dashboardText(locale, "Nhập tag, cách nhau bằng dấu phẩy...")}
            className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-muted-foreground"
            autoFocus
          />
          <button
            type="button"
            onClick={() => { onBulkTag(tagInput); setTagInput(""); setShowTagInput(false); }}
            disabled={!tagInput.trim()}
            className="text-[12px] font-medium text-primary hover:text-primary/80 disabled:text-muted-foreground"
          >
            {dashboardText(locale, "Áp dụng")}
          </button>
        </div>
      )}
    </div>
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
        <button type="button" onClick={onDismiss} className="ml-auto text-muted-foreground hover:text-foreground">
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
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="grid h-8 w-8 place-items-center rounded-md text-muted-foreground outline-none hover:bg-accent hover:text-foreground"
        aria-label={`${dashboardText(locale, "Mở menu")} ${qr.name}`}
      >
        <MoreHorizontal className="h-4 w-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={6}>
        <DropdownMenuItem onClick={() => window.location.assign(`/workspaces/${workspaceId}/qr/${qr.id}`)}>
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
  onAssign = () => {},
}: {
  qr: PublicQr;
  workspaceId: string;
  redirectBaseUrl: string;
  canWrite: boolean;
  folders?: AssignmentTarget[];
  campaigns?: AssignmentTarget[];
  onAction: (action: "archive" | "delete", qr: PublicQr) => void;
  onAssign?: (kind: AssignmentKind, targetId: string, qr: PublicQr) => void;
}) {
  const locale = useOptionalLocale();
  return (
    <div className="overflow-hidden rounded-[var(--radius)] border border-border bg-card transition-all hover:border-ring hover:shadow-[0_4px_14px_oklch(0_0_0/.08)]">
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
            {qr.slug ? `${redirectBaseUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")}/${qr.slug}` : "—"}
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
      if (next.has(id)) next.delete(id);
      else next.add(id);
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

  const [bulkStatus, setBulkStatus] = useState<string | null>(null);

  async function runBulkAction(action: string, tags?: string[], itemIds?: string[], targetId?: string) {
    const ids = itemIds ?? [...selected];
    if (ids.length === 0) return;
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
      setTimeout(() => setBulkStatus(null), 2000);
      startTransition(() => router.refresh());
    } catch {
      setBulkStatus("failed");
      setTimeout(() => setBulkStatus(null), 3000);
    }
  }

  function handleItemAction(action: "archive" | "delete", qr: PublicQr) {
    void runBulkAction(action, undefined, [qr.id]);
  }

  function assignQrs(kind: AssignmentKind, targetId: string, itemIds?: string[]) {
    const ids = itemIds ?? [...selected];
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

  const bulkDelete = () => runBulkAction("delete");
  const bulkPause = () => runBulkAction("pause");
  const bulkArchive = () => runBulkAction("archive");

  const sortLabel = SORT_OPTIONS.find(
    (o) => o.sort === currentSort && o.order === currentOrder,
  )?.label ?? tx("Mới nhất");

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
            placeholder={tx("Tìm theo tên, link, ID…")}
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
              label={tx("Trạng thái")}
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
              label={tx("Chiến dịch")}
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
              label={tx("Thư mục")}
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
              label={tx("Loại")}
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
              label={tx("Tags")}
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
              label={tx("Khoảng ngày")}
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
            label={tx(sortLabel)}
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
              {tx(v === "table" ? "Bảng" : "Lưới")}
            </button>
          ))}
        </div>
      </div>

      {/* bulk bar */}
      <BulkBar
        selectedQrs={items.filter((qr) => selected.has(qr.id))}
        workspaceId={workspaceId}
        folders={folders}
        campaigns={campaigns}
        onClear={() => setSelected(new Set())}
        onBulkDelete={bulkDelete}
        onBulkPause={bulkPause}
        onBulkArchive={bulkArchive}
        onBulkTag={(tags) => runBulkAction("tag", tags.split(",").map((t) => t.trim()).filter(Boolean))}
        onAssign={assignQrs}
      />
      <BulkProgress status={bulkStatus} onDismiss={() => setBulkStatus(null)} />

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
                  <TableHead>{tx("QR")}</TableHead>
                  <TableHead>{tx("Loại")}</TableHead>
                  <TableHead>{tx("Short link")}</TableHead>
                  <TableHead>{tx("Trạng thái")}</TableHead>
                  <TableHead className="text-right">{tx("Lượt quét")}</TableHead>
                  <TableHead>{tx("Hết hạn")}</TableHead>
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
                            {redirectBaseUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")}/{q.slug}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={cn("font-medium text-[11.5px]", STATUS_CLS[q.status])}>
                          {tx(STATUS_LABEL[q.status] ?? q.status)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <b className="font-mono font-semibold">{q.scanCount ?? 0}</b>
                      </TableCell>
                      <TableCell className="font-mono text-[12px] text-muted-foreground">
                        {fmtDate(q.expiresAt, locale)}
                      </TableCell>
                      <TableCell className="pr-4 text-right">
                        <div className="flex items-center justify-end gap-2 text-muted-foreground">
                          <Link href={`/workspaces/${workspaceId}/qr/${q.id}`}>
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
                      {currentSearch || currentStatus ? (
                        tx("Không có kết quả phù hợp.")
                      ) : (
                        <div className="flex flex-col items-center gap-2">
                          <p>{tx("Chưa có mã QR nào. Tạo mã đầu tiên!")}</p>
                          {canWrite && (
                            <Link
                              href={`/workspaces/${workspaceId}/qr/new`}
                              className={cn(buttonVariants({ size: "sm" }))}
                            >
                              <Plus className="h-4 w-4" />
                              {tx("Tạo mã QR đầu tiên")}
                            </Link>
                          )}
                        </div>
                      )}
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
              <QrGridCard
                key={q.id}
                qr={q}
                workspaceId={workspaceId}
                redirectBaseUrl={redirectBaseUrl}
                canWrite={canWrite}
                folders={folders}
                campaigns={campaigns}
                onAction={handleItemAction}
                onAssign={handleItemAssignment}
              />
            ))}
            {items.length === 0 && (
              <p className="col-span-full py-10 text-center text-muted-foreground">
                {tx("Không có kết quả phù hợp.")}
              </p>
            )}
          </div>
          <Pagination page={page} total={total} pageSize={pageSize} onPage={handlePage} />
        </div>
      )}
    </div>
  );
}
