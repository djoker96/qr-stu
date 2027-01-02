"use client";

import { useState, useRef, useEffect, useCallback, type CSSProperties } from "react";
import {
  Building2,
  ShieldCheck,
  Bell,
  Zap,
  AlertTriangle,
  Monitor,
  Smartphone,
  LogOut,
  Copy,
  Plus,
  Eye,
  EyeOff,
  Trash2,
  ChevronRight,
  Upload,
  X,
  AlertCircle,
  Palette,
  Globe,
  CreditCard,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { LOCALES, LOCALE_LABELS, isLocale, type Locale } from "@/i18n/config.ts";
import type { TimezoneOption } from "@/lib/timezones.ts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { useOptionalLocale } from "@/lib/intl-client";
import { dashboardText } from "@/lib/dashboard-copy";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import BillingPanel, { type BillingPanelProps } from "../billing/billing-panel";

import styles from "./settings.module.css";

/* ─── types ─── */

interface Session {
  id: string;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
  expiresAt: string;
  current: boolean;
}

interface Props {
  workspaceId: string;
  workspaceName: string;
  workspaceLogoUrl: string | null;
  isOwner: boolean;
  sessions: Session[];
  initialLocale: Locale;
  initialTimezone: string;
  timezoneOptions: TimezoneOption[];
  initialTab: Tab;
  billing: BillingPanelProps | null;
}

type Tab = "workspace" | "security" | "notifications" | "billing" | "branding" | "integrations";

/* ─── helpers ─── */

function fmtDate(iso: string, locale = "vi-VN") {
  return new Date(iso).toLocaleDateString(locale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function guessDevice(ua: string | null): { icon: typeof Monitor; label: string } {
  if (!ua) return { icon: Monitor, label: "Unknown device" };
  const u = ua.toLowerCase();
  if (u.includes("iphone") || u.includes("android") || u.includes("mobile"))
    return { icon: Smartphone, label: ua.slice(0, 60) };
  return { icon: Monitor, label: ua.slice(0, 60) };
}

/* ─── toggle switch ─── */

function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={on}
      onClick={() => onChange(!on)}
      className="relative before:absolute before:-inset-x-1 before:-inset-y-3 inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      style={{ background: on ? "var(--primary)" : "var(--secondary)" }}
    >
      <span
        className="pointer-events-none block h-4 w-4 rounded-full shadow-md transition-transform duration-200 motion-reduce:transition-none"
        style={{
          background: on ? "var(--primary-foreground)" : "var(--muted-foreground)",
          transform: on ? "translateX(16px)" : "translateX(0px)",
        }}
      />
    </button>
  );
}

/* ─── native select styled ─── */

function NativeSelect({
  value,
  onChange,
  children,
  disabled,
  testId,
  ariaLabel,
}: {
  value: string;
  onChange: (v: string) => void;
  children: React.ReactNode;
  disabled?: boolean;
  testId?: string;
  ariaLabel?: string;
}) {
  return (
    <select
      data-testid={testId}
      aria-label={ariaLabel}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
      className="h-8 w-full min-w-0 cursor-pointer appearance-none rounded-lg border border-input bg-transparent px-2.5 py-1 text-sm transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50"
    >
      {children}
    </select>
  );
}

/* ─── toast ─── */

function useToast() {
  const [msg, setMsg] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  function show(m: string) {
    clearTimeout(timer.current);
    setMsg(m);
    timer.current = setTimeout(() => setMsg(null), 2800);
  }
  const el = msg ? (
    <div
      role="status"
      className="fixed max-w-[calc(100vw-3rem)] bottom-6 right-6 z-50 flex items-center gap-2 rounded-[var(--radius)] px-[18px] py-3 text-[13.5px] font-medium shadow-2xl"
      style={{ background: "var(--foreground)", color: "var(--background)" }}
    >
      {msg}
    </div>
  ) : null;
  return { show, el };
}

function useDashboardCopy() {
  const locale = useOptionalLocale();
  const tx = (value: string, vars?: Record<string, string | number>) => dashboardText(locale, value, vars);
  return { locale, tx };
}

/* ─── section header ─── */

function SectionHeader({ title, description }: { title: string; description?: string }) {
  const { tx } = useDashboardCopy();
  return (
    <div className="mb-4">
      <h2 className="text-[16px] font-semibold tracking-tight">{tx(title)}</h2>
      {description && <p className="mt-0.5 text-[13px] text-muted-foreground">{tx(description)}</p>}
    </div>
  );
}

/* ─── workspace section ─── */

function useWorkspaceDraft(initialName: string, initialLogoUrl: string | null, initialTimezone: string) {
  const [timezone, setTimezone] = useState(initialTimezone);
  const [saved, setSaved] = useState({ name: initialName, logoUrl: initialLogoUrl ?? "" });
  const [name, setName] = useState(saved.name);
  const [logoUrl, setLogoUrl] = useState(saved.logoUrl);
  const [saving, setSaving] = useState(false);
  return { timezone, setTimezone, saved, setSaved, name, setName, logoUrl, setLogoUrl, saving, setSaving };
}

function WorkspaceSection({
  workspaceId,
  draft,
  isOwner,
  onToast,
  initialLocale,
  timezoneOptions,
}: {
  workspaceId: string;
  draft: ReturnType<typeof useWorkspaceDraft>;
  isOwner: boolean;
  onToast: (m: string) => void;
  initialLocale: Locale;
  timezoneOptions: TimezoneOption[];
}) {
  const { tx } = useDashboardCopy();
  const { saved, setSaved, name, setName, logoUrl, setLogoUrl, saving, setSaving } = draft;
  const workspaceName = saved.name;
  const dirty = name.trim() !== saved.name || logoUrl !== saved.logoUrl;
  const { timezone, setTimezone } = draft;
  const [language, setLanguage] = useState(initialLocale);
  const fileRef = useRef<HTMLInputElement>(null);
  const [confirmDelete, setConfirmDelete] = useState("");
  const [deleting, setDeleting] = useState(false);

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { onToast(tx("Ảnh quá lớn — tối đa 2MB.")); return; }
    const reader = new FileReader();
    reader.onload = (ev) => setLogoUrl((ev.target?.result as string) ?? "");
    reader.readAsDataURL(file);
    e.target.value = "";
  }

  async function save() {
    setSaving(true);
    try {
      const body: Record<string, unknown> = {};
      if (name.trim() !== saved.name) body.name = name.trim();
      if (logoUrl !== saved.logoUrl) body.logoUrl = logoUrl || null;
      if (Object.keys(body).length === 0) { onToast(tx("Không có thay đổi.")); return; }
      const res = await fetch(`/api/workspaces/${workspaceId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        setSaved({ name: name.trim(), logoUrl });
        setName(current => current === name ? name.trim() : current);
        onToast(tx("Đã lưu cài đặt workspace."));
      } else onToast(tx("Lưu thất bại — vui lòng thử lại."));
    } catch {
      onToast(tx("Lưu thất bại — vui lòng thử lại."));
    } finally {
      setSaving(false);
    }
  }

  async function changeTimezone(value: string) {
    if (!timezoneOptions.some(option => option.value === value) || value === timezone) return;
    const previous = timezone;
    setTimezone(value);
    try {
      const response = await fetch("/api/auth/account/profile", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ timezone: value }),
      });
      if (!response.ok) {
        setTimezone(current => current === value ? previous : current);
        onToast(tx("Không thể lưu múi giờ — vui lòng thử lại."));
      }
    } catch {
      setTimezone(current => current === value ? previous : current);
      onToast(tx("Không thể lưu múi giờ — vui lòng thử lại."));
    }
  }

  async function changeLanguage(value: string) {
    if (!isLocale(value)) return;
    setLanguage(value);
    try {
      const response = await fetch("/api/locale", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ locale: value }),
      });
      if (response.ok) window.location.reload();
      else {
        setLanguage(initialLocale);
        onToast(tx("Không thể đổi ngôn ngữ — vui lòng thử lại."));
      }
    } catch {
      setLanguage(initialLocale);
      onToast(tx("Không thể đổi ngôn ngữ — vui lòng thử lại."));
    }
  }

  async function deleteWorkspace() {
    if (confirmDelete !== workspaceName) { onToast(tx("Tên workspace không khớp.")); return; }
    setDeleting(true);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}`, { method: "DELETE" });
      if (res.ok) window.location.href = "/workspaces";
      else onToast(tx("Xoá thất bại — vui lòng thử lại."));
    } finally { setDeleting(false); }
  }

  return (
    <div className="flex flex-col gap-5">
      <SectionHeader
        title={tx("Cài đặt Workspace")}
        description={tx("Tên, logo và thông tin chung của workspace.")}
      />

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-[13.5px] font-semibold text-muted-foreground uppercase tracking-wide">
            {tx("Thông tin cơ bản")}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex items-center gap-4">
            {/* logo preview */}
            <div className="relative shrink-0">
              {logoUrl ? (
                <img
                  src={logoUrl}
                  alt={tx("Logo workspace")}
                  className="size-[60px] rounded-xl object-cover border"
                />
              ) : (
                <div
                  className="grid size-[60px] place-items-center rounded-xl text-xl font-bold"
                  style={{
                    background: "linear-gradient(135deg, var(--primary), color-mix(in oklch, var(--primary) 72%, white))",
                    color: "var(--primary-foreground)",
                  }}
                >
                  {name.charAt(0).toUpperCase() || "W"}
                </div>
              )}
              {logoUrl && (
                <button
                  type="button"
                  onClick={() => setLogoUrl("")}
                  className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full border bg-card text-muted-foreground shadow-sm hover:text-destructive transition-colors"
                >
                  <X className="size-3" />
                </button>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <p className="text-[13px] font-medium">{tx("Logo workspace")}</p>
              <p className="text-[12px] text-muted-foreground">{tx("PNG, JPG hoặc SVG · tối đa 2MB")}</p>
              <input data-testid="workspace-logo-input" ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
              <Button variant="outline" size="sm" className="w-fit" onClick={() => fileRef.current?.click()}>
                <Upload className="size-3.5" />
                {logoUrl ? tx("Đổi ảnh") : tx("Tải ảnh lên")}
              </Button>
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="workspace-name" className="text-[13px]">{tx("Tên Workspace")} <span className="text-destructive">*</span></Label>
            <Input
              id="workspace-name"
              data-testid="workspace-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={tx("Tên workspace")}
            />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="workspace-description" className="text-[13px]">{tx("Mô tả")}</Label>
            <textarea
              id="workspace-description"
              disabled
              placeholder={tx("Tính năng đang được phát triển")}
              rows={2}
              className="w-full rounded-lg border border-input bg-muted/40 px-2.5 py-2 text-sm resize-none"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-[13.5px] font-semibold text-muted-foreground uppercase tracking-wide">
            {tx("Khu vực & Ngôn ngữ")}
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label className="text-[13px]">{tx("Múi giờ")}</Label>
            <NativeSelect
              value={timezone}
              onChange={(value) => void changeTimezone(value)}
              testId="settings-timezone"
              ariaLabel={tx("Múi giờ")}
            >
              {timezoneOptions.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </NativeSelect>
          </div>
          <div className="grid gap-1.5">
            <Label className="text-[13px]">{tx("Ngôn ngữ")}</Label>
            <NativeSelect
              value={language}
              onChange={(value) => void changeLanguage(value)}
              testId="settings-locale"
              ariaLabel={tx("Ngôn ngữ")}
            >
              {LOCALES.map((locale) => (
                <option key={locale} value={locale}>{LOCALE_LABELS[locale]}</option>
              ))}
            </NativeSelect>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end gap-2">
        <Button variant="outline" disabled={saving} onClick={() => { setName(saved.name); setLogoUrl(saved.logoUrl); if (fileRef.current) fileRef.current.value = ""; }}>
          {tx("Huỷ")}
        </Button>
        <Button onClick={save} disabled={saving || !dirty || !name.trim()}>
          {saving ? tx("Đang lưu…") : tx("Lưu thay đổi")}
        </Button>
      </div>

      {/* Xoá Workspace */}
      {isOwner && (
        <>
          <Separator />
          <div
            className="flex flex-col gap-4 rounded-[var(--radius)] border p-5"
            style={{
              borderColor: "color-mix(in oklch, var(--destructive) 40%, transparent)",
              background: "color-mix(in oklch, var(--destructive) 5%, var(--card))",
            }}
          >
            <div className="flex items-start gap-4">
              <AlertTriangle className="mt-0.5 size-5 shrink-0" style={{ color: "var(--destructive)" }} />
              <div>
                <p className="text-[14px] font-semibold">{tx("Xoá Workspace")}</p>
                <p className="mt-0.5 text-[13px] text-muted-foreground">
                  {tx("Tất cả mã QR, phân tích, thành viên và dữ liệu sẽ bị xoá vĩnh viễn. Thao tác này không thể hoàn tác.")}
                </p>
              </div>
            </div>
            <Separator />
            <div className="flex flex-col gap-2">
              <Label className="text-[13px]">
                {tx("Nhập tên workspace để xác nhận:")}{" "}
                <code className="rounded bg-destructive/10 px-1.5 py-0.5 font-mono text-[12px] text-destructive">
                  {workspaceName}
                </code>
              </Label>
              <div className="flex items-center gap-2">
                <Input
                  value={confirmDelete}
                  onChange={(e) => setConfirmDelete(e.target.value)}
                  placeholder={workspaceName}
                  className="max-w-72"
                />
                <Button
                  variant="destructive"
                  disabled={deleting || confirmDelete !== workspaceName}
                  onClick={deleteWorkspace}
                >
                  <Trash2 className="size-4" />
                  {deleting ? tx("Đang xoá…") : tx("Xoá workspace")}
                </Button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/* ─── security section ─── */

function SecuritySection({
  sessions: initSessions,
  onToast,
}: {
  sessions: Session[];
  onToast: (m: string) => void;
}) {
  const { locale, tx } = useDashboardCopy();
  const [sessions, setSessions] = useState(initSessions);

  const [pwCurrent, setPwCurrent] = useState("");
  const [pwNew, setPwNew] = useState("");
  const [pwConfirm, setPwConfirm] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [pwSaving, setPwSaving] = useState(false);

  async function changePassword() {
    if (pwNew !== pwConfirm) { onToast(tx("Mật khẩu mới không khớp.")); return; }
    if (pwNew.length < 8) { onToast(tx("Mật khẩu tối thiểu 8 ký tự.")); return; }
    setPwSaving(true);
    try {
      const res = await fetch("/api/auth/account/password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ currentPassword: pwCurrent, newPassword: pwNew }),
      });
      if (res.ok) {
        onToast(tx("Đã đổi mật khẩu thành công."));
        setPwCurrent(""); setPwNew(""); setPwConfirm("");
      } else {
        const d = await res.json().catch(() => ({})) as { error?: string };
        onToast(d.error === "wrong_password" ? tx("Mật khẩu hiện tại không đúng.") : tx("Đổi mật khẩu thất bại."));
      }
    } finally { setPwSaving(false); }
  }

  async function revokeSession(sessionId: string) {
    const res = await fetch("/api/auth/account/sessions", {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ sessionId }),
    });
    if (res.ok) {
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      onToast(tx("Đã thu hồi phiên đăng nhập."));
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <SectionHeader
        title={tx("Tài khoản & Bảo mật")}
        description={tx("Mật khẩu và quản lý phiên đăng nhập.")}
      />

      {/* change password */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-[13.5px] font-semibold text-muted-foreground uppercase tracking-wide">
            {tx("Đổi mật khẩu")}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3.5">
          <div className="grid gap-1.5">
            <Label className="text-[13px]">{tx("Mật khẩu hiện tại")}</Label>
            <div className="relative">
              <Input
                type={showPw ? "text" : "password"}
                value={pwCurrent}
                onChange={(e) => setPwCurrent(e.target.value)}
                placeholder={tx("Nhập mật khẩu hiện tại")}
                className="pr-9"
              />
              <button
                type="button"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                onClick={() => setShowPw(!showPw)}
              >
                {showPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label className="text-[13px]">{tx("Mật khẩu mới")}</Label>
            <Input
              type={showPw ? "text" : "password"}
              value={pwNew}
              onChange={(e) => setPwNew(e.target.value)}
              placeholder={tx("Tối thiểu 8 ký tự")}
            />
          </div>
          <div className="grid gap-1.5">
            <Label className="text-[13px]">{tx("Xác nhận mật khẩu mới")}</Label>
            <Input
              type={showPw ? "text" : "password"}
              value={pwConfirm}
              onChange={(e) => setPwConfirm(e.target.value)}
              placeholder={tx("Nhập lại mật khẩu mới")}
            />
          </div>
          <div className="flex justify-end">
            <Button
              onClick={changePassword}
              disabled={pwSaving || !pwCurrent || !pwNew || !pwConfirm}
              size="sm"
            >
              {pwSaving ? tx("Đang lưu…") : tx("Đổi mật khẩu")}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* sessions */}
      <Card>
        <CardHeader className="flex-row items-center pb-3">
          <CardTitle className="text-[13.5px] font-semibold text-muted-foreground uppercase tracking-wide">
            {tx("Phiên đăng nhập ({count})", { count: sessions.length })}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {sessions.map((s) => {
            const { icon: DevIcon, label } = guessDevice(s.userAgent);
            return (
              <div
                key={s.id}
                className="flex items-start gap-3 rounded-lg border px-3.5 py-3"
                style={
                  s.current
                    ? {
                        borderColor: "color-mix(in oklch, var(--primary) 40%, transparent)",
                        background: "color-mix(in oklch, var(--primary) 5%, var(--card))",
                      }
                    : undefined
                }
              >
                <DevIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="truncate text-[13px] font-medium">{label}</span>
                    {s.current && (
                      <Badge
                        variant="outline"
                        className="text-[10.5px]"
                        style={{
                          color: "var(--success)",
                          borderColor: "color-mix(in oklch, var(--success) 35%, transparent)",
                          background: "color-mix(in oklch, var(--success) 10%, transparent)",
                        }}
                      >
                        {tx("Phiên hiện tại")}
                      </Badge>
                    )}
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 text-[11.5px] text-muted-foreground">
                    <span className="font-mono">{s.ipAddress ?? tx("IP ẩn")}</span>
                    <span>·</span>
                    <span>{fmtDate(s.createdAt, locale)}</span>
                  </div>
                </div>
                {!s.current && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="shrink-0 text-[12px] text-muted-foreground hover:text-destructive"
                    onClick={() => revokeSession(s.id)}
                  >
                    <LogOut className="size-3.5" />
                    {tx("Thu hồi")}
                  </Button>
                )}
              </div>
            );
          })}
          {sessions.length === 0 && (
            <p className="py-4 text-center text-[13px] text-muted-foreground">{tx("Không có phiên nào.")}</p>
          )}
        </CardContent>
      </Card>

    </div>
  );
}

/* ─── SSO section ─── */

interface SsoProvider {
  id: string;
  providerType: string;
  label: string;
  issuer: string;
  clientId: string;
  clientSecret: string;
  scopes: string;
  domains: string[] | null;
  status: string;
}

function SsoSection({ workspaceId, onToast }: { workspaceId: string; onToast: (m: string) => void }) {
  const { tx } = useDashboardCopy();
  const [providers, setProviders] = useState<SsoProvider[]>([]);
  const [allowed, setAllowed] = useState(true);
  const [loaded, setLoaded] = useState(false);

  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [fLabel, setFLabel] = useState("");
  const [fIssuer, setFIssuer] = useState("");
  const [fClientId, setFClientId] = useState("");
  const [fClientSecret, setFClientSecret] = useState("");
  const [fDomains, setFDomains] = useState("");
  const [showSecret, setShowSecret] = useState(false);

  useEffect(() => {
    fetch(`/api/workspaces/${workspaceId}/sso`)
      .then(async (res) => {
        if (res.status === 403) { setAllowed(false); return { providers: [] }; }
        return res.json() as Promise<{ providers?: SsoProvider[] }>;
      })
      .then((d) => setProviders(d.providers ?? []))
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, [workspaceId]);

  function resetForm() {
    setFLabel(""); setFIssuer(""); setFClientId(""); setFClientSecret(""); setFDomains("");
    setShowForm(false);
  }

  async function addProvider() {
    if (!fLabel.trim() || !fIssuer.trim() || !fClientId.trim() || !fClientSecret) {
      onToast(tx("Điền đủ Tên, Issuer, Client ID và Client Secret."));
      return;
    }
    setSaving(true);
    try {
      const domains = fDomains.split(",").map((d) => d.trim().toLowerCase()).filter(Boolean);
      const res = await fetch(`/api/workspaces/${workspaceId}/sso`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          providerType: "oidc",
          label: fLabel.trim(),
          issuer: fIssuer.trim(),
          clientId: fClientId.trim(),
          clientSecret: fClientSecret,
          domains: domains.length ? domains : undefined,
        }),
      });
      if (res.ok) {
        const d = (await res.json()) as { provider: SsoProvider };
        setProviders((prev) => [...prev, d.provider]);
        resetForm();
        onToast(tx("Đã thêm nhà cung cấp SSO."));
      } else {
        const d = (await res.json().catch(() => ({}))) as { error?: string };
        onToast(d.error ?? tx("Thêm SSO thất bại."));
      }
    } finally { setSaving(false); }
  }

  async function toggleStatus(p: SsoProvider) {
    const next = p.status === "active" ? "disabled" : "active";
    const res = await fetch(`/api/workspaces/${workspaceId}/sso/${p.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
    if (res.ok) {
      setProviders((prev) => prev.map((x) => (x.id === p.id ? { ...x, status: next } : x)));
      onToast(next === "active" ? tx("Đã bật SSO.") : tx("Đã tắt SSO."));
    } else onToast(tx("Cập nhật thất bại."));
  }

  async function removeProvider(p: SsoProvider) {
    const res = await fetch(`/api/workspaces/${workspaceId}/sso/${p.id}`, { method: "DELETE" });
    if (res.ok) {
      setProviders((prev) => prev.filter((x) => x.id !== p.id));
      onToast(tx("Đã xoá nhà cung cấp SSO."));
    } else onToast(tx("Xoá thất bại."));
  }

  if (!loaded || !allowed) return null;

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between pb-3">
        <CardTitle className="text-[13.5px] font-semibold text-muted-foreground uppercase tracking-wide">
            {tx("Đăng nhập SSO (OIDC)")}
        </CardTitle>
        {!showForm && (
          <Button variant="outline" size="sm" onClick={() => setShowForm(true)}>
            <Plus className="size-3.5" />
            {tx("Thêm nhà cung cấp")}
          </Button>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <p className="text-[12px] text-muted-foreground -mt-1">
          {tx("Cho phép thành viên đăng nhập qua IdP của doanh nghiệp (Microsoft Entra ID, Okta, Keycloak…).")}
          {" "}{tx("Thành viên nhập email công ty ở trang đăng nhập để dùng SSO.")}
        </p>

        {providers.map((p) => (
          <div key={p.id} className="flex items-start gap-3 rounded-lg border px-3.5 py-3">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[13px] font-medium">{p.label}</span>
                <Badge
                  variant="outline"
                  className="text-[10.5px]"
                  style={
                    p.status === "active"
                      ? {
                          color: "var(--success)",
                          borderColor: "color-mix(in oklch, var(--success) 35%, transparent)",
                          background: "color-mix(in oklch, var(--success) 10%, transparent)",
                        }
                      : undefined
                  }
                >
                  {p.status === "active" ? tx("Đang bật") : tx("Đã tắt")}
                </Badge>
              </div>
              <div className="mt-0.5 truncate text-[11.5px] text-muted-foreground">{p.issuer}</div>
              {p.domains && p.domains.length > 0 && (
                <div className="mt-0.5 text-[11.5px] text-muted-foreground">
                  Domain: <span className="font-mono">{p.domains.join(", ")}</span>
                </div>
              )}
              <div className="mt-0.5 text-[11.5px] text-muted-foreground">
                Callback URL:{" "}
                <code className="rounded bg-muted px-1 py-0.5 font-mono text-[10.5px]">
                  /api/auth/sso/{p.id}/callback
                </code>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <Toggle label={p.label} on={p.status === "active"} onChange={() => toggleStatus(p)} />
              <Button
                variant="ghost"
                size="sm"
                className="text-muted-foreground hover:text-destructive"
                onClick={() => removeProvider(p)}
              >
                <Trash2 className="size-3.5" />
              </Button>
            </div>
          </div>
        ))}
        {providers.length === 0 && !showForm && (
          <p className="py-3 text-center text-[13px] text-muted-foreground">
              {tx("Chưa cấu hình nhà cung cấp SSO nào.")}
          </p>
        )}

        {showForm && (
          <div className="flex flex-col gap-3 rounded-lg border bg-muted/30 p-4">
            <div className="grid gap-1.5">
              <Label className="text-[13px]">{tx("Tên hiển thị")}</Label>
              <Input value={fLabel} onChange={(e) => setFLabel(e.target.value)} placeholder={tx("VD: Công ty ABC (Entra ID)")} />
            </div>
            <div className="grid gap-1.5">
              <Label className="text-[13px]">Issuer URL</Label>
              <Input
                value={fIssuer}
                onChange={(e) => setFIssuer(e.target.value)}
                placeholder="https://login.example.com/realms/company"
                className="font-mono text-[12px]"
              />
              <p className="text-[11.5px] text-muted-foreground">
                {tx("Phải hỗ trợ")} <code className="font-mono">/.well-known/openid-configuration</code>.
              </p>
            </div>
            <div className="grid gap-1.5">
              <Label className="text-[13px]">Client ID</Label>
              <Input value={fClientId} onChange={(e) => setFClientId(e.target.value)} className="font-mono text-[12px]" />
            </div>
            <div className="grid gap-1.5">
              <Label className="text-[13px]">Client Secret</Label>
              <div className="relative">
                <Input
                  type={showSecret ? "text" : "password"}
                  value={fClientSecret}
                  onChange={(e) => setFClientSecret(e.target.value)}
                  className="pr-9 font-mono text-[12px]"
                />
                <button
                  type="button"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  onClick={() => setShowSecret(!showSecret)}
                >
                  {showSecret ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label className="text-[13px]">{tx("Email domain (phân cách bằng dấu phẩy)")}</Label>
              <Input
                value={fDomains}
                onChange={(e) => setFDomains(e.target.value)}
                placeholder="congty.vn, congty.com"
                className="font-mono text-[12px]"
              />
              <p className="text-[11.5px] text-muted-foreground">
                {tx("Nút SSO hiện ở trang đăng nhập khi email người dùng thuộc các domain này.")}
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={resetForm} disabled={saving}>
                {tx("Huỷ")}
              </Button>
              <Button size="sm" onClick={addProvider} disabled={saving}>
                {saving ? tx("Đang lưu…") : tx("Thêm SSO")}
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}



interface NotifToggle {
  id: string;
  label: string;
  description: string;
  defaultOn: boolean;
}

const NOTIF_ITEMS: NotifToggle[] = [
  { id: "news", label: "Tin tức & cập nhật", description: "Tính năng mới và thông báo từ QR STUDIO.", defaultOn: true },
  { id: "alerts", label: "Cảnh báo quan trọng", description: "Sự cố bảo mật, hết hạn và lỗi hệ thống.", defaultOn: true },
  { id: "billing", label: "Thanh toán & gói", description: "Hoá đơn, gia hạn và thay đổi gói.", defaultOn: true },
  { id: "marketing", label: "Email marketing", description: "Khuyến mãi, mẹo dùng và nội dung từ chúng tôi.", defaultOn: false },
];

function NotificationsSection({
  prefs, toggle,
}: {
  prefs: Record<string, boolean>;
  toggle: (id: string, value: boolean) => void;
}) {
  const { tx } = useDashboardCopy();
  return (
    <div className="flex flex-col gap-5">
      <SectionHeader
        title={tx("Thông báo")}
        description={tx("Chỉ xem thử. Các thay đổi không ảnh hưởng đến email bạn nhận.")}
      />

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-[13.5px] font-semibold text-muted-foreground uppercase tracking-wide">
            {tx("Thông báo qua Email")}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col divide-y">
          {NOTIF_ITEMS.map((item, i) => (
            <div key={item.id} className={cn("flex items-center justify-between gap-4 py-3.5", i === 0 && "pt-0")}>
              <div>
                <p className="text-[13.5px] font-medium">{tx(item.label)}</p>
                <p className="text-[12px] text-muted-foreground">{tx(item.description)}</p>
              </div>
              <Toggle label={tx(item.label)} on={prefs[item.id]!} onChange={(v) => toggle(item.id, v)} />
            </div>
          ))}
        </CardContent>
      </Card>

    </div>
  );
}

/* ─── integrations section ─── */

interface Integration {
  id: string;
  name: string;
  description: string;
  connected: boolean;
  icon: string;
}

const INTEGRATIONS: Integration[] = [
  { id: "gsheets", name: "Google Sheets", description: "Xuất dữ liệu quét sang Sheets tự động.", connected: false, icon: "GS" },
  { id: "zapier", name: "Zapier", description: "Kết nối với 5000+ ứng dụng qua Zapier.", connected: false, icon: "ZP" },
  { id: "slack", name: "Slack", description: "Nhận thông báo quét trực tiếp trên Slack.", connected: false, icon: "SL" },
  { id: "discord", name: "Discord", description: "Gửi webhook sự kiện vào kênh Discord.", connected: false, icon: "DC" },
];

interface ApiKeyItem {
  id: string;
  name: string;
  keyPrefix: string;
  lastUsedAt: string | null;
  createdAt: string;
}

interface CreatedKeyResponse extends ApiKeyItem {
  rawKey: string;
}

/* ─── branding & domain section ─── */

const BRAND_COLORS = ["#2563eb", "#059669", "#dc2626", "#d97706", "#7c3aed", "#0891b2", "#be185d", "#4f46e5"];

function BrandingSection({ workspaceId, onToast }: { workspaceId: string; onToast: (m: string) => void }) {
  const { tx } = useDashboardCopy();
  const [domain, setDomain] = useState("");
  const [domainStatus, setDomainStatus] = useState<{
    domain: string | null;
    verified: boolean;
    verificationToken: string | null;
  } | null>(null);
  const [brandColor, setBrandColor] = useState("#2563eb");
  const [verifying, setVerifying] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/workspaces/${workspaceId}/domain`)
      .then((r) => r.json())
      .then((d) => { setDomain(d.domain ?? ""); setDomainStatus(d); })
      .catch(() => {})
      .finally(() => setLoading(false));
    fetch(`/api/workspaces/${workspaceId}/branding`)
      .then((r) => r.json())
      .then((d) => { if (d.brandColor) setBrandColor(d.brandColor); })
      .catch(() => {});
  }, [workspaceId]);

  async function handleSaveDomain() {
    if (!domain.trim()) return;
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/domain`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain: domain.trim() }),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error ?? "Failed"); }
      const d = await res.json();
      setDomainStatus(d);
      onToast(tx("Đã đặt tên miền. Vui lòng thêm bản ghi TXT và xác minh."));
    } catch (e) { onToast(e instanceof Error ? e.message : "Failed to set domain"); }
  }

  async function handleVerify() {
    setVerifying(true);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/domain/verify`, { method: "POST" });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error ?? "Failed"); }
      const d = await res.json();
      setDomainStatus(d);
      onToast(tx("Đã xác minh tên miền"));
    } catch (e) { onToast(e instanceof Error ? e.message : "Verification failed"); }
    finally { setVerifying(false); }
  }

  async function handleRemoveDomain() {
    if (!confirm(tx("Xóa tên miền này?"))) return;
    try {
      await fetch(`/api/workspaces/${workspaceId}/domain`, { method: "DELETE" });
      setDomain("");
      setDomainStatus(null);
      onToast(tx("Đã xóa tên miền."));
    } catch (e) { onToast(e instanceof Error ? e.message : "Failed to remove"); }
  }

  async function handleSaveColor() {
    try {
      await fetch(`/api/workspaces/${workspaceId}/branding`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ brandColor }),
      });
      onToast(tx("Đã lưu màu thương hiệu."));
    } catch (e) { onToast(e instanceof Error ? e.message : "Failed to save"); }
  }

  return (
    <div className="flex flex-col gap-5">
      <SectionHeader
        title={tx("Thương hiệu & Tên miền")}
        description={tx("Tùy chỉnh giao diện thương hiệu và gắn tên miền riêng cho QR codes.")}
      />

      {/* Brand color */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-[13.5px] font-semibold text-muted-foreground uppercase tracking-wide">
            {tx("Màu thương hiệu")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {BRAND_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setBrandColor(c)}
                className={cn(
                  "size-8 rounded-full border-2 transition-all",
                  brandColor === c ? "border-foreground scale-110" : "border-transparent",
                )}
                style={{ backgroundColor: c }}
              />
            ))}
            <input
              type="color"
              value={brandColor}
              onChange={(e) => setBrandColor(e.target.value)}
              className="size-8 rounded-full border-2 border-input cursor-pointer"
            />
          </div>
          <div className="flex items-center gap-3">
            <div className="h-8 w-16 rounded-lg flex items-center justify-center text-[11px] font-bold text-white" style={{ backgroundColor: brandColor }}>
              Aa
            </div>
            <code className="text-[12px] font-mono">{brandColor}</code>
            <Button variant="outline" size="sm" className="ml-auto" onClick={handleSaveColor}>
              {tx("Lưu màu")}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Custom Domain */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-[13.5px] font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-2">
            <Globe className="size-4" />
            {tx("Tên miền riêng")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {loading ? (
            <p className="text-[13px] text-muted-foreground">{tx("Đang tải...")}</p>
          ) : (
            <>
              <div className="flex items-center gap-3">
                <Input
                  placeholder="vd: qr.example.com"
                  value={domain}
                  onChange={(e) => setDomain(e.target.value)}
                  className="flex-1 font-mono text-[13px]"
                />
                <Button size="sm" onClick={handleSaveDomain}>
                  {tx("Lưu")}
                </Button>
                {domainStatus?.domain && (
                  <Button variant="ghost" size="sm" className="text-destructive" onClick={handleRemoveDomain}>
                    {tx("Xóa")}
                  </Button>
                )}
              </div>

              {domainStatus?.domain && (
                <div className="space-y-3 rounded-lg border bg-muted/20 p-4">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-medium">{tx("Tên miền:")}</span>
                    <code className="text-[13px] font-mono">{domainStatus.domain}</code>
                    {domainStatus.verified ? (
                      <Badge className="bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 text-[11px]">
                        ✅ {tx("Đã xác minh")}
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-[11px]">
                        ⏳ {tx("Chờ xác minh")}
                      </Badge>
                    )}
                  </div>

                  {!domainStatus.verified && domainStatus.verificationToken && (
                    <div className="space-y-2">
                      <p className="text-[12px] text-muted-foreground">
                        {tx("Thêm bản ghi TXT sau vào DNS của bạn:")}
                      </p>
                      <div className="rounded border bg-background px-3 py-2">
                        <p className="text-[11px] text-muted-foreground">{tx("Loại:")} <b>TXT</b></p>
                        <p className="text-[11px] text-muted-foreground">{tx("Tên:")} <b>{domainStatus.domain}</b></p>
                        <p className="text-[11px] text-muted-foreground">{tx("Giá trị:")}</p>
                        <code className="block mt-1 font-mono text-[12px] break-all select-all bg-muted rounded px-2 py-1">
                          {domainStatus.verificationToken}
                        </code>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleVerify}
                        disabled={verifying}
                      >
                        {verifying ? tx("Đang xác minh...") : tx("Xác minh tên miền")}
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function IntegrationsSection({ workspaceId, onToast }: { workspaceId: string; onToast: (m: string) => void }) {
  const { locale, tx } = useDashboardCopy();
  const [connected, setConnected] = useState<Record<string, boolean>>(
    Object.fromEntries(INTEGRATIONS.map((i) => [i.id, i.connected])),
  );
  const [connConfigs, setConnConfigs] = useState<Record<string, { id: string; label: string }>>({});
  const [loading, setLoading] = useState(true);
  const [connectDialog, setConnectDialog] = useState<string | null>(null); // provider id
  const [webhookUrl, setWebhookUrl] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [keys, setKeys] = useState<ApiKeyItem[]>([]);
  const [revealedKeys, setRevealedKeys] = useState<Record<string, boolean>>({});
  const [showCreate, setShowCreate] = useState(false);
  const [newKeyName, setNewKeyName] = useState("");
  const [creating, setCreating] = useState(false);
  const [createdKey, setCreatedKey] = useState<CreatedKeyResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Fetch real integration connections
  useEffect(() => {
    fetch(`/api/workspaces/${workspaceId}/integrations`)
      .then((r) => r.json())
      .then((data) => {
        const conns = (data.connections ?? []) as Array<{ provider: string; id: string; label: string }>;
        const status: Record<string, boolean> = {};
        const configs: Record<string, { id: string; label: string }> = {};
        for (const c of conns) {
          status[c.provider] = true;
          configs[c.provider] = { id: c.id, label: c.label };
        }
        setConnected((prev) => ({ ...prev, ...status }));
        setConnConfigs(configs);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [workspaceId]);

  async function connectIntegration(provider: string) {
    if (provider === "gsheets") {
      try {
        const res = await fetch(`/api/workspaces/${workspaceId}/integrations`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ provider, label: "Google Sheets" }),
        });
        if (!res.ok) throw new Error("Failed to create connection");
        const data = await res.json();
        window.location.href = `/api/integrations/google-sheets?workspaceId=${workspaceId}&connId=${data.connection.id}`;
      } catch (e) {
        onToast(e instanceof Error ? e.message : "Failed to connect");
      }
      return;
    }
    setConnectDialog(provider);
    setWebhookUrl("");
  }

  async function confirmWebhookConnect() {
    if (!connectDialog || !webhookUrl.trim()) return;
    setConnecting(true);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/integrations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: connectDialog,
          label: INTEGRATIONS.find((i) => i.id === connectDialog)?.name ?? connectDialog,
          webhookUrl: webhookUrl.trim(),
        }),
      });
      if (!res.ok) throw new Error("Failed to connect");
      const data = await res.json();
      setConnected((prev) => ({ ...prev, [connectDialog]: true }));
      setConnConfigs((prev) => ({ ...prev, [connectDialog]: { id: data.connection.id, label: data.connection.label } }));
      const integrationName = INTEGRATIONS.find((i) => i.id === connectDialog)?.name ?? connectDialog;
      setConnectDialog(null);
      onToast(tx("Đã kết nối {name}.", { name: integrationName }));
    } catch (e) {
      onToast(e instanceof Error ? e.message : "Failed to connect");
    } finally {
      setConnecting(false);
    }
  }

  async function disconnectIntegration(provider: string) {
    const config = connConfigs[provider];
    if (!config) return;
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/integrations/${config.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to disconnect");
      setConnected((prev) => ({ ...prev, [provider]: false }));
      setConnConfigs((prev) => { const c = { ...prev }; delete c[provider]; return c; });
      const integrationName = INTEGRATIONS.find((i) => i.id === provider)?.name ?? provider;
      onToast(tx("Đã ngắt kết nối {name}.", { name: integrationName }));
    } catch (e) {
      onToast(e instanceof Error ? e.message : "Failed to disconnect");
    }
  }

  const fetchKeys = useCallback(async () => {
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/api-keys`);
      if (!res.ok) throw new Error("Failed to fetch API keys");
      const data = await res.json();
      setKeys(data.keys ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load API keys");
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => { fetchKeys(); }, [fetchKeys]);

  async function handleCreate() {
    if (!newKeyName.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/api-keys`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newKeyName.trim() }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error ?? "Failed to create key");
      }
      const data = await res.json();
      setCreatedKey(data.key);
      setNewKeyName("");
      await fetchKeys();
      onToast(tx("Đã tạo API key thành công."));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create key");
    } finally {
      setCreating(false);
    }
  }

  async function handleRevoke(keyId: string, keyName: string) {
    if (!confirm(tx("Thu hồi key {name}? Hành động này không thể hoàn tác.", { name: keyName }))) return;
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/api-keys/${keyId}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to revoke key");
      onToast(tx("Đã thu hồi key {name}.", { name: keyName }));
      setKeys((prev) => prev.filter((k) => k.id !== keyId));
    } catch (e) {
      onToast(e instanceof Error ? e.message : "Failed to revoke key");
    }
  }

  function fmtDate(iso: string) {
    try {
      return new Date(iso).toLocaleDateString(locale, {
        day: "2-digit", month: "2-digit", year: "numeric",
        hour: "2-digit", minute: "2-digit",
      });
    } catch { return iso; }
  }

  function maskKeyDisplay(prefix: string) {
    if (prefix.length > 8) {
      return prefix.slice(0, 8) + "•".repeat(24) + prefix.slice(-4);
    }
    return prefix;
  }

  return (
    <div className="flex flex-col gap-5">
      <SectionHeader
        title={tx("Tích hợp & API")}
        description={tx("Kết nối với công cụ bên ngoài và quản lý API key.")}
      />

      {/* integrations grid */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-[13.5px] font-semibold text-muted-foreground uppercase tracking-wide">
            {tx("Tích hợp")}
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          {INTEGRATIONS.map((intg) => {
            const isOn = connected[intg.id]!;
            return (
              <div
                key={intg.id}
                className="flex items-center gap-3.5 rounded-lg border p-4 transition-[border-color]"
                style={
                  isOn
                    ? {
                        borderColor: "color-mix(in oklch, var(--primary) 40%, transparent)",
                        background: "color-mix(in oklch, var(--primary) 5%, var(--card))",
                      }
                    : undefined
                }
              >
                <div
                  className="grid size-10 shrink-0 place-items-center rounded-lg font-mono text-[11px] font-bold"
                  style={{
                    background: "var(--secondary)",
                    color: "var(--secondary-foreground)",
                  }}
                >
                  {intg.icon}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] font-medium">{intg.name}</p>
                  <p className="text-[11.5px] text-muted-foreground leading-snug">{tx(intg.description)}</p>
                </div>
                <Button
                  variant={isOn ? "outline" : "default"}
                  size="sm"
                  className="shrink-0"
                  disabled={loading}
                  onClick={() => {
                    if (isOn) {
                      disconnectIntegration(intg.id);
                    } else {
                      connectIntegration(intg.id);
                    }
                  }}
                >
                  {loading ? "..." : isOn ? tx("Ngắt kết nối") : tx("Kết nối")}
                </Button>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Webhook connect dialog */}
      {connectDialog && (
        <Card className="border-primary/40">
          <CardContent className="pt-4">
            <p className="text-[13px] font-medium mb-2">
              {tx("Nhập Webhook URL cho {name}", { name: INTEGRATIONS.find((i) => i.id === connectDialog)?.name ?? "" })}
            </p>
            <div className="flex items-center gap-2">
              <input
                className="flex-1 rounded-lg border px-3 py-1.5 text-sm bg-background font-mono"
                placeholder="https://hooks.example.com/..."
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") confirmWebhookConnect(); }}
              />
              <Button size="sm" onClick={confirmWebhookConnect} disabled={connecting || !webhookUrl.trim()}>
                {connecting ? tx("Đang kết nối...") : tx("Kết nối")}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setConnectDialog(null)} disabled={connecting}>
                <X className="size-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* API keys */}
      <Card className="overflow-hidden p-0">
        <div className="flex items-center gap-2 border-b px-[18px] py-4">
          <span className="text-[14px] font-semibold">API Keys</span>
          <Button
            variant="outline"
            size="sm"
            className="ml-auto"
            onClick={() => { setShowCreate(true); setCreatedKey(null); setNewKeyName(""); }}
          >
            <Plus className="size-3.5" />
            {tx("Tạo key mới")}
          </Button>
        </div>

        {/* Create key dialog */}
        {showCreate && (
          <div className="border-b px-[18px] py-4 bg-muted/30">
            {createdKey ? (
              <div className="space-y-3">
                <p className="text-[13px] font-medium text-amber-600 flex items-center gap-2">
                  <AlertCircle className="size-4" />
                  {tx("Đây là lần duy nhất bạn thấy key này. Hãy sao chép ngay!")}
                </p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 rounded border bg-background px-3 py-2 font-mono text-[12px] break-all select-all">
                    {createdKey.rawKey}
                  </code>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      navigator.clipboard.writeText(createdKey.rawKey);
                      onToast(tx("Đã sao chép key."));
                    }}
                  >
                    <Copy className="size-3.5" />
                  </Button>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setShowCreate(false)}>
                  {tx("Đóng")}
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <Input
                  placeholder={tx("Nhập tên cho key (VD: Production, Dev, CI/CD...)")}
                  value={newKeyName}
                  onChange={(e) => setNewKeyName(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") handleCreate(); }}
                  className="flex-1"
                  disabled={creating}
                />
                <Button size="sm" onClick={handleCreate} disabled={creating || !newKeyName.trim()}>
                  {creating ? tx("Đang tạo...") : tx("Tạo")}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setShowCreate(false)} disabled={creating}>
                  <X className="size-4" />
                </Button>
              </div>
            )}
            {error && <p className="mt-2 text-[12px] text-destructive">{error}</p>}
          </div>
        )}

        {/* Keys table */}
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-[18px]">{tx("Tên")}</TableHead>
                <TableHead>API Key</TableHead>
                <TableHead>{tx("Tạo lúc")}</TableHead>
                <TableHead>{tx("Dùng gần nhất")}</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-[13px] text-muted-foreground py-8">
                    {tx("Đang tải...")}
                  </TableCell>
                </TableRow>
              ) : keys.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-[13px] text-muted-foreground py-8">
                    {tx("Chưa có API key nào. Nhấn \"Tạo key mới\" để bắt đầu.")}
                  </TableCell>
                </TableRow>
              ) : (
                keys.map((k) => {
                  const shown = revealedKeys[k.id];
                  const displayKey = shown ? k.keyPrefix : maskKeyDisplay(k.keyPrefix);
                  return (
                    <TableRow key={k.id}>
                      <TableCell className="pl-[18px] font-medium text-[13px]">{k.name}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <code className="font-mono text-[12px]">{displayKey}</code>
                          <button
                            className="text-muted-foreground hover:text-foreground transition-colors"
                            onClick={() => setRevealedKeys((p) => ({ ...p, [k.id]: !shown }))}
                          >
                            {shown ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                          </button>
                          <button
                            className="text-muted-foreground hover:text-foreground transition-colors"
                            onClick={() => {
                              navigator.clipboard.writeText(k.keyPrefix);
                              onToast(tx("Đã sao chép key."));
                            }}
                          >
                            <Copy className="size-3.5" />
                          </button>
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-[12.5px] text-muted-foreground">{fmtDate(k.createdAt)}</TableCell>
                      <TableCell className="font-mono text-[12.5px] text-muted-foreground">
                        {k.lastUsedAt ? fmtDate(k.lastUsedAt) : tx("Chưa dùng")}
                      </TableCell>
                      <TableCell className="pr-[18px] text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-muted-foreground hover:text-destructive text-[12px]"
                          onClick={() => handleRevoke(k.id, k.name)}
                        >
                          {tx("Thu hồi")}
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
  );
}

/* ─── coming soon overlay ─── */

function BlurredSection({ children }: { children: React.ReactNode }) {
  const { tx } = useDashboardCopy();
  return (
    <div className="relative">
      <div inert className="blur-[3px] pointer-events-none select-none">
        {children}
      </div>
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="flex flex-col items-center gap-2 rounded-xl bg-background/80 backdrop-blur-sm px-8 py-6 shadow-xl border">
          <Badge variant="outline" className="text-xs px-3 py-1">
            🚧 {tx("Coming Soon")}
          </Badge>
          <p className="text-sm text-muted-foreground">{tx("Tính năng đang được phát triển")}</p>
        </div>
      </div>
    </div>
  );
}

/* ─── tab nav config ─── */

const TABS: { id: Tab; label: string; icon: typeof Building2 }[] = [
  { id: "workspace", label: "Workspace", icon: Building2 },
  { id: "security", label: "Tài khoản & Bảo mật", icon: ShieldCheck },
  { id: "notifications", label: "Thông báo", icon: Bell },
  { id: "billing", label: "Thanh toán", icon: CreditCard },
  { id: "branding", label: "Thương hiệu & Tên miền", icon: Palette },
  { id: "integrations", label: "Tích hợp & API", icon: Zap },
];

/* ─── main panel ─── */

export default function SettingsPanel({
  workspaceId,
  workspaceName,
  workspaceLogoUrl,
  isOwner,
  sessions,
  initialLocale,
  initialTimezone,
  timezoneOptions,
  initialTab,
  billing,
}: Props) {
  const { tx } = useDashboardCopy();
  const [tab, setTab] = useState<Tab>(initialTab);
  const activeTab = tab === "billing" && !billing ? "workspace" : tab;
  const availableTabs = TABS.filter((item) => item.id !== "billing" || Boolean(billing));
  const toast = useToast();
  const draft = useWorkspaceDraft(workspaceName, workspaceLogoUrl, initialTimezone);
  const [preview, setPreview] = useState(() =>
    Object.fromEntries(NOTIF_ITEMS.map(item => [item.id, item.defaultOn])),
  );
  const nav = useRef<HTMLElement>(null);
  const indicator = useRef<HTMLSpanElement>(null);
  const [from, setFrom] = useState<string>();

  function select(id: Tab, button: HTMLButtonElement) {
    if (id === activeTab) return;
    const start = indicator.current?.getBoundingClientRect();
    const end = button.getBoundingClientRect();
    if (start && end.width && end.height) {
      setFrom(`translate(${start.left - end.left}px, ${start.top - end.top}px) scale(${start.width / end.width}, ${start.height / end.height})`);
    }
    setTab(id);
  }

  useEffect(() => {
    const row = nav.current;
    const button = row?.querySelector<HTMLElement>("[aria-current]");
    if (!row || !button) return;
    function reveal() {
      if (row && button && row.scrollWidth > row.clientWidth) {
        row.scrollLeft = button.offsetLeft - (row.clientWidth - button.offsetWidth) / 2;
      }
    }
    reveal();
    window.addEventListener("resize", reveal);
    return () => window.removeEventListener("resize", reveal);
  }, [activeTab]);

  return (
    <div data-testid="workspace-settings-panel" className="flex min-h-0 flex-col gap-6 md:flex-row">
      <nav
        ref={nav}
        aria-label={tx("Cài đặt Workspace")}
        className="relative flex min-w-0 shrink-0 gap-1 overflow-x-auto p-1 md:w-60 md:flex-col md:gap-0.5 md:self-start"
      >
        {availableTabs.map((t, index) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              aria-current={active ? "page" : undefined}
              onClick={event => select(t.id, event.currentTarget)}
              onKeyDown={event => {
                if (event.altKey || event.ctrlKey || event.metaKey) return;
                const count = availableTabs.length;
                const keys: Record<string, number> = {
                  ArrowDown: (index + 1) % count, ArrowRight: (index + 1) % count,
                  ArrowUp: (index + count - 1) % count, ArrowLeft: (index + count - 1) % count,
                  Home: 0, End: count - 1,
                };
                const next = keys[event.key];
                if (next === undefined) return;
                event.preventDefault();
                const target = nav.current?.querySelectorAll("button")[next];
                if (!target) return;
                select(availableTabs[next]!.id, target);
                target.focus({ preventScroll: true });
              }}
              className={cn(
                "relative flex min-h-11 shrink-0 items-center gap-2 rounded-md px-3 text-left text-xs font-medium focus-visible:ring-2 focus-visible:ring-ring md:min-h-9 md:px-2.5 md:text-[13.5px]",
                active ? "text-accent-foreground" : "text-muted-foreground hover:bg-accent/50 hover:text-accent-foreground",
              )}
            >
              {active && <span
                ref={indicator}
                aria-hidden="true"
                className={cn("pointer-events-none absolute inset-0 origin-top-left rounded-md bg-accent", from && styles.indicator)}
                style={{ "--selection-from": from } as CSSProperties}
              />}
              <Icon className={cn("relative size-4 shrink-0", active && "text-primary")} />
              <span className="relative whitespace-nowrap md:whitespace-normal">{tx(t.label)}</span>
              {active && <ChevronRight className="relative ml-auto hidden size-3.5 shrink-0 opacity-50 md:block" />}
            </button>
          );
        })}
      </nav>

      <div key={activeTab} className={cn("min-w-0 flex-1", from && styles.section)}>
        {activeTab === "workspace" && (
          <WorkspaceSection
            workspaceId={workspaceId}
            draft={draft}
            isOwner={isOwner}
            onToast={toast.show}
            initialLocale={initialLocale}
            timezoneOptions={timezoneOptions}
          />
        )}
        {activeTab === "security" && (
          <div className="flex flex-col gap-5">
            <SecuritySection
              sessions={sessions}
              onToast={toast.show}
            />
            <SsoSection workspaceId={workspaceId} onToast={toast.show} />
          </div>
        )}
        {activeTab === "notifications" && (
          <NotificationsSection
            prefs={preview}
            toggle={(id, value) => setPreview(current => ({ ...current, [id]: value }))}
          />
        )}
        {activeTab === "billing" && billing && <BillingPanel {...billing} view="settings" />}
        {activeTab === "branding" && (
          <BlurredSection>
            <BrandingSection workspaceId={workspaceId} onToast={toast.show} />
          </BlurredSection>
        )}
        {activeTab === "integrations" && (
          <BlurredSection>
            <IntegrationsSection workspaceId={workspaceId} onToast={toast.show} />
          </BlurredSection>
        )}
      </div>

      {toast.el}
    </div>
  );
}
