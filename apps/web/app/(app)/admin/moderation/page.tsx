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
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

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
  pending: "bg-yellow-100 text-yellow-800",
  dismissed: "bg-gray-100 text-gray-800",
  taken_down: "bg-red-100 text-red-800",
};

export default function ModerationPage() {
  const [items, setItems] = useState<FlagItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("pending");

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
      } else {
        const err = await res.json();
        alert(err.error ?? "Failed");
      }
    } catch {}
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">QR Moderation</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {items.length} flagged QR codes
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

      <Card>
        <CardHeader><CardTitle className="text-sm">Flagged QR Codes</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>QR Name</TableHead>
                <TableHead>Workspace</TableHead>
                <TableHead>Flagged by</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">Loading...</TableCell>
                </TableRow>
              ) : items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">No flags found</TableCell>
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
                            className="text-green-600"
                            onClick={() => handleAction(item.id, "dismiss")}
                          >
                            Dismiss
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
