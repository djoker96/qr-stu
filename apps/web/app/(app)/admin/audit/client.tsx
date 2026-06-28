"use client";

import { useState } from "react";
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

const ACTION_COLORS: Record<string, string> = {
  "qr:create": "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
  "qr:update": "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
  "qr:delete": "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
  "member:invite": "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400",
  "member:role": "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400",
  "apikey:create": "bg-cyan-100 text-cyan-800 dark:bg-cyan-900/30 dark:text-cyan-400",
  "apikey:revoke": "bg-rose-100 text-rose-800 dark:bg-rose-900/30 dark:text-rose-400",
};

function actionColor(action: string): string {
  return ACTION_COLORS[action] ?? "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300";
}

function fmtDate(iso: Date): string {
  return new Date(iso).toLocaleString("vi-VN", {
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
  const totalPages = Math.ceil(total / limit);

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
          <h1 className="text-2xl font-bold">Audit Log</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {total} entries &middot; Page {page}/{totalPages}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            className="rounded-lg border px-3 py-1.5 text-sm bg-background"
            value={currentAction ?? ""}
            onChange={(e) => setFilter(e.target.value || null)}
          >
            <option value="">All actions</option>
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
              <TableHead className="w-[160px]">Time</TableHead>
              <TableHead className="w-[200px]">Workspace</TableHead>
              <TableHead className="w-[180px]">Actor</TableHead>
              <TableHead className="w-[140px]">Action</TableHead>
              <TableHead>Target</TableHead>
              <TableHead>Details</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {log.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                  No audit entries found
                </TableCell>
              </TableRow>
            ) : (
              log.map((entry) => (
                <TableRow key={entry.id}>
                  <TableCell className="font-mono text-[12px] whitespace-nowrap">
                    {fmtDate(entry.createdAt)}
                  </TableCell>
                  <TableCell className="text-[13px]">
                    {wsMap[entry.workspaceId]?.name ?? entry.workspaceId.slice(0, 8)}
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
            Previous
          </Button>
          <span className="text-sm text-muted-foreground">
            Page {page} of {totalPages}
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
            Next
          </Button>
        </div>
      )}
    </div>
  );
}
