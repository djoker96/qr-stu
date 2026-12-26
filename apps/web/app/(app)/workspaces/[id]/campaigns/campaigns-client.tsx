"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Search, RefreshCw, X } from "lucide-react";
import styles from "./campaigns.module.css";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useOptionalLocale } from "@/lib/intl-client";
import { dashboardText } from "@/lib/dashboard-copy";

const fmtDate = (date: string | null, locale: string) => date ? new Date(date).toLocaleDateString(locale, { timeZone: "UTC" }) : "—";

interface Campaign {
  id: string;
  name: string;
  description: string | null;
  status: "draft" | "active" | "ended";
  startDate: string | null;
  endDate: string | null;
  createdAt: string;
}

export default function CampaignsClient({ workspaceId }: { workspaceId: string }) {
  const locale = useOptionalLocale();
  const tx = (value: string) => dashboardText(locale, value);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  const input = useRef<HTMLInputElement>(null);
  const [offset, setOffset] = useState(0);
  const [total, setTotal] = useState(0);
  const [refresh, setRefresh] = useState(0);
  const size = 20;
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setLoading(true);
    setError(null);
    const timer = setTimeout(async () => {
      try {
        const q = new URLSearchParams({ offset: String(offset), limit: String(size) });
        if (search.trim()) q.set("search", search.trim());
        if (status) q.set("status", status);
        const res = await fetch(`/api/workspaces/${workspaceId}/campaigns?${q}`, { signal });
        if (!res.ok) throw new Error("failed");
        const data = await res.json();
        if (signal.aborted) return;
        setCampaigns(data.campaigns);
        setTotal(data.total);
        if (offset && offset >= data.total) setOffset(0);
      } catch {
        if (!signal.aborted) setError(dashboardText(locale, "Không tải được danh sách chiến dịch."));
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    }, search ? 250 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [workspaceId, status, search, offset, refresh, locale]);

  const statusBadge = (s: Campaign["status"]) => {
    const map = {
      draft: { label: tx("Nháp"), variant: "outline" as const },
      active: { label: tx("Đang chạy"), variant: "default" as const },
      ended: { label: tx("Kết thúc"), variant: "secondary" as const },
    };
    const info = map[s];
    return <Badge variant={info.variant} className="text-[11px]">{info.label}</Badge>;
  };

  return (
    <div className={styles.list}>
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex h-10 min-w-40 flex-1 items-center gap-2 rounded-lg border bg-card px-3 focus-within:ring-2 focus-within:ring-ring max-md:h-11">
          <Search className="size-4 text-muted-foreground" />
          <input type="search" ref={input} className="min-w-0 flex-1 text-base outline-none md:text-sm [&::-webkit-search-cancel-button]:hidden"
            aria-label={tx("Tìm tên...")} placeholder={tx("Tìm tên...")} value={search}
            onChange={e => { setSearch(e.target.value); setOffset(0); }} />
          {search && <button aria-label={tx("Xoá tìm kiếm")} onClick={() => { setSearch(""); setOffset(0); input.current?.focus(); }}>
            <X className="size-4" />
          </button>}
        </div>
        <Button className="h-10 max-md:h-11" variant="outline" onClick={() => setRefresh(n => n+1)} disabled={loading}>
          <RefreshCw className={loading ? "motion-safe:animate-spin" : ""} />{tx("Làm mới")}
        </Button>
      </div>
      <div className={styles.filters} role="group" aria-label={tx("Trạng thái")}>
        {[["", "Tất cả trạng thái"], ["draft", "Nháp"], ["active", "Đang chạy"], ["ended", "Kết thúc"]].map(([key, label]) => (
          <button key={key} aria-pressed={status === key} onClick={() => { setStatus(key!); setOffset(0); }}>
            {tx(label!)}
          </button>
        ))}
      </div>
      <div aria-busy={loading} className={styles.results}>
      {error ? (
        <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-[13px] text-destructive">
          {error}
        </div>
      ) : loading && !campaigns.length ? (
        <div className="text-[13px] text-muted-foreground">{tx("Đang tải...")}</div>
      ) : campaigns.length === 0 ? (
        <div className="text-center text-[13px] text-muted-foreground py-10">{tx(search || status ? "Không có kết quả phù hợp." : "Chưa có chiến dịch nào.")}</div>
      ) : (
        <div className="rounded-[var(--radius)] border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{tx("Tên")}</TableHead>
                <TableHead>{tx("Trạng thái")}</TableHead>
                <TableHead>{tx("Bắt đầu")}</TableHead>
                <TableHead>{tx("Kết thúc")}</TableHead>
                <TableHead>{tx("Ngày tạo")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody key={campaigns.map(c => c.id).join(",")}>
              {campaigns.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="max-w-0">
                    <Link href={`/workspaces/${workspaceId}/campaigns/${c.id}`}>
                      <div className="truncate font-semibold text-[13px] hover:underline">{c.name}</div>
                    </Link>
                    {c.description && <div className="truncate text-[11.5px] text-muted-foreground">{c.description}</div>}
                    <div className={styles.dates}>
                      {fmtDate(c.startDate, locale)} – {fmtDate(c.endDate, locale)}
                    </div>
                  </TableCell>
                  <TableCell>{statusBadge(c.status)}</TableCell>
                  <TableCell className="text-[13px]">{fmtDate(c.startDate, locale)}</TableCell>
                  <TableCell className="text-[13px]">{fmtDate(c.endDate, locale)}</TableCell>
                  <TableCell className="text-[12.5px] text-muted-foreground">{new Date(c.createdAt).toLocaleDateString(locale)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      </div>
      {!error && total > size && (
        <div className="flex items-center justify-end gap-3 text-sm">
          <span>{offset+1}–{Math.min(offset+size,total)} / {total}</span>
          <Button variant="outline" disabled={loading || !offset} onClick={() => setOffset(offset-size)}>{tx("Trang trước")}</Button>
          <Button variant="outline" disabled={loading || offset+size >= total} onClick={() => setOffset(offset+size)}>{tx("Trang sau")}</Button>
        </div>
      )}
    </div>
  );
}
