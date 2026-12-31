"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Check, Copy, CopyPlus, Download, MoreHorizontal, Pencil, Plus, ScanBarcode, Search, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { BARCODE_FORMATS, isBarcodeFormat, barcodeFormat } from "@/lib/barcode-data";
import { barcodeBlob, barcodeFileName, saveBlob, type BarcodeExportFormat } from "@/lib/barcode-export";
import { savedBarcodeDesign, type SavedBarcode } from "@/lib/barcode-record";
import { cn } from "@/lib/utils";

const BarcodeThumb = dynamic(() => import("./barcode-thumb"), { ssr: false });

type Item = SavedBarcode & { createdLabel: string };
type Props = {
  workspaceId: string;
  items: Item[];
  total: number;
  page: number;
  pages: number;
  search: string;
  format: string;
  canWrite: boolean;
};

export default function BarcodeListClient({ workspaceId, items, total, page, pages, search, format, canWrite }: Props) {
  const t = useTranslations("Barcode");
  const router = useRouter();
  const [loading, startTransition] = useTransition();
  const [term, setTerm] = useState(search);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");
  const timer = useRef(0);
  const base = `/workspaces/${workspaceId}/barcodes`;
  const filtered = Boolean(search || format);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const href = (patch: { search?: string; format?: string; page?: number }) => {
    const next = { search, format, page: 1, ...patch };
    const query = new URLSearchParams();
    if (next.search.trim()) query.set("search", next.search.trim());
    if (next.format) query.set("format", next.format);
    if (next.page > 1) query.set("page", String(next.page));
    return query.size ? `${base}?${query}` : base;
  };
  const go = (patch: Parameters<typeof href>[0]) => startTransition(() => router.replace(href(patch), { scroll: false }));

  async function remove(item: Item) {
    if (!confirm(t("library.confirmDelete", { name: item.name }))) return;
    setError("");
    try {
      const response = await fetch(`/api/workspaces/${workspaceId}/barcodes/${item.id}`, { method: "DELETE" });
      // 404: đồng nghiệp vừa xoá trước, kết quả vẫn đúng ý người dùng.
      if (!response.ok && response.status !== 404) throw new Error("delete_failed");
      if (items.length === 1 && page > 1) go({ page: page - 1 });
      else startTransition(() => router.refresh());
    } catch { setError(t("library.deleteFailed")); }
  }

  async function download(item: Item, exportFormat: BarcodeExportFormat) {
    setError("");
    try {
      const { createBarcodeSvg } = await import("@/lib/barcode");
      const design = savedBarcodeDesign(item);
      saveBlob(await barcodeBlob(createBarcodeSvg(design), design, exportFormat, 1200), barcodeFileName(item.name, exportFormat));
    } catch { setError(t("export.failed")); }
  }

  async function copy(item: Item) {
    try {
      await navigator.clipboard.writeText(item.value);
      setCopied(item.id);
      window.setTimeout(() => setCopied(""), 1500);
    } catch { /* Trình duyệt chặn: giá trị vẫn hiện sẵn để chọn và sao chép tay. */ }
  }

  if (!total && !filtered) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-16 text-center">
        <ScanBarcode className="size-8 text-muted-foreground" aria-hidden="true" />
        <h2 className="text-base font-semibold">{t("library.emptyTitle")}</h2>
        <p className="max-w-[46ch] text-sm text-muted-foreground">{t("library.emptyBody")}</p>
        {canWrite && <Link href={`${base}/new`} className={cn(buttonVariants(), "mt-1")}><Plus className="size-4" aria-hidden="true" />{t("form.create")}</Link>}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4" data-testid="barcode-library">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-52 flex-1 sm:max-w-80">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input type="search" value={term} maxLength={120} className="h-9 pl-8" aria-label={t("library.search")} placeholder={`${t("library.search")}…`}
            onChange={(event) => {
              const value = event.target.value;
              setTerm(value);
              window.clearTimeout(timer.current);
              timer.current = window.setTimeout(() => go({ search: value }), 350);
            }} />
        </div>
        <select value={format} aria-label={t("type")} onChange={(event) => go({ search: term, format: event.target.value })}
          className="h-9 rounded-lg border border-input bg-background px-2.5 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30">
          <option value="">{t("library.allTypes")}</option>
          {BARCODE_FORMATS.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </select>
        <span role="status" className="ml-auto text-[13px] text-muted-foreground">{t("library.total", { count: total })}</span>
      </div>

      {error && <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-[13px] text-destructive-contrast">{error}</p>}

      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border px-6 py-12 text-center text-sm text-muted-foreground">
          {t("library.noResults")}
          <Button variant="outline" size="sm" onClick={() => { setTerm(""); go({ search: "", format: "" }); }}>{t("library.clearFilters")}</Button>
        </div>
      ) : (
        <ul className={cn("divide-y overflow-hidden rounded-xl border bg-card transition-opacity", loading && "opacity-60")} aria-busy={loading}>
          {items.map((item) => (
            <li key={item.id} className="grid grid-cols-[76px_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-3 md:grid-cols-[96px_minmax(0,1.3fr)_110px_minmax(0,1.2fr)_90px_auto] max-sm:gap-x-3 max-sm:px-3">
              <span className="flex h-12 items-center justify-center overflow-hidden rounded-md border bg-white p-1 text-black max-md:row-span-2"><BarcodeThumb item={item} /></span>
              <Link href={`${base}/${item.id}`} className="min-w-0 truncate text-sm font-semibold underline-offset-4 hover:underline max-md:col-start-2 max-md:row-start-1">{item.name}</Link>
              <span className="max-md:hidden"><Badge variant="secondary">{isBarcodeFormat(item.format) ? barcodeFormat(item.format).label : item.format}</Badge></span>
              <span className="flex min-w-0 items-center gap-1 max-md:col-start-2 max-md:row-start-2">
                <span className="mono min-w-0 truncate text-[13px] text-muted-foreground" title={item.value}>
                  <span className="mr-1.5 font-sans text-xs font-medium text-foreground md:hidden">{isBarcodeFormat(item.format) ? barcodeFormat(item.format).label : item.format}</span>{item.value}
                </span>
                <Button variant="ghost" size="icon-sm" className="shrink-0 text-muted-foreground" aria-label={t("library.copyValue", { value: item.value })} onClick={() => void copy(item)}>
                  {copied === item.id ? <Check className="text-primary-contrast" /> : <Copy />}
                </Button>
              </span>
              <span className="text-[13px] tabular-nums text-muted-foreground max-md:hidden">{item.createdLabel}</span>
              <span className="max-md:col-start-3 max-md:row-span-2 max-md:row-start-1">
                <DropdownMenu>
                  <DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label={t("library.actions", { name: item.name })} />}><MoreHorizontal /></DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="min-w-44">
                    <DropdownMenuItem onClick={() => router.push(`${base}/${item.id}`)}>{canWrite ? <Pencil /> : <ScanBarcode />}{t(canWrite ? "library.edit" : "library.open")}</DropdownMenuItem>
                    {canWrite && <DropdownMenuItem onClick={() => router.push(`${base}/new?from=${item.id}`)}><CopyPlus />{t("library.duplicate")}</DropdownMenuItem>}
                    <DropdownMenuSeparator />
                    {(["png", "svg", "pdf"] as const).map((type) => <DropdownMenuItem key={type} onClick={() => void download(item, type)}><Download />{t("library.download", { format: type.toUpperCase() })}</DropdownMenuItem>)}
                    {canWrite && <><DropdownMenuSeparator /><DropdownMenuItem variant="destructive" onClick={() => void remove(item)}><Trash2 />{t("library.delete")}</DropdownMenuItem></>}
                  </DropdownMenuContent>
                </DropdownMenu>
              </span>
            </li>
          ))}
        </ul>
      )}

      {pages > 1 && (
        <nav className="flex items-center justify-end gap-2 text-[13px] text-muted-foreground" aria-label={t("library.page", { page, pages })}>
          <span className="tabular-nums">{t("library.page", { page, pages })}</span>
          <Button variant="outline" size="sm" disabled={page <= 1 || loading} onClick={() => go({ page: page - 1 })}>{t("library.previous")}</Button>
          <Button variant="outline" size="sm" disabled={page >= pages || loading} onClick={() => go({ page: page + 1 })}>{t("library.next")}</Button>
        </nav>
      )}
    </div>
  );
}
