"use client";

import { useState } from "react";
import { Calendar, Download, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface DashboardHeaderProps {
  greeting: string;
  userName: string;
  workspaceId: string;
}

export default function DashboardHeader({ greeting, userName, workspaceId }: DashboardHeaderProps) {
  const [period, setPeriod] = useState("30");
  const [showPeriodMenu, setShowPeriodMenu] = useState(false);

  const periods = [
    { label: "30 ngày qua", value: "30" },
    { label: "7 ngày qua", value: "7" },
    { label: "Hôm qua", value: "1" },
    { label: "Toàn bộ thời gian", value: "all" },
    { label: "Tuỳ chỉnh ngày", value: "custom" },
  ];

  async function exportReport(format: "pdf" | "excel") {
    try {
      const response = await fetch(`/api/workspaces/${workspaceId}/reports/export`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ format, period }),
      });

      if (!response.ok) throw new Error("Export failed");

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `report-${period}days.${format === "pdf" ? "pdf" : "xlsx"}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Export error:", err);
      alert("Không thể xuất báo cáo");
    }
  }

  const selectedPeriod = periods.find((p) => p.value === period)?.label ?? "30 ngày qua";

  return (
    <div className="flex flex-wrap items-end gap-3.5">
      <div>
        <div className="mb-0.5 text-[13px] text-muted-foreground">Workspace</div>
        <h1 className="text-[23px] font-semibold tracking-tight">
          {greeting}, {userName} 👋
        </h1>
      </div>
      <div className="ml-auto flex gap-2.5">
        <div className="relative">
          <button
            onClick={() => setShowPeriodMenu(!showPeriodMenu)}
            className="flex items-center gap-2 rounded-md border border-border bg-background px-3 py-[9px] text-[13px] font-medium text-foreground transition-colors hover:bg-accent"
          >
            <Calendar className="h-4 w-4" />
            <span>{selectedPeriod}</span>
            <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", showPeriodMenu && "rotate-180")} />
          </button>
          {showPeriodMenu && (
            <div className="absolute right-0 top-full mt-1 w-48 rounded-md border border-border bg-card shadow-lg z-10">
              {periods.map((p) => (
                <button
                  key={p.value}
                  onClick={() => {
                    setPeriod(p.value);
                    setShowPeriodMenu(false);
                  }}
                  className={cn(
                    "block w-full px-4 py-2 text-left text-[13px] transition-colors",
                    period === p.value ? "bg-primary/10 font-medium text-primary" : "hover:bg-accent",
                  )}
                >
                  {p.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="relative group">
          <Button variant="outline" size="sm">
            <Download className="h-4 w-4" />
            <span>Báo cáo</span>
            <ChevronDown className="h-3.5 w-3.5 ml-1" />
          </Button>
          <div className="absolute right-0 top-full mt-1 hidden group-hover:flex flex-col gap-1 rounded-md border border-border bg-card shadow-lg p-1 z-10">
            <button
              onClick={() => exportReport("pdf")}
              className="px-3 py-2 text-left text-[12px] rounded hover:bg-accent transition-colors"
            >
              Xuất PDF
            </button>
            <button
              onClick={() => exportReport("excel")}
              className="px-3 py-2 text-left text-[12px] rounded hover:bg-accent transition-colors"
            >
              Xuất Excel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
