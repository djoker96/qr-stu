"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  Download,
  Loader2,
  Upload,
  X,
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

// name,url mỗi dòng (name tuỳ chọn). Thiếu scheme → prepend https://.
// ponytail: split ở dấu phẩy ĐẦU tiên — URL chứa dấu phẩy hiếm; nếu cần, chuyển sang parser CSV thật.
export function parseRows(text: string): ParsedRow[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line) => {
      const comma = line.indexOf(",");
      let name = "";
      let url = line;
      if (comma >= 0) {
        name = line.slice(0, comma).trim();
        url = line.slice(comma + 1).trim();
      }
      if (url && !/^[a-z][a-z\d+.-]*:/i.test(url)) url = `https://${url}`;
      let valid = false;
      try {
        const u = new URL(url);
        valid = u.protocol === "http:" || u.protocol === "https:";
      } catch {
        valid = false;
      }
      return { name, url, valid };
    });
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

  const rows = useMemo(() => parseRows(raw), [raw]);
  const validRows = rows.filter((r) => r.valid);
  const invalidCount = rows.length - validRows.length;

  const remaining = quota.limit < 0 ? Infinity : Math.max(0, quota.limit - quota.used);
  const overQuota = validRows.length > remaining;
  const overMax = validRows.length > MAX_ROWS;
  const canSubmit = validRows.length > 0 && !overMax && !overQuota && !submitting && !artwork.busy && !result;

  const previewData = validRows[0]?.url ?? "https://example.com";

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setRaw((prev) => (prev.trim() ? `${prev}\n${text}` : text));
    if (fileRef.current) fileRef.current.value = "";
  }

  async function submit() {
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
      setResult(data);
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
    <div className="flex w-full max-w-275 flex-col gap-5 p-6">
      <div className="flex items-center justify-between">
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

      {result ? (
        <ResultView result={result} workspaceId={workspaceId} onExport={exportCsv} />
      ) : (
        <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
          <div className="grid gap-5">
            {/* 1. Nhập liệu */}
            <section className="grid gap-4 rounded-xl border bg-card p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <div>
                  <Badge variant="outline" className="mb-2">{tx("Bước 1 · Nhập liệu")}</Badge>
                  <h2 className="text-sm font-semibold">{tx("Danh sách URL")}</h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {tx("Mỗi dòng một URL")}: <code>url</code> {tx("hoặc")} <code>tên,url</code>. {tx("Tối đa")} {MAX_ROWS} {tx("mã") }.
                  </p>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
                  <Upload className="size-4" /> {tx("Tải CSV")}
                </Button>
                <input ref={fileRef} type="file" accept=".csv,text/csv,text/plain" hidden onChange={onFile} />
              </div>
              <textarea
                className="min-h-40 rounded-lg border bg-background p-3 font-mono text-sm"
                placeholder={"Product A,https://example.com/a\nhttps://example.com/b"}
                value={raw}
                onChange={(e) => setRaw(e.target.value)}
              />
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="font-medium">{validRows.length} {tx("hợp lệ")}</span>
                {invalidCount > 0 && <span className="text-destructive">{invalidCount} {tx("lỗi (bỏ qua)")}</span>}
                {overMax && <span className="text-destructive">{tx("Vượt")} {MAX_ROWS} {tx("dòng/lần.")}</span>}
                {overQuota && (
                  <span className="text-destructive">
                    {tx("Vượt quota: chỉ còn tạo được")} {remaining === Infinity ? "∞" : remaining}.
                  </span>
                )}
                <span className="ml-auto text-muted-foreground">
                  {tx("Quota gói")}: {quota.limit < 0 ? tx("không giới hạn") : `${quota.used}/${quota.limit}`}
                </span>
              </div>
              {rows.length > 0 && (
                <div className="max-h-52 overflow-auto rounded-lg border">
                  <table className="w-full text-xs">
                    <thead className="sticky top-0 bg-muted/60">
                      <tr>
                        <th className="p-2 text-left font-medium">{tx("Tên")}</th>
                        <th className="p-2 text-left font-medium">{tx("URL")}</th>
                        <th className="p-2 text-left font-medium">{tx("Trạng thái")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r, i) => (
                        <tr key={i} className="border-t">
                          <td className="max-w-40 truncate p-2">{r.name || <span className="text-muted-foreground">—</span>}</td>
                          <td className="max-w-72 truncate p-2 font-mono">{r.url}</td>
                          <td className="p-2">
                            {r.valid ? (
                              <span className="inline-flex items-center gap-1 text-success"><Check className="size-3" /> ok</span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-destructive"><X className="size-3" /> {tx("URL không hợp lệ")}</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* 2. Thiết kế chung */}
            <section className="grid gap-4 rounded-xl border bg-card p-4 sm:p-5">
              <div>
                <Badge variant="outline" className="mb-2">{tx("Bước 2 · Thiết kế chung")}</Badge>
                <p className="text-xs text-muted-foreground">{tx("Áp dụng cho tất cả mã trong lần tạo này.")}</p>
              </div>
              <DesignStep
                workspaceId={workspaceId}
                artwork={artwork}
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
                  <Label>{tx("Thư mục")}</Label>
                  <select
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
                  <Label>{tx("Tags")}</Label>
                  <Input
                    placeholder={tx("campaign, summer (phân cách bằng dấu phẩy)")}
                    value={tagsStr}
                    onChange={(e) => setTagsStr(e.target.value)}
                  />
                </div>
              </div>
              {error && <p className="text-sm text-destructive">{error}</p>}
              <Button type="button" onClick={submit} disabled={!canSubmit} className="w-fit">
                {submitting ? <Loader2 className="animate-spin" /> : null}
                {tx("Tạo {count} mã", { count: validRows.length })}
              </Button>
            </section>
          </div>

          {/* Preview */}
          <aside className="lg:sticky lg:top-6 lg:h-fit">
            <div className="grid gap-3 rounded-xl border bg-card p-4">
              <h3 className="text-sm font-semibold">{tx("Xem trước")}</h3>
              <div className="rounded-lg border bg-background p-3">
                <QrCodeRenderer data={previewData} design={design} logoUrl={artwork.images.logo ?? designLogo?.url} backgroundUrl={artwork.images.background} size={240} />
              </div>
              <p className="text-xs text-muted-foreground">{tx("Mẫu dựng từ URL đầu tiên. Tất cả mã dùng chung thiết kế này.")}</p>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

function ResultView({
  result,
  workspaceId,
  onExport,
}: {
  result: { created: number; failed: number; results: BulkResult[] };
  workspaceId: string;
  onExport: () => void;
}) {
  const locale = useOptionalLocale();
  const tx = (value: string, vars?: Record<string, string | number>) => dashboardText(locale, value, vars);
  return (
    <section className="grid gap-4 rounded-xl border bg-card p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-success text-white">
          <Check />
        </span>
        <div>
          <h3 className="font-semibold">{tx("Đã tạo {count} mã QR", { count: result.created })}</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {result.failed > 0 ? tx("{count} dòng lỗi (xem bảng bên dưới).", { count: result.failed }) : tx("Tất cả dòng đều thành công.")}
          </p>
        </div>
        <div className="ml-auto flex gap-2">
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
      <div className="max-h-96 overflow-auto rounded-lg border">
        <table className="w-full text-xs">
          <thead className="sticky top-0 bg-muted/60">
            <tr>
              <th className="p-2 text-left font-medium">{tx("Tên")}</th>
              <th className="p-2 text-left font-medium">{tx("URL")}</th>
              <th className="p-2 text-left font-medium">{tx("Kết quả")}</th>
            </tr>
          </thead>
          <tbody>
            {result.results.map((r, i) => (
              <tr key={i} className="border-t">
                <td className="max-w-40 truncate p-2">{r.name}</td>
                <td className="max-w-72 truncate p-2 font-mono">{r.url}</td>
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
