"use client";

import { useRouter } from "next/navigation";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { AuditEntry } from "./page.tsx";

interface Props {
  log: AuditEntry[];
  total: number;
  page: number;
  limit: number;
  actions: string[];
  currentAction: string | null;
  actorMap: Record<string, { email: string; name: string | null }>;
  wsMap: Record<string, { id: string; name: string }>;
}

// Màu theo ý nghĩa hành động (tạo / sửa / xoá), không phải mỗi action một sắc cầu vồng —
// token dùng chung nên tự đúng ở cả light lẫn dark.
const ACTION_COLORS: Record<string, string> = {
  "qr:create": "bg-success/12 text-success",
  "qr:update": "bg-primary/15 text-primary",
  "qr:delete": "bg-destructive/12 text-destructive",
  "member:invite": "bg-success/12 text-success",
  "member:role": "bg-warning/15 text-warning",
  "apikey:create": "bg-success/12 text-success",
  "apikey:revoke": "bg-destructive/12 text-destructive",
};

function actionColor(action: string): string {
  return ACTION_COLORS[action] ?? "bg-secondary text-secondary-foreground";
}

function fmtDate(iso: Date): string {
  return new Date(iso).toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

export function AdminAuditClient({
  log,
  total,
  page,
  limit,
  actions,
  currentAction,
  actorMap,
  wsMap,
}: Props) {
  const router = useRouter();
  const totalPages = Math.max(1, Math.ceil(total / limit));

  function setFilter(action: string | null) {
    const params = new URLSearchParams();
    if (action) params.set("action", action);
    if (page > 1) params.set("page", String(page));
    router.push(`/admin/audit?${params.toString()}`);
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Nhật ký quản trị</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {total} mục &middot; Trang {page}/{totalPages}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            className="rounded-lg border px-3 py-1.5 text-sm bg-background"
            value={currentAction ?? ""}
            onChange={(e) => setFilter(e.target.value || null)}
          >
            <option value="">Tất cả thao tác</option>
            {actions.map((a) => (
              <option key={a} value={a}>{a}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="rounded-lg border overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[160px]">Thời điểm</TableHead>
              <TableHead className="w-[200px]">Workspace</TableHead>
              <TableHead className="w-[180px]">Người thao tác</TableHead>
              <TableHead className="w-[140px]">Thao tác</TableHead>
              <TableHead>Đối tượng</TableHead>
              <TableHead>Chi tiết</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {log.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                  Chưa có nhật ký phù hợp
                </TableCell>
              </TableRow>
            ) : (
              log.map((entry) => (
                <TableRow key={entry.id}>
                  <TableCell className="font-mono text-[12px] whitespace-nowrap">
                    {fmtDate(entry.createdAt)}
                  </TableCell>
                  <TableCell className="text-[13px]">
                    {entry.workspaceId ? wsMap[entry.workspaceId]?.name ?? entry.workspaceId.slice(0, 8) : "Hệ thống"}
                  </TableCell>
                  <TableCell className="text-[13px]">
                    {actorMap[entry.actorEmail]?.name ?? entry.actorEmail}
                    <span className="block text-[11px] text-muted-foreground">
                      {entry.actorEmail}
                    </span>
                  </TableCell>
                  <TableCell>
                    <Badge className={`text-[11px] font-mono ${actionColor(entry.action)}`}>
                      {entry.action}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-[12px] font-mono text-muted-foreground">
                    {entry.targetType ? `${entry.targetType}:${(entry.targetId ?? "").slice(0, 8)}` : "—"}
                  </TableCell>
                  <TableCell className="text-[12px] text-muted-foreground max-w-[200px] truncate">
                    {entry.metadata && Object.keys(entry.metadata).length > 0
                      ? JSON.stringify(entry.metadata).slice(0, 100)
                      : "—"}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => {
              const params = new URLSearchParams();
              if (currentAction) params.set("action", currentAction);
              params.set("page", String(page - 1));
              router.push(`/admin/audit?${params.toString()}`);
            }}
          >
            Trang trước
          </Button>
          <span className="text-sm text-muted-foreground">
            Trang {page}/{totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => {
              const params = new URLSearchParams();
              if (currentAction) params.set("action", currentAction);
              params.set("page", String(page + 1));
              router.push(`/admin/audit?${params.toString()}`);
            }}
          >
            Trang sau
          </Button>
        </div>
      )}
    </div>
  );
}
