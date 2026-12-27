"use client";

import styles from "./members.module.css";
import { useEffect, useRef, useState, useTransition } from "react";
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
type Confirmation = { kind: "remove" | "revoke" | "transfer"; id: string; email: string };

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

function timeUntil(d: Date | string, locale: string, snapshot: number): string {
  const dt = typeof d === "string" ? new Date(d) : d;
  const diff = dt.getTime() - snapshot;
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
  snapshot,
}: {
  workspaceId: string;
  myRole: MemberRole;
  myUserId: string;
  members: Member[];
  pendingInvites: PendingInvite[];
  seatUsed: number;
  seatLimit: number;
  auditLog: AuditEntry[];
  snapshot: number;
}) {
  const router = useRouter();
  const locale = useOptionalLocale();
  const tx = (value: string, vars?: Record<string, string | number>) => dashboardText(locale, value, vars);
  const [refreshing, startTransition] = useTransition();
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<MemberRole>("editor");
  const [showAudit, setShowAudit] = useState(false);
  const [showInvite, setShowInvite] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [acknowledged, setAcknowledged] = useState(false);
  const [dialogError, setDialogError] = useState("");
  const cancelButton = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const emailInput = useRef<HTMLInputElement>(null);
  const inviteToggle = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  const ownerCount = members.filter(m => m.role === "owner").length;
  const canManage = myRole === "owner" || myRole === "admin";
  const isOwner = myRole === "owner";
  const seatPct = seatLimit <= 0 ? 0 : Math.min(100, Math.round((seatUsed / seatLimit) * 100));
  const seatNearLimit = seatLimit > 0 && seatPct >= 80;
  const seatFull = seatLimit > 0 && seatUsed >= seatLimit;

  const locked = !!busy || refreshing;
  const roles = isOwner ? ROLES : ROLES.filter(role => role !== "admin");
  const email = inviteEmail.trim().toLowerCase();
  const roleToInvite = roles.includes(inviteRole) ? inviteRole : "editor";
  const duplicate = email && [...members, ...pendingInvites].some(item => item.email.toLowerCase() === email);
  const transferring = confirmation?.kind === "transfer";
  const actionLabel = tx(transferring ? "Chuyển quyền" : confirmation?.kind === "remove" ? "Xóa thành viên" : "Thu hồi lời mời");

  useEffect(() => {
    if (!msg?.ok) return;
    const timer = setTimeout(() => setMsg(null), 3500);
    return () => clearTimeout(timer);
  }, [msg]);

  useEffect(() => {
    if (showInvite) emailInput.current?.focus();
  }, [showInvite]);

  useEffect(() => {
    if (!confirmation) return;
    dialog.current?.showModal();
    cancelButton.current?.focus();
  }, [confirmation]);

  function closeInvite() {
    setShowInvite(false);
    requestAnimationFrame(() => inviteToggle.current?.focus());
  }

  async function save(key: string, path: string, method: string, body: object | undefined, success: string) {
    if (locked) return;
    setBusy(key);
    setMsg(null);
    setDialogError("");
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/${path}`, {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const { error } = await res.json().catch(() => ({}));
        const errors: Record<string, string> = {
          SeatLimitError: tx("Đã đầy slot. Nâng cấp gói để mời thêm thành viên."),
          PrivilegeError: tx("Chỉ Owner mới đổi được vai trò Owner/Admin."),
          LastOwnerError: tx("Không thể xóa Owner cuối cùng."),
          invalid_input: tx("Email hoặc vai trò không hợp lệ."),
          not_found: tx("Lời mời không còn tồn tại."),
        };
        const text = errors[error] ?? tx("Đã xảy ra lỗi.");
        if (confirmation) setDialogError(text);
        else setMsg({ text, ok: false });
        return;
      }
      if (key === "invite") {
        setInviteEmail("");
        setInviteRole("editor");
        closeInvite();
      }
      if (confirmation) {
        dialog.current?.close();
        heading.current?.focus({ preventScroll: true });
      }
      setMsg({ text: tx(success), ok: true });
      startTransition(() => router.refresh());
    } catch {
      const text = tx("Lỗi mạng. Thử lại.");
      if (confirmation) setDialogError(text);
      else setMsg({ text, ok: false });
    } finally {
      setBusy(null);
    }
  }

  function confirmAction() {
    if (!confirmation) return;
    const { kind, id } = confirmation;
    if (kind === "transfer") {
      if (acknowledged) void save(kind, "transfer-owner", "POST", { targetUserId: id }, "Đã chuyển quyền sở hữu.");
    } else if (kind === "remove") {
      void save(kind, "members", "DELETE", { userId: id }, "Đã xóa thành viên.");
    } else {
      void save(kind, `invites/${id}`, "DELETE", undefined, "Đã thu hồi lời mời.");
    }
  }

  const iconBtnCls = "h-7 w-7 p-0";

  return (
    <div className={styles.team}>
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 tabIndex={-1} ref={heading} className="text-[23px] font-semibold tracking-tight">{tx("Thành viên")}</h1>
          <p className="text-sm text-muted-foreground">{tx("Quản lý nhóm & phân quyền.")}</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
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
              {seatUsed} / {seatLimit} {tx("thành viên")}
            </span>
          ) : (
            <span className="flex items-center gap-1.5 rounded-md border border-border bg-secondary px-2.5 py-1 text-[12.5px] font-medium text-muted-foreground">
              <Users className="size-3.5" />
              {seatUsed} {tx("thành viên")}
            </span>
          )}
        </div>
        {canManage && (
          <Button ref={inviteToggle} aria-expanded={showInvite && !seatFull} aria-controls={showInvite && !seatFull ? "team-invite" : undefined}
            disabled={seatFull || busy === "invite"}
            onClick={() => setShowInvite(v => !v)}>
            {showInvite ? <X /> : <Plus />}{tx("Mời thành viên mới")}
          </Button>
        )}
      </div>

      {canManage && seatFull && <p className="text-sm text-destructive">
        {tx("Đã đầy slot. Nâng cấp gói để mời thêm thành viên.")}
      </p>}
      {canManage && showInvite && !seatFull && (
        <Card id="team-invite" className={styles.reveal}>
          <CardContent>
            <form className={styles.invite} onKeyDown={e => {
              if (e.key === "Escape" && !locked) closeInvite();
            }} onSubmit={e => {
              e.preventDefault();
              if (email && !duplicate) {
                void save("invite", "members", "POST", { email, role: roleToInvite }, "Đã tạo lời mời.");
              }
            }}>
              <label>{tx("Email")}
                <Input ref={emailInput} type="email" autoComplete="off" required placeholder="email@example.com"
                  value={inviteEmail} readOnly={busy === "invite"}
                  aria-invalid={!!duplicate} aria-describedby={duplicate ? "invite-duplicate" : undefined}
                  onChange={e => { setInviteEmail(e.target.value); setMsg(null); }} />
              </label>
              <label>{tx("Vai trò")}
                <select className={selectCls} value={roleToInvite}
                  disabled={locked} onChange={e => setInviteRole(e.target.value as MemberRole)}>
                  {roles.map(r => <option key={r} value={r}>{tx(ROLE_LABEL[r])}</option>)}
                </select>
              </label>
              <Button type="submit" disabled={locked || !email || !!duplicate}>
                {busy === "invite" ? <Loader2 className="animate-spin" /> : <Mail />}{tx("Mời")}
              </Button>
            </form>
            {duplicate && <p role="alert" id="invite-duplicate" className="mt-2 text-sm text-destructive">
              {tx("Email này đã có trong nhóm hoặc đang chờ chấp nhận lời mời.")}
            </p>}
          </CardContent>
        </Card>
      )}

      {msg && <div role={msg.ok ? "status" : "alert"} className={cn(styles.notice, !msg.ok && "text-destructive")}>
        {msg.ok ? <Check className="size-4 shrink-0 text-primary-contrast" /> : null}
        {msg.text}
        <Button type="button" variant="ghost" size="icon-sm" aria-label={tx("Đóng")} onClick={() => setMsg(null)}><X /></Button>
      </div>}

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
                const canEdit = canManage && !isSelf && !isTargetOwner && (isOwner || m.role !== "admin");
                const canRemove = canEdit || (isOwner && !isSelf && isTargetOwner && ownerCount > 1);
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
                      {canEdit ? (
                        <select
                          aria-label={tx("Vai trò") + " " + m.email}
                          value={m.role}
                          aria-disabled={locked}
                          aria-busy={busy === m.userId}
                          onChange={e => void save(m.userId, `members/${m.userId}`, "PATCH", { role: e.target.value }, "Đã đổi vai trò.")}
                          className={selectCls}
                        >
                          {roles.map((r) => (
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
                              disabled={locked}
                              aria-label={tx("Chuyển quyền Owner") + " " + m.email}
                              onClick={() => setConfirmation({ kind: "transfer", id: m.userId, email: m.email })}
                              title={tx("Chuyển quyền Owner")}
                            >
                              <ArrowLeftRight className="size-3.5 text-muted-foreground" />
                            </Button>
                          )}
                          {canRemove && <Button variant="ghost" size="icon-sm" className={iconBtnCls}
                            aria-label={tx("Xóa thành viên") + " " + m.email}
                            title={tx("Xóa thành viên")} disabled={locked}
                            onClick={() => setConfirmation({ kind: "remove", id: m.userId, email: m.email })}>
                            <Trash2 className="size-3.5 text-destructive" />
                          </Button>}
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
                      {timeUntil(inv.expiresAt, locale, snapshot)}
                    </TableCell>
                    {canManage && (
                      <TableCell className="pr-[18px] text-right">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className={iconBtnCls}
                          aria-label={tx("Thu hồi lời mời") + " " + inv.email}
                          disabled={locked}
                          onClick={() => setConfirmation({ kind: "revoke", id: inv.id, email: inv.email })}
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

      <dialog ref={dialog} className={styles.dialog} aria-labelledby="team-title" aria-describedby="team-description"
        onCancel={e => { if (busy) e.preventDefault(); }}
        onClose={() => { setConfirmation(null); setAcknowledged(false); setDialogError(""); }}>
        {confirmation && <>
          <h2 id="team-title" className="flex items-center gap-2 font-semibold">
            {transferring ? <Shield className="size-5" /> : <Trash2 className="size-5 text-destructive" />}
            {transferring ? tx("Chuyển quyền sở hữu") : actionLabel}
          </h2>
          <p id="team-description" className="my-4 text-sm">
            {transferring ? tx("Chuyển quyền sở hữu cho") : confirmation.kind === "remove" ? tx("Xóa") : tx("Thu hồi lời mời gửi")}
            {" "}<strong>{confirmation.email}</strong>{confirmation.kind === "remove" ? " " + tx("khỏi workspace?") : "?"}
          </p>
          {transferring && <label className="mb-4 flex cursor-pointer items-start gap-3 rounded-lg bg-secondary p-3 text-sm">
            <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-primary" checked={acknowledged}
              disabled={locked} onChange={e => setAcknowledged(e.target.checked)} />
            {tx("Sau khi chuyển, bạn trở thành Admin. Hành động không thể hoàn tác.")}
          </label>}
          {dialogError && <p role="alert" className="mb-3 text-sm text-destructive">{dialogError}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <Button ref={cancelButton} variant="outline" disabled={locked} onClick={() => dialog.current?.close()}>{tx("Huỷ")}</Button>
            <Button variant="destructive" disabled={locked || (transferring && !acknowledged)} onClick={confirmAction}>
              {busy && <Loader2 className="animate-spin" />}{actionLabel}
            </Button>
          </div>
        </>}
      </dialog>

      {/* Audit Log */}
      {auditLog.length > 0 && (
        <div>
          <button
            type="button"
            aria-expanded={showAudit} aria-controls={showAudit ? "team-history" : undefined}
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
            <Card id="team-history" className={cn("mt-2", styles.reveal, styles.history)}>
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
                        <TableCell className="pl-[18px] font-mono text-[11.5px] text-muted-foreground">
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
