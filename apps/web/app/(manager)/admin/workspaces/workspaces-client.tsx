"use client";

import { useState, useRef, useTransition } from "react";
import { useRouter, usePathname } from "next/navigation";
import { Search, X, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PLANS } from "@/lib/plan-copy";

type WorkspaceRow = {
  id: string; name: string; ownerEmail: string;
  planTier: "free" | "pro" | "premium" | "enterprise" | null;
  memberCount: number; createdAt: Date;
  ownerPlan: { tier: "free" | "pro" | "premium" | "enterprise";
    usage: { qrTotal: number; scans: number };
    limits: { qrLimit: number; scanQuotaMonthly: number } };
};

const TIER_CLS: Record<string, string> = {
  free: "border-muted bg-muted/50 text-muted-foreground",
  pro: "border-primary/40 bg-primary/10 text-primary",
  premium: "border-primary/60 bg-primary/15 text-primary",
  enterprise: "border-primary bg-primary/20 text-primary font-semibold",
};

function fmtDate(d: Date | string) {
  const dt = typeof d === "string" ? new Date(d) : d;
  return `${dt.getUTCDate()}/${dt.getUTCMonth() + 1}/${dt.getUTCFullYear()}`;
}

function Pagination({ page, total, pageSize, onPage }: {
  page: number; total: number; pageSize: number; onPage: (p: number) => void;
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-between border-t px-4 py-3">
      <span className="text-[12.5px] text-muted-foreground">
        {Math.min((page - 1) * pageSize + 1, total)}–{Math.min(page * pageSize, total)} / {total}
      </span>
      <div className="flex gap-[5px]">
        <button type="button" disabled={page <= 1} onClick={() => onPage(page - 1)}
          className="grid h-[30px] min-w-[30px] place-items-center rounded-[7px] border border-border bg-card px-2 font-mono text-[12.5px] disabled:pointer-events-none disabled:opacity-40">
          <ChevronLeft className="h-[15px] w-[15px]" />
        </button>
        <button type="button" disabled={page >= totalPages} onClick={() => onPage(page + 1)}
          className="grid h-[30px] min-w-[30px] place-items-center rounded-[7px] border border-border bg-card px-2 font-mono text-[12.5px] disabled:pointer-events-none disabled:opacity-40">
          <ChevronRight className="h-[15px] w-[15px]" />
        </button>
      </div>
    </div>
  );
}

export default function AdminWorkspacesClient({
  items, total, page, pageSize, currentSearch,
}: {
  items: WorkspaceRow[]; total: number; page: number; pageSize: number; currentSearch: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();
  const [searchVal, setSearchVal] = useState(currentSearch);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function pushParams(overrides: Record<string, string>) {
    const p = new URLSearchParams();
    const m = { search: currentSearch, page: String(page), ...overrides };
    for (const [k, v] of Object.entries(m)) { if (v) p.set(k, v); }
    startTransition(() => router.push(`${pathname}?${p.toString()}`));
  }

  function handleSearch(val: string) {
    setSearchVal(val);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => pushParams({ search: val, page: "1" }), 350);
  }

  return (
    <div className={cn("flex flex-col gap-3", isPending && "pointer-events-none opacity-70")}>
      <div className="flex h-[34px] max-w-[280px] items-center gap-2 rounded-(--radius) border border-input bg-card px-[11px]">
        <Search className="h-[15px] w-[15px] shrink-0 text-muted-foreground" />
        <input value={searchVal} onChange={(e) => handleSearch(e.target.value)}
          placeholder="Tìm theo tên workspace…"
          className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-muted-foreground" />
        {searchVal && (
          <button type="button" onClick={() => handleSearch("")}>
            <X className="h-3.5 w-3.5 text-muted-foreground hover:text-foreground" />
          </button>
        )}
      </div>
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-[18px]">Workspace</TableHead>
                <TableHead>Chủ sở hữu</TableHead>
                <TableHead>Gói đăng ký</TableHead>
                <TableHead>Gói thực tế</TableHead>
                <TableHead>Thành viên</TableHead>
                <TableHead>QR / hạn mức</TableHead>
                <TableHead>Quét / hạn mức</TableHead>
                <TableHead className="pr-[18px]">Ngày tạo</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((ws) => (
                <TableRow key={ws.id}>
                  <TableCell className="pl-[18px] font-medium">{ws.name}</TableCell>
                  <TableCell className="text-[12.5px] text-muted-foreground">{ws.ownerEmail}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className={cn("text-[11.5px]", TIER_CLS[ws.planTier ?? "free"])}>
                      {PLANS[ws.planTier ?? "free"].name}
                    </Badge>
                  </TableCell>
                  <TableCell>{PLANS[ws.ownerPlan.tier].name}</TableCell>
                  <TableCell className="mono text-[12.5px]">{ws.memberCount}</TableCell>
                  <TableCell className="text-xs">{ws.ownerPlan.usage.qrTotal} / {ws.ownerPlan.limits.qrLimit < 0 ? "∞" : ws.ownerPlan.limits.qrLimit}</TableCell>
                  <TableCell className="text-xs">{ws.ownerPlan.usage.scans} / {ws.ownerPlan.limits.scanQuotaMonthly < 0 ? "∞" : ws.ownerPlan.limits.scanQuotaMonthly}</TableCell>
                  <TableCell className="mono pr-[18px] text-[12px] text-muted-foreground">{fmtDate(ws.createdAt)}</TableCell>
                </TableRow>
              ))}
              {items.length === 0 && (
                <TableRow>
                  <TableCell colSpan={8} className="py-10 text-center text-muted-foreground">Không có workspace</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
          <Pagination page={page} total={total} pageSize={pageSize} onPage={(p) => pushParams({ page: String(p) })} />
        </CardContent>
      </Card>
    </div>
  );
}
