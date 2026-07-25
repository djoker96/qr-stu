"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ShieldCheck, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

interface FlagItem {
  id: string;
  qrId: string;
  qrName: string | null;
  qrStatus: string | null;
  workspaceId: string | null;
  flaggedByEmail: string;
  reason: string;
  status: string;
  reviewedByEmail: string | null;
  createdAt: string;
}

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-warning/15 text-warning",
  dismissed: "bg-secondary text-secondary-foreground",
  taken_down: "bg-destructive/12 text-destructive",
};

export default function ModerationPage() {
  const [items, setItems] = useState<FlagItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("pending");
  const [error, setError] = useState("");

  const fetchFlags = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/moderation?status=${filter}`);
      const data = await res.json();
      setItems(data.items ?? []);
    } catch {} finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => { fetchFlags(); }, [fetchFlags]);

  async function handleAction(flagId: string, action: "dismiss" | "take_down") {
    try {
      const res = await fetch("/api/admin/moderation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ flagId, action }),
      });
      if (res.ok) {
        setItems((prev) => prev.filter((i) => i.id !== flagId));
        setError("");
      } else {
        const err = await res.json();
        setError(err.error ?? "Không thực hiện được thao tác. Thử lại sau.");
      }
    } catch {
      setError("Mất kết nối tới máy chủ. Thử lại sau.");
    }
  }

  return (
    <div className="flex w-full max-w-[1400px] flex-col gap-5 p-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <div className="mb-0.5 text-[13px] text-muted-foreground">System</div>
          <h1 className="text-[23px] font-semibold tracking-tight">Kiểm duyệt QR</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {items.length} mã QR bị báo cáo
          </p>
        </div>
        <select
          className="rounded-lg border px-3 py-1.5 text-sm bg-background"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="pending">Pending review</option>
          <option value="dismissed">Dismissed</option>
          <option value="taken_down">Taken down</option>
          <option value="">All</option>
        </select>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-3 text-sm text-destructive"
        >
          <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError("")}
            className="ml-auto text-[12px] font-medium underline-offset-2 hover:underline"
          >
            Đóng
          </button>
        </div>
      )}

      <Card>
        <CardHeader><CardTitle className="text-sm">Mã QR bị báo cáo</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ngày</TableHead>
                <TableHead>Tên QR</TableHead>
                <TableHead>Workspace</TableHead>
                <TableHead>Người báo cáo</TableHead>
                <TableHead>Lý do</TableHead>
                <TableHead>Trạng thái</TableHead>
                <TableHead className="text-right">Hành động</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>
                    {Array.from({ length: 7 }).map((__, c) => (
                      <TableCell key={c}>
                        <Skeleton className="h-3.5" style={{ width: `${45 + ((i + c) % 5) * 11}%` }} />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-12">
                    <div className="flex flex-col items-center gap-2 text-center">
                      <span className="grid size-10 place-items-center rounded-xl bg-success/12 text-success">
                        <ShieldCheck className="size-5" />
                      </span>
                      <p className="text-[15px] font-medium">Không có báo cáo nào chờ xử lý</p>
                      <p className="measure text-[13px] text-muted-foreground">
                        Mã QR bị người dùng gắn cờ sẽ xuất hiện ở đây kèm lý do, để bạn giữ lại hoặc gỡ xuống.
                      </p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-mono text-[12px]">
                      {new Date(item.createdAt).toLocaleDateString("vi-VN")}
                    </TableCell>
                    <TableCell className="text-[13px] font-medium">
                      {item.qrName ?? item.qrId.slice(0, 8)}
                    </TableCell>
                    <TableCell className="font-mono text-[12px]">
                      {item.workspaceId?.slice(0, 8) ?? "—"}
                    </TableCell>
                    <TableCell className="text-[12px]">{item.flaggedByEmail}</TableCell>
                    <TableCell className="text-[12px] max-w-[200px] truncate">{item.reason}</TableCell>
                    <TableCell>
                      <Badge className={`text-[11px] ${STATUS_COLORS[item.status] ?? ""}`}>
                        {item.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {item.status === "pending" && (
                        <div className="flex gap-1 justify-end">
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-success"
                            onClick={() => handleAction(item.id, "dismiss")}
                          >
                            Bỏ qua
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => {
                              if (confirm(`Take down QR "${item.qrName ?? item.qrId}"?`)) {
                                handleAction(item.id, "take_down");
                              }
                            }}
                          >
                            Take down
                          </Button>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
