"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export type MemberRole = string;

export interface Member {
  userId: string;
  role: MemberRole;
  email: string;
  name?: string | null;
  joinedAt?: Date;
}

export interface PendingInvite {
  id: string;
  email: string;
  role: MemberRole;
  expiresAt: Date;
  createdAt: Date;
}

export interface AuditEntry {
  id: string;
  actorEmail: string;
  action: string;
  targetId: string | null;
  metadata: Record<string, unknown>;
  createdAt: Date;
}

const ROLES = ["admin", "editor", "analyst", "billing"];
const selectCls =
  "h-8 rounded-md border border-input bg-card px-2 text-sm focus:outline-2 focus:outline-ring";

export default function MembersPanel({
  workspaceId,
  myRole,
  myUserId: _myUserId,
  members,
  pendingInvites: _pendingInvites,
  seatUsed: _seatUsed,
  seatLimit: _seatLimit,
  auditLog: _auditLog,
}: {
  workspaceId: string;
  myRole: MemberRole;
  myUserId?: string;
  members: Member[];
  pendingInvites?: PendingInvite[];
  seatUsed?: number;
  seatLimit?: number;
  auditLog?: AuditEntry[];
}) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("editor");
  const [msg, setMsg] = useState("");
  const canManage = myRole === "owner" || myRole === "admin";

  async function invite(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch(`/api/workspaces/${workspaceId}/members`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, role }),
    });
    const data = await res.json();
    setMsg(res.ok ? "Đã gửi lời mời." : `Lỗi: ${data.error}`);
  }

  async function changeRole(userId: string, newRole: string) {
    const res = await fetch(`/api/workspaces/${workspaceId}/members/${userId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ role: newRole }),
    });
    setMsg(res.ok ? "Đã đổi vai trò." : "Không đủ quyền.");
  }

  async function remove(userId: string) {
    const res = await fetch(`/api/workspaces/${workspaceId}/members`, {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ userId }),
    });
    setMsg(res.ok ? "Đã xóa thành viên." : "Không thể xóa.");
  }

  return (
    <div className="flex flex-col gap-4">
      {msg && <p className="text-sm text-muted-foreground">{msg}</p>}

      <Card>
        <CardContent className="px-0 py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-[18px]">Thành viên</TableHead>
                <TableHead>Vai trò</TableHead>
                {canManage && <TableHead className="pr-[18px] text-right">Thao tác</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {members.map((m) => (
                <TableRow key={m.userId}>
                  <TableCell className="pl-[18px] font-medium">{m.email}</TableCell>
                  <TableCell>
                    {canManage ? (
                      <select
                        defaultValue={m.role}
                        onChange={(e) => changeRole(m.userId, e.target.value)}
                        className={selectCls}
                      >
                        <option value={m.role}>{m.role}</option>
                        {ROLES.filter((r) => r !== m.role).map((r) => (
                          <option key={r} value={r}>{r}</option>
                        ))}
                      </select>
                    ) : (
                      <span className="text-muted-foreground">{m.role}</span>
                    )}
                  </TableCell>
                  {canManage && (
                    <TableCell className="pr-[18px] text-right">
                      <Button variant="ghost" size="icon-sm" onClick={() => remove(m.userId)} aria-label="Xóa">
                        <Trash2 className="text-destructive" />
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {canManage && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Mời thành viên</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={invite} className="flex items-end gap-2">
              <div className="flex flex-1 flex-col gap-1.5">
                <Input type="email" placeholder="Email mời" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </div>
              <select value={role} onChange={(e) => setRole(e.target.value)} className={selectCls}>
                {ROLES.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
              <Button type="submit">Mời</Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
