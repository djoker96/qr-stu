"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Calendar, Download, ChevronDown, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useOptionalLocale } from "@/lib/intl-client";
import { dashboardText } from "@/lib/dashboard-copy";

type Period = "1" | "7" | "30" | "all" | "custom";

interface DashboardHeaderProps {
  greeting: string;
  userName: string;
  workspaceId: string;
  period: Period;
  from?: string;
  to?: string;
  /** Khoảng ngày gói cho phép; "all" = tất cả. Ngoài danh sách → khoá + gợi ý nâng gói. */
  allowedPeriods?: readonly Period[] | "all";
  canExportReport?: boolean;
}

const periods = [
  { label: "30 ngày qua", value: "30" },
  { label: "7 ngày qua", value: "7" },
  { label: "Hôm qua", value: "1" },
  { label: "Toàn bộ thời gian", value: "all" },
  { label: "Tuỳ chỉnh ngày", value: "custom" },
] as const;

function defaultCustomDates() {
  const today = new Date();
  return {
    from: new Date(today.getTime() - 29 * 86400_000).toISOString().slice(0, 10),
    to: today.toISOString().slice(0, 10),
  };
}

export default function DashboardHeader({
  greeting,
  userName,
  workspaceId,
  period,
  from,
  to,
  allowedPeriods = "all",
  canExportReport = true,
}: DashboardHeaderProps) {
  const locale = useOptionalLocale();
  const tx = (value: string, vars?: Record<string, string | number>) => dashboardText(locale, value, vars);
  const periodAllowed = (v: Period) => allowedPeriods === "all" || allowedPeriods.includes(v);
  const router = useRouter();
  const pathname = usePathname();
  const [, startTransition] = useTransition();
  const [showPeriodMenu, setShowPeriodMenu] = useState(false);
  const defaults = defaultCustomDates();
  const [showCustom, setShowCustom] = useState(period === "custom");
  const [customError, setCustomError] = useState("");
  const [exporting, setExporting] = useState<"pdf" | "excel" | null>(null);
  const [exportError, setExportError] = useState("");

  function applyPeriod(next: DashboardHeaderProps["period"], nextFrom?: string, nextTo?: string) {
    const params = new URLSearchParams({ period: next });
    if (next === "custom" && nextFrom && nextTo) {
      params.set("from", nextFrom);
      params.set("to", nextTo);
    }
    setShowPeriodMenu(false);
    setShowCustom(false);
    startTransition(() => router.push(`${pathname}?${params.toString()}`));
  }

  async function exportReport(format: "pdf" | "excel") {
    setExportError("");
    setExporting(format);
    try {
      const response = await fetch(`/api/workspaces/${workspaceId}/reports/export`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ format, period, from, to }),
      });

      if (!response.ok) throw new Error("Export failed");

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `report-${period}.${format === "pdf" ? "pdf" : "xlsx"}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Export error:", err);
      setExportError(tx("Không xuất được báo cáo. Thử lại sau ít phút."));
    } finally {
      setExporting(null);
    }
  }

  const selectedPeriod = tx(periods.find((p) => p.value === period)?.label ?? "30 ngày qua");

  return (
    <div className="flex flex-wrap items-end gap-x-3.5 gap-y-3">
      <div>
        <div className="mb-0.5 text-[13px] text-muted-foreground">{tx("Workspace")}</div>
        <h1 className="text-[23px] font-semibold tracking-tight">
          {greeting}, {userName} 👋
        </h1>
      </div>
      <div className="ml-auto flex gap-2.5">
        <div className="relative">
          <button
            type="button"
            aria-expanded={showPeriodMenu}
            aria-haspopup="menu"
            onClick={() => {
              setShowPeriodMenu(!showPeriodMenu);
              if (!showPeriodMenu && period === "custom") setShowCustom(true);
            }}
            className="flex items-center gap-2 rounded-md border border-border bg-background px-3 py-[9px] text-[13px] font-medium text-foreground transition-colors hover:bg-accent"
          >
            <Calendar className="h-4 w-4" />
            <span>{selectedPeriod}</span>
            <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", showPeriodMenu && "rotate-180")} />
          </button>
          {showPeriodMenu && (
            <div role="menu" className="absolute right-0 top-full z-10 mt-1 w-64 rounded-md border border-border bg-card p-1 shadow-lg">
              {periods.map((p) => {
                const locked = !periodAllowed(p.value);
                return (
                  <button
                    type="button"
                    key={p.value}
                    disabled={locked}
                    title={locked ? tx("Nâng gói để mở khoảng thời gian này") : undefined}
                    onClick={() => {
                      if (locked) return;
                      if (p.value === "custom") setShowCustom(true);
                      else applyPeriod(p.value);
                    }}
                    className={cn(
                      "flex w-full items-center justify-between px-4 py-2 text-left text-[13px] transition-colors",
                      locked
                        ? "cursor-not-allowed text-muted-foreground opacity-60"
                        : period === p.value
                          ? "bg-primary/10 font-medium text-primary"
                          : "hover:bg-accent",
                    )}
                  >
                    <span>{tx(p.label)}</span>
                    {locked && <Lock className="h-3.5 w-3.5" />}
                  </button>
                );
              })}
              {showCustom && (
                <form
                  className="mt-1 grid gap-2 border-t border-border p-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const data = new FormData(event.currentTarget);
                    const nextFrom = String(data.get("from") ?? "");
                    const nextTo = String(data.get("to") ?? "");
                    if (!nextFrom || !nextTo || nextFrom > nextTo) {
                      setCustomError(tx("Khoảng ngày không hợp lệ"));
                      return;
                    }
                    setCustomError("");
                    applyPeriod("custom", nextFrom, nextTo);
                  }}
                >
                  <label className="grid gap-1 text-[12px] text-muted-foreground">
                    {tx("Từ ngày")}
                    <input
                      type="date"
                      name="from"
                      required
                      defaultValue={from ?? defaults.from}
                      className="h-9 rounded-md border border-input bg-background px-2 text-[13px] text-foreground"
                    />
                  </label>
                  <label className="grid gap-1 text-[12px] text-muted-foreground">
                    {tx("Đến ngày")}
                    <input
                      type="date"
                      name="to"
                      required
                      defaultValue={to ?? defaults.to}
                      className="h-9 rounded-md border border-input bg-background px-2 text-[13px] text-foreground"
                    />
                  </label>
                  {customError && <p role="alert" className="text-[12px] text-destructive">{customError}</p>}
                  <Button type="submit" size="sm">
                    {tx("Áp dụng")}
                  </Button>
                </form>
              )}
            </div>
          )}
        </div>

        <div className="relative group">
          <Button
            variant="outline"
            size="sm"
            disabled={exporting !== null || !canExportReport}
            title={canExportReport ? undefined : tx("Nâng lên Pro để xuất báo cáo")}
          >
            {canExportReport ? <Download className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
            <span>{exporting ? tx("Đang xuất…") : tx("Báo cáo")}</span>
            <ChevronDown className="h-3.5 w-3.5 ml-1" />
          </Button>
          <div
            className={cn(
              "absolute right-0 top-full z-10 mt-1 hidden flex-col gap-1 rounded-md border border-border bg-card p-1 shadow-lg",
              canExportReport && "group-hover:flex group-focus-within:flex",
            )}
          >
            <button
              onClick={() => exportReport("pdf")}
              disabled={exporting !== null}
              className="px-3 py-2 text-left text-[12px] rounded transition-colors hover:bg-accent disabled:opacity-50"
            >
              {exporting === "pdf" ? tx("Đang xuất PDF…") : tx("Xuất PDF")}
            </button>
            <button
              onClick={() => exportReport("excel")}
              disabled={exporting !== null}
              className="px-3 py-2 text-left text-[12px] rounded transition-colors hover:bg-accent disabled:opacity-50"
            >
              {exporting === "excel" ? tx("Đang xuất Excel…") : tx("Xuất Excel")}
            </button>
          </div>
        </div>
      </div>

      {exportError && (
        <p
          role="alert"
          className="w-full rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-[13px] text-destructive"
        >
          {exportError}
        </p>
      )}
    </div>
  );
}
