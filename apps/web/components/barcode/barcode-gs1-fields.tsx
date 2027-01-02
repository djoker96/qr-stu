"use client";

import { useId, useState } from "react";
import { Plus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { buildGs1, GS1_IDENTIFIERS, gs1DateToIso, gs1Identifier, isoToGs1Date, parseGs1, type Gs1Field } from "@/lib/barcode-data";
import { BarcodeIssueMessage, isBlocking } from "./barcode-issue";
import type { BarcodeEditor } from "./use-barcode-editor";
import styles from "./barcode.module.css";

const MODES = ["batch", "sscc", "custom", "raw"] as const;
type Mode = (typeof MODES)[number];
const TEMPLATES: Record<"batch" | "sscc", readonly string[]> = { batch: ["01", "10", "17"], sscc: ["00"] };

const blank = (ai: string): Gs1Field => ({ ai, value: "" });

/** Chỉ mở lại dạng form khi mọi mã định danh đều có ô nhập riêng và không bị lặp. */
function structured(value: string): Gs1Field[] | null {
  const fields = parseGs1(value);
  if (!fields || new Set(fields.map(({ ai }) => ai)).size !== fields.length) return null;
  return fields.every(({ ai }) => gs1Identifier(ai)) ? fields : null;
}

function modeOf(value: string): Mode {
  if (!value) return "batch";
  const fields = structured(value);
  if (!fields) return "raw";
  const ais = fields.map(({ ai }) => ai);
  if (ais.length === 1 && ais[0] === "00") return "sscc";
  return ais.every((ai) => TEMPLATES.batch.includes(ai)) ? "batch" : "custom";
}

export function BarcodeGs1Fields({ editor }: { editor: BarcodeEditor }) {
  const t = useTranslations("Barcode");
  const id = useId();
  const { design, issue, update } = editor;
  const [mode, setMode] = useState<Mode>(() => modeOf(design.value));
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  // Chuyển thử sang dạng khác rồi quay lại không phải nhập lại từ đầu.
  const [stash, setStash] = useState<Record<string, string>>({});
  const parsed = structured(design.value);
  // Dữ liệu đổi từ bên ngoài (dữ liệu mẫu, đặt lại) có thể không còn hợp với dạng form đang mở.
  const fits = mode === "raw" || !design.value || (parsed && (mode === "custom" || parsed.every(({ ai }) => TEMPLATES[mode].includes(ai))));
  const active: Mode = fits ? mode : modeOf(design.value);
  const valueOf = (ai: string) => parsed?.find((field) => field.ai === ai)?.value ?? "";
  const fields = active === "batch" || active === "sscc"
    ? TEMPLATES[active].map((ai) => ({ ai, value: valueOf(ai) }))
    : parsed?.length ? parsed : [blank("01")];

  const write = (next: Gs1Field[]) => update({ value: buildGs1(next) });
  function changeMode(next: Mode) {
    const kept = { ...stash, ...Object.fromEntries((parsed ?? []).filter(({ value }) => value).map(({ ai, value }) => [ai, value])) };
    setMode(next);
    setStash(kept);
    if (next === "raw") return update({ value: buildGs1((parsed ?? []).filter(({ value }) => value)) || design.value.replace(/^(\(\d+\))+$/, "") });
    if (next === "custom") return write(parsed?.length ? parsed : [blank("01")]);
    write(TEMPLATES[next].map((ai) => ({ ai, value: kept[ai] ?? "" })));
  }
  const unused = GS1_IDENTIFIERS.filter(({ ai }) => !fields.some((field) => field.ai === ai));
  const generalIssue = issue && issue.code !== "empty" && (active === "raw" || !issue.ai) ? issue : null;

  return <>
    <div className={styles.segments} role="radiogroup" aria-label={t("gs1.mode")}>
      {MODES.map((item) => (
        <label key={item}><input type="radio" name={`${id}-mode`} checked={active === item} onChange={() => changeMode(item)} /><span>{t(`gs1.${item}`)}</span></label>
      ))}
    </div>

    {active === "raw" ? (
      <div className={styles.field}>
        <label htmlFor={`${id}-raw`}>{t("value")}</label>
        <textarea id={`${id}-raw`} rows={2} maxLength={120} spellCheck={false} autoComplete="off" value={design.value} placeholder="(01)15400141288763(10)LOT-42"
          aria-invalid={isBlocking(generalIssue, Boolean(touched.raw)) || undefined} aria-describedby={generalIssue ? `${id}-issue` : undefined}
          onBlur={() => setTouched((current) => ({ ...current, raw: Boolean(design.value) }))}
          onChange={(event) => update({ value: event.target.value.replace(/\n/g, "") })} />
      </div>
    ) : fields.map((field, index) => {
      const rule = gs1Identifier(field.ai)!;
      const name = `(${field.ai}) ${t(`gs1.ai.${field.ai}`)}`;
      const inputId = `${id}-${field.ai}`;
      const fieldIssue = issue?.ai === field.ai && field.value ? issue : null;
      const shared = {
        id: inputId,
        "aria-invalid": isBlocking(fieldIssue, Boolean(touched[field.ai])) || undefined,
        "aria-describedby": fieldIssue ? `${inputId}-issue` : undefined,
        onBlur: () => setTouched((current) => ({ ...current, [field.ai]: true })),
      };
      const change = (value: string) => write(fields.map((item, position) => position === index ? { ...item, value } : item));
      return (
        <div className={styles.field} key={field.ai} data-ai={field.ai}>
          <div className={styles.fieldHead}>
            <label htmlFor={inputId}>{name}</label>
            {active === "custom" && fields.length > 1 && (
              <button type="button" className={styles.iconButton} aria-label={t("gs1.remove", { name })} onClick={() => write(fields.filter((_, position) => position !== index))}><X size={16} aria-hidden="true" /></button>
            )}
          </div>
          <div className={styles.row}>
            {active === "custom" && (
              <select aria-label={`${t("gs1.identifier")} ${index + 1}`} value={field.ai}
                onChange={(event) => write(fields.map((item, position) => position === index ? blank(event.target.value) : item))}>
                {GS1_IDENTIFIERS.filter(({ ai }) => ai === field.ai || unused.some((item) => item.ai === ai)).map(({ ai }) => <option key={ai} value={ai}>({ai}) {t(`gs1.ai.${ai}`)}</option>)}
              </select>
            )}
            {rule.kind === "date"
              ? <Gs1DateInput {...shared} value={field.value} onChange={change} monthEndLabel={t("gs1.monthEnd")} />
              : <input {...shared} type="text" inputMode={rule.kind === "digits" ? "numeric" : undefined} maxLength={rule.length} autoComplete="off" spellCheck={false}
                  value={field.value} placeholder={t(rule.check ? "gs1.digits" : "gs1.upTo", { count: rule.length })}
                  // Ngoặc đơn là ký hiệu phân tách mã định danh nên không được nằm trong giá trị.
                  onChange={(event) => change(event.target.value.replace(rule.kind === "digits" ? /[\s-]/g : /[()]/g, ""))} />}
          </div>
          {fieldIssue && <BarcodeIssueMessage id={`${inputId}-issue`} issue={fieldIssue} format={design.format} touched={Boolean(touched[field.ai])} onFix={change} />}
        </div>
      );
    })}

    {active === "custom" && unused.length > 0 && (
      <button type="button" className={styles.addRow} onClick={() => write([...fields, blank(unused[0]!.ai)])}><Plus size={16} aria-hidden="true" />{t("gs1.add")}</button>
    )}
    {generalIssue && <BarcodeIssueMessage id={`${id}-issue`} issue={generalIssue} format={design.format} touched={active !== "raw" || Boolean(touched.raw)}
      onFix={(value) => write((parseGs1(design.value) ?? []).map((field) => field.ai === generalIssue.ai ? { ...field, value } : field))} />}
  </>;
}

function Gs1DateInput({ value, onChange, monthEndLabel, ...props }: {
  id: string;
  value: string;
  monthEndLabel: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}) {
  const monthEnd = value.endsWith("00");
  // Giữ nguyên chuỗi đang gõ: năm "0002" là bước trung gian khi nhập 2027 bằng bàn phím.
  const [draft, setDraft] = useState(() => gs1DateToIso(value));
  const encode = (iso: string, end: boolean) => /^20/.test(iso) ? isoToGs1Date(iso, end) : "";
  const iso = encode(draft, monthEnd) === value ? draft : gs1DateToIso(value);
  function change(next: string, end = monthEnd) {
    setDraft(next);
    onChange(encode(next, end));
  }
  return (
    <div className={styles.date}>
      <input {...props} type="date" min="2000-01-01" max="2099-12-31" value={iso} onChange={(event) => change(event.target.value)} />
      <label><input type="checkbox" checked={monthEnd} disabled={!value} onChange={(event) => change(gs1DateToIso(value), event.target.checked)} />{monthEndLabel}</label>
    </div>
  );
}
