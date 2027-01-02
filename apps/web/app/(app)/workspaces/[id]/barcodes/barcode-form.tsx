"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ArrowLeft, Check, Download, Save, ScanBarcode } from "lucide-react";
import { useTranslations } from "next-intl";
import { BarcodeAppearance } from "@/components/barcode/barcode-appearance";
import { BarcodeDataFields } from "@/components/barcode/barcode-data-fields";
import { BarcodeExportControls } from "@/components/barcode/barcode-export-controls";
import { BarcodeScanMeter } from "@/components/barcode/barcode-scan-meter";
import { useBarcodeEditor } from "@/components/barcode/use-barcode-editor";
import styles from "@/components/barcode/barcode.module.css";
import tools from "@/components/home-tools.module.css";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { BARCODE_FORMATS, barcodeFormat, type BarcodeDesign } from "@/lib/barcode-data";
import { barcodeDataUrl, barcodeFileName } from "@/lib/barcode-export";
import { MAX_BARCODE_NAME } from "@/lib/barcode-record";

type Props = {
  workspaceId: string;
  barcodeId?: string;
  initialName: string;
  initialDesign: BarcodeDesign;
  canWrite: boolean;
  justSaved?: boolean;
};
type Notice = { kind: "saved" | "error"; text: string };

export default function BarcodeForm({ workspaceId, barcodeId, initialName, initialDesign, canWrite, justSaved = false }: Props) {
  const t = useTranslations("Barcode");
  const router = useRouter();
  const editor = useBarcodeEditor(() => initialDesign);
  const nameInput = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(initialName);
  const [nameMissing, setNameMissing] = useState(false);
  const [saving, setSaving] = useState(false);
  // Thông báo chỉ đúng với đúng nội dung vừa lưu; sửa tiếp thì tự ẩn.
  const [notice, setNotice] = useState<(Notice & { design: BarcodeDesign; name: string }) | null>(
    () => justSaved ? { kind: "saved", text: t("form.saved"), design: initialDesign, name: initialName } : null);
  const { design, svg, saved, issue, pending, status, rating } = editor;
  const base = `/workspaces/${workspaceId}/barcodes`;
  const label = barcodeFormat(design.format).label;
  const working = status === "working";
  const visibleNotice = notice && (notice.kind === "error" || (notice.design === design && notice.name === name)) ? notice : null;

  async function save() {
    if (!saved || saving || pending) return;
    if (!name.trim()) {
      setNameMissing(true);
      nameInput.current?.focus();
      return;
    }
    setSaving(true);
    setNotice(null);
    const report = (kind: Notice["kind"], text: string) => setNotice({ kind, text, design, name });
    try {
      const { format, foreground, background, margin, showText } = design;
      const response = await fetch(`/api/workspaces/${workspaceId}/barcodes${barcodeId ? `/${barcodeId}` : ""}`, {
        method: barcodeId ? "PATCH" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: name.trim(), format, ...saved, foreground, background, margin, showText }),
      });
      const data = await response.json().catch(() => ({})) as { barcode?: { id: string }; limit?: number };
      if (response.ok && data.barcode) {
        if (barcodeId) { report("saved", t("form.saved")); router.refresh(); }
        else router.replace(`${base}/${data.barcode.id}?saved=1`);
      } else report("error", response.status === 402 ? t("form.limit", { limit: data.limit ?? 0 }) : response.status === 403 ? t("form.forbidden") : t("form.saveFailed"));
    } catch { report("error", t("form.saveFailed")); }
    finally { setSaving(false); }
  }

  return (
    <div className={`${tools.tool} ${styles.workspace} flex w-full max-w-275 flex-col gap-5 p-6 max-sm:p-4`} data-testid="barcode-form">
      <div>
        <Link href={base} className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"><ArrowLeft className="size-3.5" aria-hidden="true" />{t("form.back")}</Link>
        <h1 className="mt-1 text-[23px] font-semibold tracking-tight">{t(!canWrite ? "form.view" : barcodeId ? "form.edit" : "form.create")}</h1>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <fieldset disabled={!canWrite || saving} className="flex min-w-0 flex-col gap-5">
          <Card>
            <CardContent className="grid gap-1.5">
              <label htmlFor="barcode-name" className="text-[13px] font-semibold">{t("form.name")}</label>
              <Input ref={nameInput} id="barcode-name" value={name} maxLength={MAX_BARCODE_NAME} autoComplete="off" className="h-10" placeholder={t("form.namePlaceholder")}
                aria-invalid={nameMissing || undefined} aria-describedby={nameMissing ? "barcode-name-issue" : undefined}
                onChange={(event) => { setName(event.target.value); setNameMissing(false); }} />
              {nameMissing && <p id="barcode-name-issue" role="alert" className="text-xs text-destructive-contrast">{t("form.nameRequired")}</p>}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>{t("type")}</CardTitle></CardHeader>
            <CardContent>
              <div className={styles.types} role="radiogroup" aria-label={t("type")}>
                {BARCODE_FORMATS.map((format) => (
                  <label key={format.id}>
                    <input type="radio" name="barcode-type" aria-label={format.label} aria-describedby={`barcode-type-${format.id}`} checked={design.format === format.id} onChange={() => editor.selectFormat(format.id)} />
                    <span><Image src={`/marketing/reference/${format.id}-barcode-generator-logo.webp`} alt="" width={28} height={28} />{format.label}<small id={`barcode-type-${format.id}`}>{t(`note.${format.id}`)}</small></span>
                  </label>
                ))}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>{t("stepData")}</CardTitle></CardHeader>
            <CardContent><BarcodeDataFields editor={editor} /></CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>{t("stepStyle")}</CardTitle></CardHeader>
            <CardContent><BarcodeAppearance editor={editor} /></CardContent>
          </Card>
        </fieldset>

        <Card className="lg:sticky lg:top-20">
          <CardHeader><CardTitle>{t("preview")}</CardTitle></CardHeader>
          <CardContent className="flex flex-col">
            <div className={styles.canvas} style={{ background: svg ? design.background : undefined }}>
              {svg
                ? <Image unoptimized src={barcodeDataUrl(svg)} alt={t("previewOf", { label })} width={300} height={160} />
                : <p className="flex max-w-[24ch] flex-col items-center gap-2 text-center text-[13px] text-muted-foreground"><ScanBarcode className="size-7" aria-hidden="true" />{t(issue?.code === "empty" ? "error.empty" : "statusInvalid")}</p>}
            </div>
            <div className="mt-3"><BarcodeScanMeter editor={editor} /></div>
            {svg && <BarcodeExportControls editor={editor} />}
            <div className="grid gap-2">
              {canWrite && (
                <Button size="lg" className="h-10" disabled={!saved || pending || saving} onClick={() => void save()}>
                  <Save aria-hidden="true" />{t(saving ? "form.saving" : barcodeId ? "form.saveChanges" : "form.save")}
                </Button>
              )}
              <Button size="lg" variant="outline" className="h-10" disabled={!svg || pending || working} onClick={() => void editor.download((format) => barcodeFileName(name || label, format))}>
                <Download aria-hidden="true" />{t(working ? "export.working" : rating?.level === "unreadable" ? "export.anyway" : "form.download")}
              </Button>
            </div>
            <div role="status" className="mt-3 min-h-5 text-center text-[13px] text-primary-contrast empty:hidden">
              {visibleNotice?.kind === "saved" && <span className="inline-flex items-center gap-1.5"><Check className="size-4" aria-hidden="true" />{visibleNotice.text}</span>}
            </div>
            {visibleNotice?.kind === "error" && <p role="alert" className="mt-3 text-center text-[13px] text-destructive-contrast">{visibleNotice.text}</p>}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
