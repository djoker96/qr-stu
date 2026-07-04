"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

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
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  const fetchCampaigns = useCallback(async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams();
      if (search) q.set("search", search);
      if (status) q.set("status", status);
      const res = await fetch(`/api/workspaces/${workspaceId}/campaigns?${q}`);
      if (!res.ok) throw new Error("failed");
      const data = await res.json();
      setCampaigns(data.campaigns ?? []);
    } catch {
      setError("Không tải được danh sách chiến dịch.");
    } finally {
      setLoading(false);
    }
  }, [workspaceId, search, status]);

  useEffect(() => { fetchCampaigns(); }, [fetchCampaigns]);

  const statusBadge = (s: Campaign["status"]) => {
    const map = {
      draft: { label: "Nháp", variant: "outline" as const },
      active: { label: "Đang chạy", variant: "default" as const },
      ended: { label: "Kết thúc", variant: "secondary" as const },
    };
    const info = map[s];
    return <Badge variant={info.variant} className="text-[11px]">{info.label}</Badge>;
  };

  return (
    <div className="flex flex-col gap-6">
      <Link href={`/workspaces/${workspaceId}/campaigns/new`}>
        <Button>Tạo chiến dịch</Button>
      </Link>

      <div className="flex items-center gap-2">
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm tên..." className="max-w-xs text-sm" />
        <div className="relative">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="h-8 appearance-none rounded-lg border border-input bg-transparent pl-2.5 pr-8 text-sm text-foreground outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
          >
            <option value="">Tất cả trạng thái</option>
            <option value="draft">Nháp</option>
            <option value="active">Đang chạy</option>
            <option value="ended">Kết thúc</option>
          </select>
          <svg
            className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 size-4 text-muted-foreground"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </div>
        <Button variant="outline" onClick={fetchCampaigns}>Làm mới</Button>
      </div>

      {error && (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-[13px] text-destructive">
          {error}
        </div>
      )}

      {loading ? (
        <div className="text-[13px] text-muted-foreground">Đang tải...</div>
      ) : campaigns.length === 0 ? (
        <div className="text-center text-[13px] text-muted-foreground py-10">Chưa có chiến dịch nào.</div>
      ) : (
        <div className="rounded-[var(--radius)] border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tên</TableHead>
                <TableHead>Trạng thái</TableHead>
                <TableHead>Bắt đầu</TableHead>
                <TableHead>Kết thúc</TableHead>
                <TableHead>Ngày tạo</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {campaigns.map((c) => (
                <TableRow key={c.id}>
                  <TableCell>
                    <Link href={`/workspaces/${workspaceId}/campaigns/${c.id}`}>
                      <div className="font-semibold text-[13px] hover:underline">{c.name}</div>
                    </Link>
                    {c.description && <div className="text-[11.5px] text-muted-foreground">{c.description}</div>}
                  </TableCell>
                  <TableCell>{statusBadge(c.status)}</TableCell>
                  <TableCell className="text-[13px]">{c.startDate ? new Date(c.startDate).toLocaleDateString("vi-VN") : "—"}</TableCell>
                  <TableCell className="text-[13px]">{c.endDate ? new Date(c.endDate).toLocaleDateString("vi-VN") : "—"}</TableCell>
                  <TableCell className="text-[12.5px] text-muted-foreground">{new Date(c.createdAt).toLocaleDateString("vi-VN")}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}