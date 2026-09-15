"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Users,
  Mail,
  Shield,
  Trash2,
  ArrowLeftRight,
  Clock,
  ChevronDown,
  Plus,
  Check,
  X,
  Loader2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { MemberRole } from "@qr/workspace";
import { useOptionalLocale } from "@/lib/intl-client";
import { dashboardText } from "@/lib/dashboard-copy";

interface Member {
  userId: string;
  role: MemberRole;
  email: string;
  name: string | null;
  joinedAt: Date | string;
}

interface PendingInvite {
  id: string;
  email: string;
  role: MemberRole;
  expiresAt: Date | string;
  createdAt: Date | string;
}

interface AuditEntry {
  id: string;
  actorEmail: string;
  action: string;
  targetId: string | null;
  metadata: Record<string, unknown>;
  createdAt: Date | string;
}

const ROLES: MemberRole[] = ["admin", "editor", "analyst", "billing"];
const ALL_ROLES: MemberRole[] = ["owner", "admin", "editor", "analyst", "billing"];

const ROLE_BADGE: Record<MemberRole, string> = {
  owner: "border-primary/40 bg-primary/10 text-primary font-semibold",
  admin: "border-foreground/20 bg-foreground/6 text-foreground font-medium",
  editor: "bg-secondary text-secondary-foreground border-transparent",
  analyst: "bg-secondary text-secondary-foreground border-transparent",
  billing: "bg-secondary text-muted-foreground border-transparent",
};

const ROLE_LABEL: Record<MemberRole, string> = {
  owner: "Owner",
  admin: "Admin",
  editor: "Editor",
  analyst: "Analyst",
  billing: "Billing",
};

const ACTION_LABEL: Record<string, string> = {
  "member:invite": "Mời thành viên",
  "member:accept": "Chấp nhận lời mời",
  "member:role": "Đổi vai trò",
  "member:remove": "Xóa thành viên",
  "member:transfer_owner": "Chuyển quyền sở hữu",
  "workspace:rename": "Đổi tên workspace",
};

const selectCls =
  "h-8 rounded-md border border-input bg-card px-2 text-sm text-foreground focus:outline-2 focus:outline-ring disabled:opacity-50 disabled:cursor-not-allowed";

function initials(email: string, name: string | null): string {
  if (name) {
    const parts = name.trim().split(" ");
    if (parts.length >= 2) return (parts[0]![0]! + parts[parts.length - 1]![0]!).toUpperCase();
    return name.slice(0, 2).toUpperCase();
  }
  return email.slice(0, 2).toUpperCase();
}

function fmtDate(d: Date | string | null | undefined, locale = "vi"): string {
  if (!d) return "—";
  const dt = typeof d === "string" ? new Date(d) : d;
  return dt.toLocaleDateString(locale, { day: "2-digit", month: "2-digit", year: "numeric" });
}

function fmtDatetime(d: Date | string, locale = "vi"): string {
  const dt = typeof d === "string" ? new Date(d) : d;
  return dt.toLocaleString(locale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function timeUntil(d: Date | string, locale = "vi"): string {
  const dt = typeof d === "string" ? new Date(d) : d;
  const diff = dt.getTime() - Date.now();
  if (diff <= 0) return dashboardText(locale, "Hết hạn");
  const days = Math.floor(diff / 86_400_000);
  const hours = Math.floor((diff % 86_400_000) / 3_600_000);
  if (days > 0) return `${days}d ${dashboardText(locale, "còn lại")}`;
  return `${hours}h ${dashboardText(locale, "còn lại")}`;
}

function MemberAvatar({ email, name }: { email: string; name: string | null }) {
  return (
    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-secondary text-[11.5px] font-semibold text-muted-foreground">
      {initials(email, name)}
    </span>
  );
}

export default function MembersPanel({
  workspaceId,
  myRole,
  myUserId,
  members,
  pendingInvites,
  seatUsed,
  seatLimit,
  auditLog,
}: {
  workspaceId: string;
  myRole: MemberRole;
  myUserId: string;
  members: Member[];
  pendingInvites: PendingInvite[];
  seatUsed: number;
  seatLimit: number;
  auditLog: AuditEntry[];
}) {
  const router = useRouter();
  const locale = useOptionalLocale();
  const tx = (value: string, vars?: Record<string, string | number>) => dashboardText(locale, value, vars);
  const [, startTransition] = useTransition();
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<MemberRole>("editor");
  const [inviting, setInviting] = useState(false);
  const [transferTarget, setTransferTarget] = useState("");
  const [transferring, setTransferring] = useState(false);
  const [showAudit, setShowAudit] = useState(false);

  const canManage = myRole === "owner" || myRole === "admin";
  const isOwner = myRole === "owner";
  const seatPct = seatLimit <= 0 ? 0 : Math.min(100, Math.round((seatUsed / seatLimit) * 100));
  const seatNearLimit = seatLimit > 0 && seatPct >= 80;
  const seatFull = seatLimit > 0 && seatUsed >= seatLimit;

  function flash(text: string, ok: boolean) {
    setMsg({ text, ok });
    setTimeout(() => setMsg(null), 3000);
  }

  function refresh() {
    startTransition(() => router.refresh());
  }

  async function doInvite(e: React.FormEvent) {
    e.preventDefault();
    setInviting(true);
    const res = await fetch(`/api/workspaces/${workspaceId}/members`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: inviteEmail, role: inviteRole }),
    });
    const data = (await res.json().catch(() => ({ error: "network_error" }))) as { error?: string };
    setInviting(false);
    if (res.ok) {
      flash(tx("Đã gửi lời mời."), true);
      setInviteEmail("");
      refresh();
    } else {
      const errMap: Record<string, string> = {
        SeatLimitError: `${tx("Đã đầy slot")} (${seatLimit} ${tx("seats")}). ${tx("Nâng cấp gói để mời thêm.")}`,
        invalid_input: tx("Email hoặc vai trò không hợp lệ."),
      };
      flash(errMap[data.error ?? ""] ?? (data.error ? `${tx("Lỗi")}: ${data.error}` : tx("Đã xảy ra lỗi.")), false);
    }
  }

  async function doChangeRole(userId: string, newRole: string) {
    const res = await fetch(`/api/workspaces/${workspaceId}/members/${userId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ role: newRole }),
    });
    const data = (await res.json().catch(() => ({ error: "network_error" }))) as { error?: string };
    if (res.ok) {
      flash(tx("Đã đổi vai trò."), true);
      refresh();
    } else {
      flash(
        data.error === "PrivilegeError"
          ? tx("Chỉ Owner mới đổi được vai trò Owner/Admin.")
          : data.error ? `${tx("Lỗi")}: ${data.error}` : tx("Đã xảy ra lỗi."),
        false,
      );
    }
  }

  async function doRemove(userId: string, email: string) {
    if (!confirm(`${tx("Xóa")} ${email} ${tx("khỏi workspace?")}`)) return;
    const res = await fetch(`/api/workspaces/${workspaceId}/members`, {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ userId }),
    });
    const data = (await res.json().catch(() => ({ error: "network_error" }))) as { error?: string };
    if (res.ok) {
      flash(tx("Đã xóa thành viên."), true);
      refresh();
    } else {
      flash(
        data.error === "LastOwnerError"
          ? tx("Không thể xóa Owner cuối cùng.")
          : data.error ? `${tx("Lỗi")}: ${data.error}` : tx("Đã xảy ra lỗi."),
        false,
      );
    }
  }

  async function doRevokeInvite(inviteId: string, email: string) {
    if (!confirm(`${tx("Thu hồi lời mời gửi")} ${email}?`)) return;
    const res = await fetch(`/api/workspaces/${workspaceId}/invites/${inviteId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      flash(tx("Đã thu hồi lời mời."), true);
      refresh();
    } else {
      const data = (await res.json().catch(() => ({ error: "network_error" }))) as { error?: string };
      flash(data.error === "not_found" ? tx("Lời mời không còn tồn tại.") : tx("Không thể thu hồi."), false);
    }
  }

  async function doTransfer(e: React.FormEvent) {
    e.preventDefault();
    if (!transferTarget) return;
    const target = members.find((m) => m.userId === transferTarget);
    if (
      !confirm(
        `${tx("Chuyển quyền sở hữu cho")} ${target?.email ?? transferTarget}? ${tx("Bạn sẽ trở thành Admin.")}`,
      )
    )
      return;
    setTransferring(true);
    const res = await fetch(`/api/workspaces/${workspaceId}/transfer-owner`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ targetUserId: transferTarget }),
    });
    const data = (await res.json().catch(() => ({ error: "network_error" }))) as { error?: string };
    setTransferring(false);
    if (res.ok) {
      flash(tx("Đã chuyển quyền sở hữu."), true);
      refresh();
    } else {
      flash(data.error ? `${tx("Lỗi")}: ${data.error}` : tx("Đã xảy ra lỗi."), false);
    }
  }

  const iconBtnCls = "h-7 w-7 p-0";

  return (
    <div className="flex flex-col gap-4">
      {/* Page Header */}
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-[23px] font-semibold tracking-tight">{tx("Thành viên")}</h1>
          <p className="text-sm text-muted-foreground">{tx("Quản lý nhóm & phân quyền.")}</p>
        </div>
        <div className="flex items-center gap-2">
          {seatLimit > 0 ? (
            <span
              className={cn(
                "flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[12.5px] font-medium",
                seatNearLimit
                  ? "border-orange-400/40 bg-orange-400/10 text-orange-600"
                  : "border-border bg-secondary text-muted-foreground",
              )}
            >
              <Users className="size-3.5" />
              {seatUsed} / {seatLimit} {tx("seats")}
            </span>
          ) : (
            <span className="flex items-center gap-1.5 rounded-md border border-border bg-secondary px-2.5 py-1 text-[12.5px] font-medium text-muted-foreground">
              <Users className="size-3.5" />
              {seatUsed} {tx("thành viên")}
            </span>
          )}
        </div>
      </div>

      {/* Toast */}
      {msg && (
        <div
          className={cn(
            "flex items-center gap-2 rounded-lg border px-3.5 py-2.5 text-[13px]",
            msg.ok
              ? "border-green-400/40 bg-green-400/8 text-green-700 dark:text-green-400"
              : "border-red-400/40 bg-red-400/8 text-red-700 dark:text-red-400",
          )}
        >
          {msg.ok ? <Check className="size-4 shrink-0" /> : <X className="size-4 shrink-0" />}
          {msg.text}
        </div>
      )}

      {/* Active Members */}
      <Card>
        <CardHeader className="pb-0">
          <CardTitle className="text-sm">{tx("Thành viên")} ({members.length})</CardTitle>
        </CardHeader>
        <CardContent className="px-0 py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-[18px]">{tx("Thành viên")}</TableHead>
                <TableHead>{tx("Vai trò")}</TableHead>
                <TableHead>{tx("Tham gia")}</TableHead>
                {canManage && <TableHead className="pr-[18px] text-right">{tx("Thao tác")}</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {members.map((m) => {
                const isSelf = m.userId === myUserId;
                const isTargetOwner = m.role === "owner";
                const ownerCount = members.filter((x) => x.role === "owner").length;
                const canRemove = canManage && !(isTargetOwner && ownerCount <= 1) && !isSelf;
                const assignableRoles = isOwner ? ALL_ROLES.filter((r) => r !== "owner") : ROLES;

                return (
                  <TableRow key={m.userId}>
                    <TableCell className="pl-[18px]">
                      <div className="flex items-center gap-2.5">
                        <MemberAvatar email={m.email} name={m.name} />
                        <div>
                          {m.name && (
                            <div className="text-[13px] font-medium leading-tight">{m.name}</div>
                          )}
                          <div
                            className={cn(
                              "leading-tight text-muted-foreground",
                              m.name
                                ? "text-[11.5px]"
                                : "text-[13px] font-medium text-foreground",
                            )}
                          >
                            {m.email}
                          </div>
                        </div>
                        {isSelf && (
                          <span className="ml-1 rounded-[5px] bg-secondary px-1.5 py-[1px] text-[11px] font-medium text-muted-foreground">
                            {tx("bạn")}
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      {canManage && !isTargetOwner && !isSelf ? (
                        <select
                          defaultValue={m.role}
                          onChange={(e) => doChangeRole(m.userId, e.target.value)}
                          className={selectCls}
                        >
                          {assignableRoles.map((r) => (
                            <option key={r} value={r}>
                              {tx(ROLE_LABEL[r])}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <Badge variant="outline" className={cn("font-medium", ROLE_BADGE[m.role])}>
                          {tx(ROLE_LABEL[m.role])}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-[12.5px] text-muted-foreground">
                      {fmtDate(m.joinedAt, locale)}
                    </TableCell>
                    {canManage && (
                      <TableCell className="pr-[18px] text-right">
                        <div className="flex items-center justify-end gap-1">
                          {isOwner && !isSelf && !isTargetOwner && (
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              className={iconBtnCls}
                              onClick={() => setTransferTarget(m.userId)}
                              title={tx("Chuyển quyền Owner")}
                            >
                              <ArrowLeftRight className="size-3.5 text-muted-foreground" />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className={cn(iconBtnCls, !canRemove && "opacity-30")}
                            onClick={() => canRemove && doRemove(m.userId, m.email)}
                            disabled={!canRemove}
                            title={isSelf ? tx("Không thể tự xóa") : tx("Xóa thành viên")}
                          >
                            <Trash2
                              className={cn(
                                "size-3.5",
                                canRemove ? "text-destructive" : "text-muted-foreground/40",
                              )}
                            />
                          </Button>
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Pending Invites */}
      {pendingInvites.length > 0 && (
        <Card>
          <CardHeader className="pb-0">
            <div className="flex items-center gap-2">
              <Mail className="size-4 text-muted-foreground" />
              <CardTitle className="text-sm">
                {tx("Lời mời đang chờ")} ({pendingInvites.length})
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent className="px-0 py-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-[18px]">{tx("Email")}</TableHead>
                  <TableHead>{tx("Vai trò")}</TableHead>
                  <TableHead>{tx("Hết hạn")}</TableHead>
                  {canManage && (
                    <TableHead className="pr-[18px] text-right">{tx("Thao tác")}</TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {pendingInvites.map((inv) => (
                  <TableRow key={inv.id}>
                    <TableCell className="pl-[18px] font-medium">{inv.email}</TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={cn("font-medium", ROLE_BADGE[inv.role])}
                      >
                        {tx(ROLE_LABEL[inv.role])}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-[12.5px] text-muted-foreground">
                      {timeUntil(inv.expiresAt, locale)}
                    </TableCell>
                    {canManage && (
                      <TableCell className="pr-[18px] text-right">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className={iconBtnCls}
                          onClick={() => doRevokeInvite(inv.id, inv.email)}
                          title={tx("Thu hồi lời mời")}
                        >
                          <Trash2 className="size-3.5 text-destructive" />
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Invite Form */}
      {canManage && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <Plus className="size-4 text-muted-foreground" />
              <CardTitle className="text-sm">{tx("Mời thành viên mới")}</CardTitle>
            </div>
            {seatNearLimit && (
              <p className="text-[12px] text-orange-600">
                {tx("Đã dùng {percent}% slot ({used}/{limit}). Nâng cấp gói để mời thêm.", { percent: seatPct, used: seatUsed, limit: seatLimit })}
              </p>
            )}
          </CardHeader>
          <CardContent>
            <form onSubmit={doInvite} className="flex items-center gap-2">
              <Input
                type="email"
                placeholder="email@example.com"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                required
                className="flex-1"
                disabled={inviting || seatFull}
              />
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as MemberRole)}
                className={selectCls}
                disabled={inviting}
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                {tx(ROLE_LABEL[r])}
                  </option>
                ))}
              </select>
              <Button type="submit" size="sm" disabled={inviting || seatFull}>
                {inviting ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Mail className="size-3.5" />
                )}
                {tx("Mời")}
              </Button>
            </form>
            {seatFull && (
              <p className="mt-2 text-[12px] text-destructive">
                {tx("Đã đầy slot. Nâng cấp gói để mời thêm thành viên.")}
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Transfer Ownership */}
      {isOwner && transferTarget !== "" && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Shield className="size-4 text-orange-500" />
                <CardTitle className="text-sm text-orange-600">{tx("Chuyển quyền sở hữu")}</CardTitle>
              </div>
              <Button
                variant="ghost"
                size="icon-sm"
                className={iconBtnCls}
                onClick={() => setTransferTarget("")}
              >
                <X className="size-3.5" />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <p className="mb-3 text-[12.5px] text-muted-foreground">
              {tx("Sau khi chuyển, bạn trở thành Admin. Hành động không thể hoàn tác.")}
            </p>
            <form onSubmit={doTransfer} className="flex items-center gap-2">
              <select
                value={transferTarget}
                onChange={(e) => setTransferTarget(e.target.value)}
                className={cn(selectCls, "flex-1")}
                disabled={transferring}
              >
                <option value="">{tx("-- Chọn thành viên --")}</option>
                {members
                  .filter((m) => m.userId !== myUserId)
                  .map((m) => (
                    <option key={m.userId} value={m.userId}>
                      {m.name ?? m.email} ({tx(ROLE_LABEL[m.role])})
                    </option>
                  ))}
              </select>
              <Button
                type="submit"
                variant="destructive"
                size="sm"
                disabled={!transferTarget || transferring}
              >
                {transferring ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <ArrowLeftRight className="size-3.5" />
                )}
                {tx("Chuyển quyền")}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Audit Log */}
      {auditLog.length > 0 && (
        <div>
          <button
            type="button"
            onClick={() => setShowAudit((v) => !v)}
            className="flex items-center gap-2 text-[12.5px] font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <Clock className="size-3.5" />
            {tx("Lịch sử hoạt động")} ({auditLog.length})
            <ChevronDown
              className={cn("size-3.5 transition-transform", showAudit && "rotate-180")}
            />
          </button>
          {showAudit && (
            <Card className="mt-2">
              <CardContent className="px-0 py-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="pl-[18px]">{tx("Thời gian")}</TableHead>
                      <TableHead>{tx("Người thực hiện")}</TableHead>
                      <TableHead>{tx("Hành động")}</TableHead>
                      <TableHead className="pr-[18px]">{tx("Chi tiết")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {auditLog.map((entry) => (
                      <TableRow key={entry.id}>
                        <TableCell className="whitespace-nowrap pl-[18px] font-mono text-[11.5px] text-muted-foreground">
                          {fmtDatetime(entry.createdAt, locale)}
                        </TableCell>
                        <TableCell className="text-[12.5px]">{entry.actorEmail}</TableCell>
                        <TableCell>
                          <span className="text-[12.5px] text-muted-foreground">
                            {tx(ACTION_LABEL[entry.action] ?? entry.action)}
                          </span>
                        </TableCell>
                        <TableCell className="pr-[18px] text-[12px] text-muted-foreground">
                          {entry.metadata && Object.keys(entry.metadata).length > 0
                            ? Object.entries(entry.metadata)
                                .map(([k, v]) => `${k}: ${v}`)
                                .join(", ")
                            : entry.targetId
                              ? entry.targetId.slice(0, 12) + "…"
                              : "—"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
