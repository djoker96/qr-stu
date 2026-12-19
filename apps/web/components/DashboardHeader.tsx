"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Calendar, Download, ChevronDown, Lock } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { TrialBadge, useTrialFeature } from "./ProTrial";
import { cn } from "@/lib/utils";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/ui/dropdown-menu";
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
  const trial = useTrialFeature();
  const [reportOpen, setReportOpen] = useState(false);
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
      <div className="ml-auto flex max-w-full flex-wrap items-center justify-end gap-2.5">
        <DropdownMenu
          modal={false}
          open={showPeriodMenu}
          onOpenChange={(open) => {
            setShowPeriodMenu(open);
            if (open) setShowCustom(period === "custom");
          }}
        >
          <DropdownMenuTrigger className={buttonVariants({ variant: "outline", className: "h-10 gap-2 px-3" })}>
            <Calendar className="size-4" />
            <span>{selectedPeriod}</span>
            <ChevronDown className={cn("size-3.5 transition-transform", showPeriodMenu && "rotate-180")} />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-[min(20rem,calc(100vw-2rem))]">
            {periods.map((p) => {
              const locked = !periodAllowed(p.value);
              return (
                <DropdownMenuItem
                  key={p.value}
                  disabled={locked && !trial}
                  closeOnClick={locked || p.value !== "custom"}
                  title={locked ? trial?.label ?? tx("Nâng gói để mở khoảng thời gian này") : undefined}
                  onClick={() => {
                    function selectPeriod() {
                      if (p.value === "custom") {
                        setShowPeriodMenu(true);
                        setShowCustom(true);
                      } else applyPeriod(p.value);
                    }
                    if (locked) trial?.open(selectPeriod);
                    else selectPeriod();
                  }}
                  className={cn(
                    "min-h-9 justify-between px-3",
                    period === p.value && "bg-primary/10 font-medium text-primary-contrast",
                  )}
                >
                  <span>{tx(p.label)}</span>
                  {locked && (trial ? <TrialBadge /> : <Lock className="size-3.5" />)}
                </DropdownMenuItem>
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
                    className="h-10 min-w-0 rounded-lg border border-input bg-background px-2 text-base text-foreground sm:text-sm"
                  />
                </label>
                <label className="grid gap-1 text-[12px] text-muted-foreground">
                  {tx("Đến ngày")}
                  <input
                    type="date"
                    name="to"
                    required
                    defaultValue={to ?? defaults.to}
                    className="h-10 min-w-0 rounded-lg border border-input bg-background px-2 text-base text-foreground sm:text-sm"
                  />
                </label>
                {customError && <p role="alert" className="text-[12px] text-destructive">{customError}</p>}
                <Button type="submit" className="h-10">
                  {tx("Áp dụng")}
                </Button>
              </form>
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu open={reportOpen && canExportReport} onOpenChange={(open) => {
          if (open && !canExportReport) trial?.open(() => setReportOpen(true));
          else setReportOpen(open);
        }}>
          <DropdownMenuTrigger
            className={buttonVariants({ variant: "outline", className: "h-10 gap-2 px-3" })}
            disabled={exporting !== null || (!canExportReport && !trial)}
            title={canExportReport ? undefined : trial?.label ?? tx("Nâng lên Pro để xuất báo cáo")}
          >
            {canExportReport || trial ? <Download className="size-4" /> : <Lock className="size-4" />}
            <span>{exporting ? tx("Đang xuất…") : tx("Báo cáo")}</span>
            {!canExportReport && trial ? <TrialBadge /> : <ChevronDown className="size-3.5" />}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => exportReport("pdf")} disabled={exporting !== null} className="min-h-9">
              {tx("Xuất PDF")}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => exportReport("excel")} disabled={exporting !== null} className="min-h-9">
              {tx("Xuất Excel")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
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
