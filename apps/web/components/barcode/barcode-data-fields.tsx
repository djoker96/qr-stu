"use client";

import { useId, useState } from "react";
import { WandSparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { barcodeFormat, supportsAddon } from "@/lib/barcode-data";
import { BarcodeGs1Fields } from "./barcode-gs1-fields";
import { BarcodeIssueMessage, isBlocking } from "./barcode-issue";
import type { BarcodeEditor } from "./use-barcode-editor";
import styles from "./barcode.module.css";

export function BarcodeDataFields({ editor }: { editor: BarcodeEditor }) {
  const t = useTranslations("Barcode");
  const { design, update } = editor;
  const rule = barcodeFormat(design.format);
  return (
    <div className={styles.fields}>
      <p className={styles.use}>
        <span>{t(`use.${design.format}`)}</span>
        {!design.value.replace(/\(\d+\)/g, "").trim() && (
          <button type="button" onClick={() => update({ value: rule.example })}><WandSparkles size={14} aria-hidden="true" />{t("useExample")}</button>
        )}
      </p>
      {design.format === "gs1-128"
        ? <BarcodeGs1Fields editor={editor} />
        : <PlainFields key={design.format} editor={editor} />}
    </div>
  );
}

function PlainFields({ editor }: { editor: BarcodeEditor }) {
  const t = useTranslations("Barcode");
  const id = useId();
  const [touched, setTouched] = useState<{ value?: boolean; addon?: boolean }>({});
  const { design, issue, update } = editor;
  const rule = barcodeFormat(design.format);
  const isbn = design.format === "isbn";
  const matrix = design.format === "data-matrix";
  const valueIssue = issue?.field === "value" && issue.code !== "empty" ? issue : null;
  const addonIssue = issue?.field === "addon" ? issue : null;
  const shared = {
    id: `${id}-value`,
    value: design.value,
    "aria-invalid": isBlocking(valueIssue, Boolean(touched.value)) || undefined,
    "aria-describedby": valueIssue ? `${id}-value-issue` : undefined,
    onBlur: () => setTouched((current) => ({ ...current, value: Boolean(design.value) })),
    autoComplete: "off",
    spellCheck: false,
  };
  return <>
    <div className={styles.field}>
      <label htmlFor={shared.id}>{rule.digits ? "GTIN" : isbn ? t("isbnValue") : t("value")}</label>
      {matrix ? <>
        <textarea {...shared} maxLength={rule.maxLength} rows={3} placeholder={t("exampleHint", { example: rule.example })} onChange={(event) => update({ value: event.target.value })} />
        <span className={styles.counter}>{design.value.length}/{rule.maxLength}</span>
      </> : (
        <input {...shared} type="text" inputMode={rule.digits ? "numeric" : undefined} maxLength={rule.maxLength ?? 32}
          placeholder={rule.digits ? t("digitsHint", { count: rule.digits, example: rule.example }) : t("exampleHint", { example: rule.example })}
          onChange={(event) => update({ value: event.target.value })} />
      )}
      {valueIssue && <BarcodeIssueMessage id={`${id}-value-issue`} issue={valueIssue} format={design.format} touched={Boolean(touched.value)} onFix={(value) => update({ value })} />}
    </div>
    {supportsAddon(design.format) && (
      <div className={styles.field}>
        <label htmlFor={`${id}-addon`}>{t(isbn ? "addonIsbn" : "addonEan")}</label>
        <input id={`${id}-addon`} type="text" inputMode="numeric" maxLength={5} autoComplete="off" value={design.addon ?? ""} placeholder={t(isbn ? "addonIsbnHint" : "addonEanHint")}
          aria-invalid={isBlocking(addonIssue, Boolean(touched.addon)) || undefined} aria-describedby={addonIssue ? `${id}-addon-issue` : undefined}
          onBlur={() => setTouched((current) => ({ ...current, addon: Boolean(design.addon) }))}
          onChange={(event) => update({ addon: event.target.value || undefined })} />
        {addonIssue && <BarcodeIssueMessage id={`${id}-addon-issue`} issue={addonIssue} format={design.format} touched={Boolean(touched.addon)} onFix={(addon) => update({ addon })} />}
      </div>
    )}
  </>;
}
