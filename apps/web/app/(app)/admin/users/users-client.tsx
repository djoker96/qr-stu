"use client";

import { useState, useRef, useTransition } from "react";
import { useRouter, usePathname } from "next/navigation";
import { Search, X, ChevronLeft, ChevronRight, Shield, ShieldOff, Ban, CheckCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

type UserRow = {
  id: string; email: string; name: string | null;
  status: "active" | "suspended" | "deleted";
  isAdmin: boolean; emailVerifiedAt: Date | null; createdAt: Date;
};

const STATUS_CLS: Record<string, string> = {
  active: "border-success/40 bg-success/10 text-success",
  suspended: "border-amber-400/40 bg-amber-400/10 text-amber-600",
  deleted: "border-destructive/40 bg-destructive/8 text-destructive",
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

export default function AdminUsersClient({
  items, total, page, pageSize, currentSearch, currentStatus,
}: {
  items: UserRow[]; total: number; page: number; pageSize: number;
  currentSearch: string; currentStatus: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();
  const [searchVal, setSearchVal] = useState(currentSearch);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function pushParams(overrides: Record<string, string>) {
    const p = new URLSearchParams();
    const m = { search: currentSearch, status: currentStatus, page: String(page), ...overrides };
    for (const [k, v] of Object.entries(m)) { if (v) p.set(k, v); }
    startTransition(() => router.push(`${pathname}?${p.toString()}`));
  }

  function handleSearch(val: string) {
    setSearchVal(val);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => pushParams({ search: val, page: "1" }), 350);
  }

  async function doAction(userId: string, action: "suspend" | "activate" | "toggleAdmin") {
    await fetch(`/api/admin/users/${userId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action }),
    });
    startTransition(() => router.refresh());
  }

  return (
    <div className={cn("flex flex-col gap-3", isPending && "pointer-events-none opacity-70")}>
      <div className="flex flex-wrap items-center gap-[10px]">
        <div className="flex h-[34px] max-w-[280px] flex-1 items-center gap-2 rounded-(--radius) border border-input bg-card px-[11px]">
          <Search className="h-[15px] w-[15px] shrink-0 text-muted-foreground" />
          <input value={searchVal} onChange={(e) => handleSearch(e.target.value)}
            placeholder="Search by email or name…"
            className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-muted-foreground" />
          {searchVal && (
            <button type="button" onClick={() => handleSearch("")}>
              <X className="h-3.5 w-3.5 text-muted-foreground hover:text-foreground" />
            </button>
          )}
        </div>
        <div className="flex gap-1.5">
          {(["", "active", "suspended", "deleted"] as const).map((s) => (
            <button key={s} type="button"
              onClick={() => pushParams({ status: s, page: "1" })}
              className={cn(
                "rounded-[7px] border px-3 py-1.5 text-[12.5px] font-medium transition-colors",
                currentStatus === s
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-card text-muted-foreground hover:text-foreground",
              )}>
              {s === "" ? "All" : s.charAt(0).toUpperCase() + s.slice(1)}
            </button>
          ))}
        </div>
      </div>
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-[18px]">User</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Admin</TableHead>
                <TableHead>Verified</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead className="w-[100px] pr-[18px]">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((u) => (
                <TableRow key={u.id}>
                  <TableCell className="pl-[18px]">
                    <div>
                      <div className="font-medium">{u.email}</div>
                      {u.name && <div className="text-[11.5px] text-muted-foreground">{u.name}</div>}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className={cn("text-[11.5px] font-medium", STATUS_CLS[u.status])}>
                      {u.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {u.isAdmin
                      ? <Badge variant="outline" className="border-primary/40 bg-primary/10 text-[11.5px] text-primary">Admin</Badge>
                      : <span className="text-[12px] text-muted-foreground">—</span>
                    }
                  </TableCell>
                  <TableCell className="text-[12px] text-muted-foreground">{fmtDate(u.emailVerifiedAt)}</TableCell>
                  <TableCell className="font-mono text-[12px] text-muted-foreground">{fmtDate(u.createdAt)}</TableCell>
                  <TableCell className="pr-[18px]">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      {u.status === "active"
                        ? <button type="button" title="Suspend" onClick={() => doAction(u.id, "suspend")}><Ban className="size-[15px] hover:text-destructive" /></button>
                        : <button type="button" title="Activate" onClick={() => doAction(u.id, "activate")}><CheckCircle className="size-[15px] hover:text-primary" /></button>
                      }
                      <button type="button" title={u.isAdmin ? "Remove admin" : "Make admin"} onClick={() => doAction(u.id, "toggleAdmin")}>
                        {u.isAdmin
                          ? <ShieldOff className="size-[15px] hover:text-amber-500" />
                          : <Shield className="size-[15px] hover:text-primary" />
                        }
                      </button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {items.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">No users found</TableCell>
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
