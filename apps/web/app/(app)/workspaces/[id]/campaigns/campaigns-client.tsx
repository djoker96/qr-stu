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
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [submitting, setSubmitting] = useState(false);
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

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    try {
      const body: Record<string, unknown> = {
        name: name.trim(),
        description: desc.trim() || undefined,
        startDate: start || undefined,
        endDate: end || undefined,
      };
      const res = await fetch(`/api/workspaces/${workspaceId}/campaigns`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "failed");
      }
      setName(""); setDesc(""); setStart(""); setEnd("");
      await fetchCampaigns();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Tạo chiến dịch thất bại.");
    } finally {
      setSubmitting(false);
    }
  }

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
      <form onSubmit={submit} className="rounded-[var(--radius)] border p-4 grid gap-3 sm:grid-cols-[2fr_2fr_1fr_1fr_auto]">
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Tên chiến dịch *" required />
        <Input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Mô tả (tuỳ chọn)" />
        <Input type="date" value={start} onChange={(e) => setStart(e.target.value)} />
        <Input type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
        <Button type="submit" disabled={submitting || !name.trim()}>
          {submitting ? "Đang tạo..." : "Tạo"}
        </Button>
      </form>

      <div className="flex items-center gap-2">
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm tên..." className="max-w-xs" />
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-md border px-3 py-2 text-[13px]"
          style={{ borderColor: "var(--border)", background: "var(--card)" }}
        >
          <option value="">Tất cả trạng thái</option>
          <option value="draft">Nháp</option>
          <option value="active">Đang chạy</option>
          <option value="ended">Kết thúc</option>
        </select>
        <Button variant="outline" size="sm" onClick={fetchCampaigns}>Làm mới</Button>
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