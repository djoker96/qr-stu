"use client";

import { useState } from "react";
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
import type { QuotaAlert } from "@qr/billing-core";

interface Incident {
  id: string;
  type: string;
  severity: string;
  title: string;
  description: string | null;
  status: string;
  createdAt: string;
  resolvedAt: string | null;
}

interface Props {
  incidents: Incident[];
  quotaAlerts: QuotaAlert[];
}

// Token thay cho bảng màu cứng: bản cũ không có biến thể dark nên chữ đậm nằm trên nền sáng ở dark mode.
const STATUS_COLORS: Record<string, string> = {
  investigating: "bg-warning/15 text-warning",
  identified: "bg-warning/15 text-warning",
  monitoring: "bg-primary/15 text-primary",
  resolved: "bg-success/12 text-success",
};

const SEVERITY_COLORS: Record<string, string> = {
  critical: "bg-destructive/12 text-destructive",
  major: "bg-warning/15 text-warning",
  minor: "bg-secondary text-secondary-foreground",
};

export function SlaDashboardClient({ incidents, quotaAlerts }: Props) {
  const [creating, setCreating] = useState(false);
  const [newIncident, setNewIncident] = useState({ type: "outage", severity: "major", title: "", description: "" });

  async function createIncident() {
    if (!newIncident.title.trim()) return;
    try {
      const res = await fetch("/api/admin/incidents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newIncident),
      });
      if (res.ok) {
        window.location.reload();
      }
    } catch {}
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">SLA & Monitoring</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {incidents.length} incidents · {quotaAlerts.length} quota alerts
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => setCreating(!creating)}>
          {creating ? "Cancel" : "Report Incident"}
        </Button>
      </div>

      {creating && (
        <Card>
          <CardHeader><CardTitle className="text-sm">New Incident</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-3">
              <select
                className="rounded-lg border px-3 py-1.5 text-sm bg-background"
                value={newIncident.type}
                onChange={(e) => setNewIncident((p) => ({ ...p, type: e.target.value }))}
              >
                <option value="outage">Outage</option>
                <option value="degradation">Degradation</option>
                <option value="maintenance">Maintenance</option>
              </select>
              <select
                className="rounded-lg border px-3 py-1.5 text-sm bg-background"
                value={newIncident.severity}
                onChange={(e) => setNewIncident((p) => ({ ...p, severity: e.target.value }))}
              >
                <option value="critical">Critical</option>
                <option value="major">Major</option>
                <option value="minor">Minor</option>
              </select>
              <input
                className="flex-1 rounded-lg border px-3 py-1.5 text-sm bg-background"
                placeholder="Incident title"
                value={newIncident.title}
                onChange={(e) => setNewIncident((p) => ({ ...p, title: e.target.value }))}
              />
              <Button size="sm" onClick={createIncident}>Create</Button>
            </div>
            <input
              className="w-full rounded-lg border px-3 py-1.5 text-sm bg-background"
              placeholder="Description (optional)"
              value={newIncident.description}
              onChange={(e) => setNewIncident((p) => ({ ...p, description: e.target.value }))}
            />
          </CardContent>
        </Card>
      )}

      {/* Incidents table */}
      <Card>
        <CardHeader><CardTitle className="text-sm">Service Incidents</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Severity</TableHead>
                <TableHead>Title</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {incidents.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">No incidents</TableCell>
                </TableRow>
              ) : (
                incidents.map((inc) => (
                  <TableRow key={inc.id}>
                    <TableCell className="font-mono text-[12px]">{new Date(inc.createdAt).toLocaleDateString("vi-VN")}</TableCell>
                    <TableCell><Badge className="text-[11px]">{inc.type}</Badge></TableCell>
                    <TableCell><Badge className={`text-[11px] ${SEVERITY_COLORS[inc.severity] ?? ""}`}>{inc.severity}</Badge></TableCell>
                    <TableCell className="text-[13px]">{inc.title}</TableCell>
                    <TableCell><Badge className={`text-[11px] ${STATUS_COLORS[inc.status] ?? ""}`}>{inc.status}</Badge></TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Quota alerts */}
      {quotaAlerts.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-sm">Quota Alerts</CardTitle></CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Workspace</TableHead>
                  <TableHead>Tier</TableHead>
                  <TableHead>Usage</TableHead>
                  <TableHead>Warnings</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {quotaAlerts.map((alert, i) => (
                  <TableRow key={i}>
                    <TableCell className="text-[13px] font-mono">{alert.workspaceId.slice(0, 8)}</TableCell>
                    <TableCell><Badge className="text-[11px]">{alert.tier}</Badge></TableCell>
                    <TableCell className="text-[12px]">{alert.usage.scanCount}/{alert.limits.scanQuotaMonthly}</TableCell>
                    <TableCell className="text-[12px] text-amber-600">
                      {alert.warnings.map((w, j) => <div key={j}>{w}</div>)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
