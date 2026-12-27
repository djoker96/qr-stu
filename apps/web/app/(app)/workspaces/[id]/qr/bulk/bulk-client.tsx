"use client";

import styles from "./bulk.module.css";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  Download,
  Loader2,
  Upload,
  Pencil,
  Eye,
} from "lucide-react";
import type { QrDesign } from "@qr/qr-core";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { QrCodeRenderer } from "@/components/qr-code-renderer";
import { DEFAULT_QR_DESIGN } from "@/lib/qr-renderer";
import { DesignStep } from "../new/wizard";
import { useDesignArtwork } from "../new/use-design-artwork";
import type { UploadedAsset } from "../new/wizard-model";
import { useOptionalLocale } from "@/lib/intl-client";
import { dashboardText } from "@/lib/dashboard-copy";

const MAX_ROWS = 200;

type ParsedRow = { name: string; url: string; valid: boolean };

type BulkResult = {
  name: string;
  url: string;
  id?: string;
  slug?: string | null;
  qrData?: string;
  error?: string;
};

// Keep source offsets so the editor can select the original line, including blank lines above it.
function sourceLines(text: string) {
  return Array.from(text.matchAll(/[^\r\n]+/g), match => ({
    value: match[0], start: match.index,
  })).filter(line => line.value.trim() && !/^"?(?:name|tên)"?\s*,\s*"?url"?$/i.test(line.value.trim()));
}

function parseLine(value: string): ParsedRow {
  const line = value.trim();
  // Allow a quoted name containing commas and preserve commas inside the URL.
  const pair = /^(?:"((?:[^"]|"")*)"|([^",]*))\s*,\s*(.*)$/.exec(line);
  const name = (pair?.[1] ?? pair?.[2] ?? "").replaceAll('""', '"').trim();
  let url = (pair?.[3] ?? line).trim().replace(/^"(.*)"$/, "$1");
  if (url && !/^[a-z][a-z\d+.-]*:/i.test(url)) url = `https://${url}`;
  let valid = false;
  try {
    const u = new URL(url);
    valid = u.protocol === "http:" || u.protocol === "https:";
  } catch {
    // Incomplete URLs stay editable.
  }
  return { name, url, valid };
}

export function parseRows(text: string): ParsedRow[] {
  return sourceLines(text).map(line => parseLine(line.value));
}

export default function BulkCreateClient({
  workspaceId,
  folders,
  quota,
}: {
  workspaceId: string;
  folders: Array<{ id: string; name: string }>;
  quota: { used: number; limit: number };
}) {
  const locale = useOptionalLocale();
  const tx = (value: string, vars?: Record<string, string | number>) => dashboardText(locale, value, vars);
  const [raw, setRaw] = useState("");
  const [design, setDesign] = useState<QrDesign>(DEFAULT_QR_DESIGN);
  const [designLogo, setDesignLogo] = useState<UploadedAsset | undefined>();
  const artwork = useDesignArtwork(workspaceId);
  const [folderId, setFolderId] = useState("");
  const [tagsStr, setTagsStr] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ created: number; failed: number; results: BulkResult[] } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const editor = useRef<HTMLTextAreaElement>(null);
  const [previewIndex, setPreviewIndex] = useState(0);
  const [reading, setReading] = useState(false);
  const [fileError, setFileError] = useState(false);
  const [createdHere, setCreatedHere] = useState(0);
  const lines = useMemo(() => sourceLines(raw), [raw]);
  const rows = useMemo(() => lines.map(line => parseLine(line.value)), [lines]);
  const validRows = rows.filter((r) => r.valid);
  const invalidCount = rows.length - validRows.length;

  const used = quota.used + createdHere;
  const remaining = quota.limit < 0 ? Infinity : Math.max(0, quota.limit - used);
  const overQuota = validRows.length > remaining;
  const overMax = validRows.length > MAX_ROWS;
  const canSubmit = validRows.length > 0 && !overMax && !overQuota && !reading && !submitting && !artwork.busy && !result;

  const active = rows[previewIndex]?.valid ? previewIndex : rows.findIndex(r => r.valid);
  const preview = rows[active];

  function editLine(index: number) {
    const line = lines[index];
    if (!line || !editor.current) return;
    editor.current.focus();
    editor.current.setSelectionRange(line.start, line.start + line.value.length);
  }

  function restart(failedOnly: boolean) {
    const retry = lines.filter((_, i) => !result?.results[i]?.id);
    setRaw(failedOnly ? retry.map(line => line.value).join("\n") : "");
    setPreviewIndex(0);
    setFileError(false);
    setResult(null);
    requestAnimationFrame(() => editor.current?.focus());
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    setReading(true);
    setFileError(false);
    try {
      const text = (await file.text()).replace(/\r\n?/g, "\n");
      if (!sourceLines(text).length) return setFileError(true);
      setRaw(prev => prev.trim() ? `${prev}\n${text}` : text);
    } catch {
      setFileError(true);
    } finally {
      setReading(false);
    }
  }

  async function submit() {
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);
    try {
      const tags = tagsStr.split(",").map((t) => t.trim()).filter(Boolean);
      const saved = await artwork.save(design);
      const res = await fetch(`/api/workspaces/${workspaceId}/qr/bulk-create`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rows: validRows.map((r) => ({ name: r.name || undefined, url: r.url })),
          design: saved.design,
          folderId: folderId || undefined,
          tags,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data?.error === "QuotaExceededError") {
          setError(`${tx("Vượt giới hạn gói")}: ${data.used}/${data.limit}; ${tx("còn tạo được")} ${data.remaining}.`);
        } else {
          setError(tx("Tạo thất bại. Kiểm tra lại dữ liệu."));
        }
        return;
      }
      if (!Array.isArray(data.results) || data.results.length !== validRows.length) {
        setError(tx("Tạo thất bại. Kiểm tra lại dữ liệu."));
        return;
      }
      let next = 0;
      const results = rows.map(row => row.valid ? data.results[next++] : {
        name: row.name, url: row.url, error: tx("URL không hợp lệ"),
      });
      setCreatedHere(prev => prev + data.created);
      setResult({ created: data.created, failed: data.failed + invalidCount, results });
    } catch {
      setError(tx("Lỗi mạng. Thử lại."));
    } finally {
      setSubmitting(false);
    }
  }

  function exportCsv() {
    if (!result) return;
    const head = "name,url,slug,qr_url,error";
    const esc = (v: string) => `"${(v ?? "").replace(/"/g, '""')}"`;
    const lines = result.results.map((r) =>
      [r.name, r.url, r.slug ?? "", r.qrData ?? "", r.error ?? ""].map(esc).join(","),
    );
    const blob = new Blob([`${head}\n${lines.join("\n")}`], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "qr-bulk.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <div className={styles.bulk}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[23px] font-semibold tracking-tight">{tx("Tạo QR hàng loạt")}</h1>
          <p className="text-sm text-muted-foreground">
            {tx("Dán nhiều URL (hoặc tải CSV), áp một thiết kế chung, tạo cùng lúc.")}
          </p>
        </div>
        <Link
          href={`/workspaces/${workspaceId}/qr`}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" /> {tx("Danh sách QR")}
        </Link>
      </div>

      <span role="status" className="sr-only">{submitting ? tx("Đang tạo…") : ""}</span>
      {result ? (
        <ResultView result={result} workspaceId={workspaceId} onExport={exportCsv} onRestart={restart} />
      ) : (
        <div className={styles.layout} aria-busy={submitting} inert={submitting}>
          {/* 1. Nhập liệu */}
          <section className="grid gap-4 rounded-xl border bg-card p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <Badge variant="outline" className="mb-2">{tx("Bước 1 · Nhập liệu")}</Badge>
                <Label htmlFor="bulk-urls">{tx("Danh sách URL")}</Label>
                <p className="mt-1 text-xs text-muted-foreground">
                  {tx("Mỗi dòng một URL")}: <code>url</code> {tx("hoặc")} <code>tên,url</code>. {tx("Tối đa")} {MAX_ROWS} {tx("mã") }.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <a href="/downloads/qr-stu-bulk-sample.csv" download className="inline-flex items-center gap-1 text-sm text-primary-contrast hover:underline">
                  <Download className="size-4" />{tx("CSV mẫu")}
                </a>
                <Button type="button" disabled={reading} variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
                  <Upload className="size-4" /> {tx(reading ? "Đang tải..." : "Tải CSV")}
                </Button>
              </div>
              <input ref={fileRef} type="file" accept=".csv,text/csv,text/plain" hidden onChange={onFile} />
            </div>
            {fileError && <p role="alert" className="text-sm text-destructive">{tx("Không có dữ liệu hợp lệ")}</p>}
            <textarea id="bulk-urls" ref={editor} spellCheck={false}
              className="w-full min-w-0 min-h-40 rounded-lg border bg-background p-3 font-mono text-sm"
              placeholder={"Product A,https://example.com/a\nhttps://example.com/b"}
              value={raw}
              onChange={e => { setRaw(e.target.value); setFileError(false); setPreviewIndex(0); }}
            />
            <div role="status" className="flex flex-wrap items-center gap-3 text-xs">
              <span className="font-medium">{validRows.length} {tx("hợp lệ")}</span>
              {invalidCount > 0 && <button type="button" className="text-destructive underline underline-offset-4" onClick={() => editLine(rows.findIndex(r => !r.valid))}>
                {invalidCount} {tx("lỗi (bỏ qua)")}
              </button>}
              {overMax && <span className="text-destructive">{tx("Vượt")} {MAX_ROWS} {tx("dòng/lần.")}</span>}
              {overQuota && (
                <span className="text-destructive">
                  {tx("Vượt quota: chỉ còn tạo được")} {remaining === Infinity ? "∞" : remaining}.
                </span>
              )}
              <span className="ml-auto text-muted-foreground">
                {tx("Quota gói")}: {quota.limit < 0 ? tx("không giới hạn") : `${used}/${quota.limit}`}
              </span>
            </div>
            {rows.length > 0 && (
              <div className={styles.rows}>
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-muted">
                    <tr>
                      <th className="p-2 text-left font-medium">{tx("Tên")}</th>
                      <th className="p-2 text-left font-medium">{tx("URL")}</th>
                      <th className="p-2 text-left font-medium">{tx("Trạng thái")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r, i) => (
                      <tr key={i} className="border-t" data-selected={active === i}>
                        <td title={r.name} className="truncate p-2">{r.name || "—"}</td>
                        <td title={r.url} className="truncate p-2 font-mono">{r.url}</td>
                        <td className="p-1">
                          <button type="button" aria-pressed={r.valid ? active === i : undefined}
                            aria-label={tx(r.valid ? "Xem trước" : "Chỉnh sửa") + " " + (r.name || r.url || i + 1)}
                            className="inline-flex min-h-8 items-center gap-1 rounded-md px-2 hover:bg-accent"
                            onClick={() => r.valid ? setPreviewIndex(i) : editLine(i)}>
                            {r.valid ? <><Eye className="size-4 shrink-0" />{tx("Xem trước")}</>
                              : <><Pencil className="size-4 shrink-0" />{tx("Chỉnh sửa")}</>}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <aside className="grid gap-3 rounded-xl border bg-card p-4">
            <h3 className="text-sm font-semibold">{tx("Xem trước")}</h3>
            <div className="mx-auto w-full max-w-64 rounded-lg border bg-background p-3">
              <QrCodeRenderer data={preview?.url ?? "https://example.com"} design={design} logoUrl={artwork.images.logo ?? designLogo?.url} backgroundUrl={artwork.images.background} size="auto" />
            </div>
            <div aria-live="polite" className="min-w-0 text-xs text-muted-foreground">
              {preview ? <div key={active} className={styles.caption}>
                <strong className="block truncate text-sm text-foreground">{preview.name || tx("URL")}</strong>
                <span className="line-clamp-2 wrap-anywhere" title={preview.url}>{preview.url}</span>
              </div> : tx("Vui lòng nhập ít nhất một URL.")}
            </div>
          </aside>

          {/* 2. Thiết kế chung */}
          <section className="grid gap-4 rounded-xl border bg-card p-4 sm:p-5">
            <DesignStep
              artwork={artwork}
              stepLabel={tx("Bước 2 · Thiết kế chung")}
              workspaceId={workspaceId}
              design={design}
              designLogo={designLogo}
              onDesign={(patch) => setDesign((d) => ({ ...d, ...patch }))}
              onLogo={setDesignLogo}
            />
          </section>

          {/* 3. Xác nhận */}
          <section className="grid gap-4 rounded-xl border bg-card p-4 sm:p-5">
            <Badge variant="outline" className="mb-1 w-fit">{tx("Bước 3 · Xác nhận")}</Badge>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="bulk-folder">{tx("Thư mục")}</Label>
                <select id="bulk-folder"
                  className="h-8 rounded-lg border bg-background px-2.5 text-sm"
                  value={folderId}
                  onChange={(e) => setFolderId(e.target.value)}
                >
                  <option value="">{tx("Không có thư mục")}</option>
                  {folders.map((f) => (
                    <option key={f.id} value={f.id}>{f.name}</option>
                  ))}
                </select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="bulk-tags">{tx("Tags")}</Label>
                <Input id="bulk-tags"
                  placeholder={tx("campaign, summer (phân cách bằng dấu phẩy)")}
                  value={tagsStr}
                  onChange={(e) => setTagsStr(e.target.value)}
                />
              </div>
            </div>
            {invalidCount > 0 && <button type="button" className="justify-self-start text-sm text-destructive underline" onClick={() => editLine(rows.findIndex(r => !r.valid))}>
              {invalidCount} {tx("lỗi (bỏ qua)")}
            </button>}
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <Button type="button" onClick={submit} disabled={!canSubmit} className="min-w-36 w-fit">
              {submitting ? <Loader2 className="animate-spin" /> : null}
              {submitting ? tx("Đang tạo…") : tx("Tạo {count} mã", { count: validRows.length })}
            </Button>
          </section>
        </div>
      )}
    </div>
  );
}

function ResultView({
  result,
  workspaceId,
  onExport,
  onRestart,
}: {
  result: { created: number; failed: number; results: BulkResult[] };
  workspaceId: string;
  onExport: () => void;
  onRestart: (failedOnly: boolean) => void;
}) {
  const locale = useOptionalLocale();
  const tx = (value: string, vars?: Record<string, string | number>) => dashboardText(locale, value, vars);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { title.current?.focus(); }, []);
  return (
    <section className={styles.result}>
      <div className="flex flex-wrap items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-muted">
          {result.failed ? <Pencil /> : <Check className="text-success" />}
        </span>
        <div>
          <h3 ref={title} id="bulk-result" tabIndex={-1} className="font-semibold">{tx("Đã tạo {count} mã QR", { count: result.created })}</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {result.failed > 0 ? tx("{count} dòng lỗi (xem bảng bên dưới).", { count: result.failed }) : tx("Tất cả dòng đều thành công.")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
          {result.failed > 0 && <Button type="button" variant="outline" size="sm" onClick={() => onRestart(true)}>
            <Pencil />{tx("Chỉnh sửa")}
          </Button>}
          <Button type="button" variant="outline" size="sm" onClick={() => onRestart(false)}>{tx("Tạo mới")}</Button>
          <Button type="button" variant="outline" size="sm" onClick={onExport}>
            <Download className="size-4" /> {tx("Xuất CSV")}
          </Button>
          <Link
            href={`/workspaces/${workspaceId}/qr`}
            className="inline-flex h-8 items-center rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground"
          >
            {tx("Xem danh sách")}
          </Link>
        </div>
      </div>
      <div className={styles.rows}>
        <table className="w-full text-xs">
          <thead className="sticky top-0 bg-muted">
            <tr>
              <th className="p-2 text-left font-medium">{tx("Tên")}</th>
              <th className="p-2 text-left font-medium">{tx("URL")}</th>
              <th className="p-2 text-left font-medium">{tx("Kết quả")}</th>
            </tr>
          </thead>
          <tbody>
            {result.results.map((r, i) => (
              <tr key={i} className="border-t">
                <td className="truncate p-2">{r.name}</td>
                <td className="truncate p-2 font-mono">{r.url}</td>
                <td className="p-2">
                  {r.id ? (
                    <Link href={`/workspaces/${workspaceId}/qr/${r.id}`} className="text-primary hover:underline">
                      {r.slug}
                    </Link>
                  ) : (
                    <span className="text-destructive">{r.error}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
