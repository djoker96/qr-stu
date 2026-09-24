"use client";

import { useTransition } from "react";
import { useRouter, usePathname } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PLANS } from "@/lib/plan-copy";

type SubRow = {
  id: string; workspaceId: string; workspaceName: string;
  planTier: "free" | "pro" | "premium" | "enterprise";
  status: "trialing" | "active" | "past_due" | "grace" | "cancelled" | "expired";
  billingCycle: string; currency: string; paymentProvider: string | null;
  pendingTier: string | null; pendingCycle: string | null;
  currentPeriodEnd: Date | null; cancelAtPeriodEnd: boolean; createdAt: Date;
};

const TIER_CLS: Record<string, string> = {
  free: "border-muted bg-muted/50 text-muted-foreground",
  pro: "border-primary/40 bg-primary/10 text-primary",
  premium: "border-primary/60 bg-primary/15 text-primary",
  enterprise: "border-primary bg-primary/20 text-primary font-semibold",
};

const STATUS_CLS: Record<string, string> = {
  active: "border-success/40 bg-success/10 text-success",
  trialing: "border-primary/40 bg-primary/10 text-primary",
  past_due: "border-warning/40 bg-warning/12 text-warning",
  grace: "border-warning/40 bg-warning/12 text-warning",
  cancelled: "border-muted bg-muted/50 text-muted-foreground",
  expired: "border-destructive/40 bg-destructive/8 text-destructive",
};

function fmtDate(d: Date | string | null) {
  if (!d) return "—";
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
          className="grid h-[30px] min-w-[30px] place-items-center rounded-[7px] border border-border bg-card px-2 disabled:pointer-events-none disabled:opacity-40">
          <ChevronLeft className="h-[15px] w-[15px]" />
        </button>
        <button type="button" disabled={page >= totalPages} onClick={() => onPage(page + 1)}
          className="grid h-[30px] min-w-[30px] place-items-center rounded-[7px] border border-border bg-card px-2 disabled:pointer-events-none disabled:opacity-40">
          <ChevronRight className="h-[15px] w-[15px]" />
        </button>
      </div>
    </div>
  );
}

export default function AdminBillingClient({
  items, total, page, pageSize, currentTier, currentStatus,
}: {
  items: SubRow[]; total: number; page: number; pageSize: number;
  currentTier: string; currentStatus: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();

  function pushParams(overrides: Record<string, string>) {
    const p = new URLSearchParams();
    const m = { tier: currentTier, status: currentStatus, page: String(page), ...overrides };
    for (const [k, v] of Object.entries(m)) { if (v) p.set(k, v); }
    startTransition(() => router.push(`${pathname}?${p.toString()}`));
  }

  return (
    <div className={cn("flex flex-col gap-3", isPending && "pointer-events-none opacity-70")}>
      <div className="flex flex-wrap gap-3">
        <div className="flex items-center gap-1.5">
          <span className="text-[12px] text-muted-foreground">Gói:</span>
          {(["", "free", "pro", "premium", "enterprise"] as const).map((t) => (
            <button key={t} type="button"
              onClick={() => pushParams({ tier: t, page: "1" })}
              className={cn(
                "rounded-[7px] border px-2.5 py-1.5 text-[12px] font-medium transition-colors",
                currentTier === t
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-card text-muted-foreground hover:text-foreground",
              )}>
              {t === "" ? "Tất cả" : PLANS[t].name}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-[12px] text-muted-foreground">Trạng thái:</span>
          {(["", "active", "trialing", "past_due", "grace", "cancelled", "expired"] as const).map((s) => (
            <button key={s} type="button"
              onClick={() => pushParams({ status: s, page: "1" })}
              className={cn(
                "rounded-[7px] border px-2.5 py-1.5 text-[12px] font-medium transition-colors",
                currentStatus === s
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-card text-muted-foreground hover:text-foreground",
              )}>
              {s === "" ? "Tất cả" : s}
            </button>
          ))}
        </div>
      </div>
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-[18px]">Workspace</TableHead>
                <TableHead>Gói</TableHead>
                <TableHead>Trạng thái</TableHead>
                <TableHead>Hạn dùng</TableHead>
                <TableHead>Chu kỳ</TableHead>
                <TableHead>Cổng</TableHead>
                <TableHead>Tiền tệ</TableHead>
                <TableHead className="pr-[18px]">Lịch đổi/hủy</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((sub) => (
                <TableRow key={sub.id}>
                  <TableCell className="pl-[18px] font-medium">{sub.workspaceName}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className={cn("text-[11.5px]", TIER_CLS[sub.planTier])}>{PLANS[sub.planTier].name}</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className={cn("text-[11.5px]", STATUS_CLS[sub.status])}>{sub.status}</Badge>
                  </TableCell>
                  <TableCell className="mono text-[12px] text-muted-foreground">{fmtDate(sub.currentPeriodEnd)}</TableCell>
                  <TableCell>{sub.billingCycle}</TableCell>
                  <TableCell>{sub.paymentProvider ?? "—"}</TableCell>
                  <TableCell>{sub.currency}</TableCell>
                  <TableCell className="pr-[18px] text-xs">{sub.cancelAtPeriodEnd ? "Hủy cuối kỳ" : sub.pendingTier ? `${sub.pendingTier} / ${sub.pendingCycle ?? sub.billingCycle}` : "—"}</TableCell>
                </TableRow>
              ))}
              {items.length === 0 && (
                <TableRow>
                  <TableCell colSpan={8} className="py-10 text-center text-muted-foreground">Chưa có đăng ký gói</TableCell>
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
