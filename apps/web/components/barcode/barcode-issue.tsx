"use client";

import { useTranslations } from "next-intl";
import { barcodeFormat, type BarcodeFormat, type BarcodeIssue } from "@/lib/barcode-data";
import styles from "./barcode.module.css";

/** Lỗi do gõ chưa xong chỉ là gợi ý màu nhạt cho tới khi người dùng rời ô. */
const UNFINISHED = new Set<BarcodeIssue["code"]>(["length", "isbn", "addon", "price_addon", "gs1_format", "gs1_value"]);
export const isBlocking = (issue: BarcodeIssue | null, touched: boolean) =>
  Boolean(issue && issue.code !== "empty" && (touched || !UNFINISHED.has(issue.code)));

export function BarcodeIssueMessage({ id, issue, format, touched, onFix }: {
  id: string;
  issue: BarcodeIssue;
  format: BarcodeFormat;
  touched: boolean;
  onFix: (value: string) => void;
}) {
  const t = useTranslations("Barcode");
  const blocking = isBlocking(issue, touched);
  const text = issue.code === "check_digit" && issue.suggestion
    ? t("suggestion", { value: issue.suggestion })
    : t(`error.${issue.code}`, { count: issue.length ?? 0, ai: issue.ai ?? "", label: barcodeFormat(format).label });
  return (
    <div className={styles.issue} data-blocking={blocking || undefined}>
      <p id={id} role={blocking ? "alert" : undefined}>{text}</p>
      {issue.suggestion && (
        <button type="button" className={styles.fix} onClick={() => onFix(issue.suggestion!)}>
          {t("useSuggestion")}{issue.code !== "check_digit" && <code>{issue.suggestion}</code>}
        </button>
      )}
    </div>
  );
}
