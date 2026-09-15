"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Megaphone, UserPlus, MessageSquareHeart, ShoppingBag,
  Check, Printer, Store, Share2, Mail, Package, CalendarDays,
  ScanLine, MessageSquare, ShoppingCart, X, Plus, ChevronLeft,
  QrCode,
} from "lucide-react";
import { useOptionalLocale } from "@/lib/intl-client";
import { dashboardText } from "@/lib/dashboard-copy";

const OBJECTIVES = [
  {
    id: "awareness", icon: Megaphone,
    label: "Nhận diện",
    desc: "Tăng lượt quét & tiếp cận",
    defaultMetric: "scans",
  },
  {
    id: "leads", icon: UserPlus,
    label: "Thu thập lead",
    desc: "Form, đăng ký thành viên",
    defaultMetric: "signups",
  },
  {
    id: "feedback", icon: MessageSquareHeart,
    label: "Phản hồi",
    desc: "Đánh giá, khảo sát",
    defaultMetric: "responses",
  },
  {
    id: "sales", icon: ShoppingBag,
    label: "Bán hàng",
    desc: "Khuyến mãi, đặt hàng",
    defaultMetric: "orders",
  },
] as const;

const CHANNELS = [
  { id: "print", icon: Printer, label: "In ấn" },
  { id: "pos", icon: Store, label: "Tại quầy" },
  { id: "social", icon: Share2, label: "Mạng XH" },
  { id: "email", icon: Mail, label: "Email" },
  { id: "pack", icon: Package, label: "Bao bì" },
  { id: "event", icon: CalendarDays, label: "Sự kiện" },
] as const;

const METRICS = [
  { id: "scans", icon: ScanLine, label: "Lượt quét" },
  { id: "signups", icon: UserPlus, label: "Đăng ký" },
  { id: "responses", icon: MessageSquare, label: "Phản hồi" },
  { id: "orders", icon: ShoppingCart, label: "Đơn hàng" },
] as const;

type ObjectiveId = typeof OBJECTIVES[number]["id"];
type ChannelId = typeof CHANNELS[number]["id"];
type MetricId = typeof METRICS[number]["id"];

interface QrItem { id: string; name: string; type: string; }
interface MemberItem { id: string; userId: string; name: string; }
interface OwnerEntry { userId: string; name: string; isLead: boolean; }

export function CreateCampaignForm({ workspaceId }: { workspaceId: string }) {
  const router = useRouter();
  const locale = useOptionalLocale();
  const tx = (value: string, vars?: Record<string, string | number>) => dashboardText(locale, value, vars);

  // Form state
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [objective, setObjective] = useState<ObjectiveId>("awareness");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [noLimit, setNoLimit] = useState(false);
  const [channels, setChannels] = useState<ChannelId[]>(["print", "social"]);
  const [metric, setMetric] = useState<MetricId>("scans");
  const [kpiTarget, setKpiTarget] = useState("1000");
  const [attachedQrIds, setAttachedQrIds] = useState<string[]>([]);
  const [owners, setOwners] = useState<OwnerEntry[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Picker data
  const [availableQrs, setAvailableQrs] = useState<QrItem[]>([]);
  const [availableMembers, setAvailableMembers] = useState<MemberItem[]>([]);
  const [qrPickerOpen, setQrPickerOpen] = useState(false);
  const [ownerPickerOpen, setOwnerPickerOpen] = useState(false);

  useEffect(() => {
    fetch(`/api/workspaces/${workspaceId}/qr?limit=100`)
      .then((r) => r.json())
      .then((d) => setAvailableQrs(d.items ?? []));
    fetch(`/api/workspaces/${workspaceId}/members`)
      .then((r) => r.json())
      .then((d) =>
        setAvailableMembers(
          (d.members ?? []).map((m: { id: string; userId: string; user?: { name?: string } }) => ({
            id: m.id,
            userId: m.userId,
            name: m.user?.name ?? m.userId,
          }))
        )
      );
  }, [workspaceId]);

  // Close pickers on outside click
  useEffect(() => {
    function handleClick() {
      setQrPickerOpen(false);
      setOwnerPickerOpen(false);
    }
    document.addEventListener("click", handleClick);
    return () => document.removeEventListener("click", handleClick);
  }, []);

  function toggleChannel(id: ChannelId) {
    setChannels((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]
    );
  }

  function setObjectiveAndMetric(id: ObjectiveId) {
    setObjective(id);
    const obj = OBJECTIVES.find((o) => o.id === id);
    if (obj) setMetric(obj.defaultMetric as MetricId);
  }

  function addQr(qr: QrItem) {
    setAttachedQrIds((prev) => [...prev, qr.id]);
    setQrPickerOpen(false);
  }

  function removeQr(qrId: string) {
    setAttachedQrIds((prev) => prev.filter((id) => id !== qrId));
  }

  function addOwner(member: MemberItem) {
    setOwners((prev) => [
      ...prev,
      { userId: member.userId, name: member.name, isLead: prev.length === 0 },
    ]);
    setOwnerPickerOpen(false);
  }

  function removeOwner(userId: string) {
    setOwners((prev) => {
      const next = prev.filter((o) => o.userId !== userId);
      if (next.length > 0 && !next.find((o) => o.isLead) && next[0]) next[0].isLead = true;
      return next;
    });
  }

  async function handleSubmit(asDraft: boolean) {
    if (!name.trim()) { setError(tx("Vui lòng nhập tên chiến dịch.")); return; }
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/campaigns`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          description: desc.trim() || undefined,
          startDate: startDate || undefined,
          endDate: noLimit ? undefined : (endDate || undefined),
          objective,
          channels: channels.length ? channels : undefined,
          kpiMetric: metric,
          kpiTarget: kpiTarget ? Number(kpiTarget) : undefined,
          ownerIds: owners.map((o) => ({ userId: o.userId, isLead: o.isLead })),
          attachQrIds: attachedQrIds.length ? attachedQrIds : undefined,
          status: asDraft ? "draft" : "active",
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error((d as { error?: string }).error ?? tx("Tạo chiến dịch thất bại."));
      }
      router.push(`/workspaces/${workspaceId}/campaigns`);
    } catch (e) {
      setError(e instanceof Error ? e.message : tx("Lỗi không xác định."));
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-6 p-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
        <Link
          href={`/workspaces/${workspaceId}/campaigns`}
          className="hover:text-foreground transition-colors flex items-center gap-1"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          {tx("Chiến dịch")}
        </Link>
        <span>/</span>
        <span className="text-foreground font-medium">{tx("Tạo mới")}</span>
      </div>

      <h1 className="text-[23px] font-semibold tracking-tight -mt-2">
        {tx("Tạo chiến dịch")}
      </h1>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <div className="flex gap-6 items-start">
        {/* Main form — left column */}
        <div className="flex-1 min-w-0 flex flex-col gap-5">

          {/* Section 1 — Thông tin cơ bản */}
          <div className="rounded-xl border bg-card p-5 flex flex-col gap-4">
            <h2 className="text-[13px] font-semibold uppercase tracking-wider text-muted-foreground">
              {tx("Thông tin cơ bản")}
            </h2>
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium">{tx("Tên chiến dịch")}</label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={tx("VD: Khuyến mãi Tết 2026")}
                className="h-9"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium">
                {tx("Mô tả")} <span className="text-muted-foreground font-normal">{tx("(tuỳ chọn)")}</span>
              </label>
              <textarea
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                placeholder={tx("Mục đích, ghi chú nội bộ về chiến dịch…")}
                rows={3}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          </div>

          {/* Section 2 — Mục tiêu */}
          <div className="rounded-xl border bg-card p-5 flex flex-col gap-4">
            <h2 className="text-[13px] font-semibold uppercase tracking-wider text-muted-foreground">
              {tx("Mục tiêu chiến dịch")}
            </h2>
            <div className="grid grid-cols-2 gap-2.5">
              {OBJECTIVES.map((obj) => {
                const Icon = obj.icon;
                const selected = objective === obj.id;
                return (
                  <button
                    key={obj.id}
                    type="button"
                    onClick={() => setObjectiveAndMetric(obj.id)}
                    className={[
                      "relative flex items-start gap-3 rounded-lg border p-3.5 text-left transition-all",
                      selected
                        ? "border-primary bg-primary/5 ring-1 ring-primary"
                        : "border-border hover:border-primary/40 hover:bg-accent",
                    ].join(" ")}
                  >
                    <span className={[
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-md",
                      selected ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground",
                    ].join(" ")}>
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium">{tx(obj.label)}</div>
                      <div className="text-[11px] text-muted-foreground mt-0.5">{tx(obj.desc)}</div>
                    </div>
                    {selected && (
                      <span className="absolute top-2.5 right-2.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
                        <Check className="h-2.5 w-2.5" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 3 — Thời gian chạy */}
          <div className="rounded-xl border bg-card p-5 flex flex-col gap-4">
            <h2 className="text-[13px] font-semibold uppercase tracking-wider text-muted-foreground">
              {tx("Thời gian chạy")}
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-medium">{tx("Bắt đầu")}</label>
                <Input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="h-9"
                />
              </div>
              <div className={["flex flex-col gap-1.5 transition-opacity", noLimit ? "opacity-40" : ""].join(" ")}>
                <label className="text-sm font-medium">{tx("Kết thúc")}</label>
                <Input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  disabled={noLimit}
                  className="h-9"
                />
              </div>
            </div>
            <Switch
              id="noLimit"
              checked={noLimit}
              onChange={setNoLimit}
              label={tx("Không giới hạn thời gian")}
              description={tx("Chiến dịch chạy liên tục cho đến khi tắt thủ công")}
            />
          </div>

          {/* Section 4 — Kênh phân phối */}
          <div className="rounded-xl border bg-card p-5 flex flex-col gap-4">
            <div className="flex items-baseline gap-2">
              <h2 className="text-[13px] font-semibold uppercase tracking-wider text-muted-foreground">
                {tx("Kênh phân phối")}
              </h2>
              <span className="text-[11px] text-muted-foreground">{tx("(Chọn nhiều)")}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {CHANNELS.map((ch) => {
                const Icon = ch.icon;
                const on = channels.includes(ch.id);
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => toggleChannel(ch.id)}
                    className={[
                      "flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-all",
                      on
                        ? "border-primary bg-primary/10 text-primary font-medium"
                        : "border-border hover:border-primary/40 text-muted-foreground hover:text-foreground",
                    ].join(" ")}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {tx(ch.label)}
                    {on && <Check className="h-3 w-3 ml-0.5" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 5 — Chỉ tiêu KPI */}
          <div className="rounded-xl border bg-card p-5 flex flex-col gap-4">
            <h2 className="text-[13px] font-semibold uppercase tracking-wider text-muted-foreground">
              {tx("Chỉ tiêu (KPI)")}
            </h2>
            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium">{tx("Đo lường theo")}</label>
              <div className="flex flex-wrap gap-2">
                {METRICS.map((m) => {
                  const Icon = m.icon;
                  const on = metric === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMetric(m.id)}
                      className={[
                        "flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm transition-all",
                        on
                          ? "border-primary bg-primary/10 text-primary font-medium"
                          : "border-border hover:border-primary/40 text-muted-foreground",
                      ].join(" ")}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {tx(m.label)}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-medium">{tx("Mục tiêu")}</label>
                <Input
                  type="number"
                  value={kpiTarget}
                  onChange={(e) => setKpiTarget(e.target.value)}
                  min="0"
                  className="h-9"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-medium">{tx("Đơn vị")}</label>
                <div className="flex h-9 items-center rounded-md border bg-muted px-3 text-sm text-muted-foreground">
                  {tx(METRICS.find((m) => m.id === metric)?.label ?? metric)}
                </div>
              </div>
            </div>
          </div>

          {/* Section 6 — Gắn mã QR */}
          <div className="rounded-xl border bg-card p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[13px] font-semibold uppercase tracking-wider text-muted-foreground">
                {tx("Gắn mã QR")}
              </h2>
              <span className="text-sm text-muted-foreground">{attachedQrIds.length} QR</span>
            </div>

            {attachedQrIds.length > 0 && (
              <div className="flex flex-col gap-2">
                {attachedQrIds.map((qrId) => {
                  const qr = availableQrs.find((q) => q.id === qrId);
                  if (!qr) return null;
                  return (
                    <div key={qrId} className="flex items-center gap-3 rounded-lg border bg-muted/30 px-3 py-2">
                      <span className="flex h-7 w-7 items-center justify-center rounded-md bg-muted text-muted-foreground">
                        <QrCode className="h-3.5 w-3.5" />
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium truncate">{qr.name}</div>
                        <div className="text-[11px] text-muted-foreground">{qrId.slice(0, 8)}…</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeQr(qrId)}
                        className="text-muted-foreground hover:text-foreground"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="relative" onClick={(e) => e.stopPropagation()}>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => { setQrPickerOpen((v) => !v); setOwnerPickerOpen(false); }}
                className="gap-1.5"
              >
                <Plus className="h-3.5 w-3.5" />
                {tx("Thêm QR")}
              </Button>

              {qrPickerOpen && (
                <div className="absolute left-0 top-full mt-1 z-10 w-72 rounded-xl border bg-popover shadow-md p-2">
                  <div className="px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                    {tx("Mã QR")}
                  </div>
                  {availableQrs.filter((q) => !attachedQrIds.includes(q.id)).length === 0 ? (
                    <div className="px-3 py-4 text-center text-sm text-muted-foreground">{tx("Đã thêm hết")}</div>
                  ) : (
                    availableQrs
                      .filter((q) => !attachedQrIds.includes(q.id))
                      .map((qr) => (
                        <button
                          key={qr.id}
                          type="button"
                          onClick={() => addQr(qr)}
                          className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left hover:bg-accent transition-colors"
                        >
                          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-muted">
                            <QrCode className="h-3.5 w-3.5 text-muted-foreground" />
                          </span>
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-medium truncate">{qr.name}</div>
                            <div className="text-[11px] text-muted-foreground">{qr.type}</div>
                          </div>
                          <Plus className="h-3.5 w-3.5 text-muted-foreground" />
                        </button>
                      ))
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Section 7 — Người phụ trách */}
          <div className="rounded-xl border bg-card p-5 flex flex-col gap-4">
            <h2 className="text-[13px] font-semibold uppercase tracking-wider text-muted-foreground">
              {tx("Phụ trách")}
            </h2>

            {owners.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {owners.map((owner) => (
                  <span
                    key={owner.userId}
                    className={[
                      "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-sm",
                      owner.isLead ? "border-primary/40 bg-primary/5" : "border-border bg-muted/30",
                    ].join(" ")}
                  >
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/20 text-[10px] font-bold text-primary">
                      {owner.name.charAt(0).toUpperCase()}
                    </span>
                    {owner.name}
                    {owner.isLead && (
                      <span className="text-[11px] font-semibold text-primary">{tx("(chính)")}</span>
                    )}
                    <button
                      type="button"
                      onClick={() => removeOwner(owner.userId)}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="relative" onClick={(e) => e.stopPropagation()}>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => { setOwnerPickerOpen((v) => !v); setQrPickerOpen(false); }}
                className="gap-1.5"
              >
                <UserPlus className="h-3.5 w-3.5" />
                {tx("Thêm thành viên")}
              </Button>

              {ownerPickerOpen && (
                <div className="absolute left-0 top-full mt-1 z-10 w-64 rounded-xl border bg-popover shadow-md p-2">
                  <div className="px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                    {tx("Chọn thành viên")}
                  </div>
                  {availableMembers.filter((m) => !owners.find((o) => o.userId === m.userId)).length === 0 ? (
                    <div className="px-3 py-4 text-center text-sm text-muted-foreground">{tx("Đã thêm hết")}</div>
                  ) : (
                    availableMembers
                      .filter((m) => !owners.find((o) => o.userId === m.userId))
                      .map((member) => (
                        <button
                          key={member.userId}
                          type="button"
                          onClick={() => addOwner(member)}
                          className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left hover:bg-accent"
                        >
                          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/20 text-sm font-bold text-primary">
                            {member.name.charAt(0).toUpperCase()}
                          </span>
                          <div className="flex-1">
                            <div className="text-sm font-medium">{member.name}</div>
                            <div className="text-[11px] text-muted-foreground">{tx("Thành viên")}</div>
                          </div>
                          <Plus className="h-3.5 w-3.5 text-muted-foreground" />
                        </button>
                      ))
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex gap-3 pb-8">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleSubmit(true)}
              disabled={submitting}
            >
              {tx("Tạo bản nháp")}
            </Button>
            <Button
              type="button"
              onClick={() => handleSubmit(false)}
              disabled={submitting}
              className="gap-1.5"
            >
              {submitting ? tx("Đang tạo…") : tx("Tạo chiến dịch")}
            </Button>
          </div>
        </div>

        {/* Summary sidebar — right column */}
        <div className="w-[280px] shrink-0 sticky top-6">
          <div className="rounded-xl border bg-card p-5 flex flex-col gap-4">
            <h3 className="text-[13px] font-semibold uppercase tracking-wider text-muted-foreground">
              {tx("Tóm tắt")}
            </h3>

            {/* Campaign name + objective icon */}
            <div className="flex items-center gap-3">
              {(() => {
                const obj = OBJECTIVES.find((o) => o.id === objective);
                const Icon = obj?.icon ?? QrCode;
                return (
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Icon className="h-4 w-4" />
                  </span>
                );
              })()}
              <div>
                <div className={["text-sm font-medium", !name ? "text-muted-foreground" : ""].join(" ")}>
                  {name || tx("Chiến dịch chưa đặt tên")}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {tx(OBJECTIVES.find((o) => o.id === objective)?.label ?? "Chưa chọn mục tiêu")}
                </div>
              </div>
            </div>

            <div className="h-px bg-border" />

            {/* Summary rows */}
            <div className="flex flex-col gap-2.5 text-[13px]">
              {/* Period */}
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground shrink-0">{tx("Thời gian")}</span>
                <span className="text-right">
                  {startDate
                    ? `${startDate.split("-").reverse().join("/")} ${noLimit ? `· ${tx("Không giới hạn thời gian")}` : endDate ? `→ ${endDate.split("-").reverse().join("/")}` : ""}`
                    : <span className="text-muted-foreground">{tx("Chưa chọn")}</span>}
                </span>
              </div>

              {/* Channels */}
              <div className="flex justify-between gap-2 items-start">
                <span className="text-muted-foreground shrink-0">{tx("Kênh")}</span>
                {channels.length > 0 ? (
                  <div className="flex flex-wrap justify-end gap-1">
                    {channels.map((ch) => (
                      <span key={ch} className="rounded-full bg-muted px-2 py-0.5 text-[11px]">
                        {tx(CHANNELS.find((c) => c.id === ch)?.label ?? ch)}
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="text-muted-foreground">{tx("Chưa chọn")}</span>
                )}
              </div>

              {/* KPI */}
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground shrink-0">{tx("Chỉ tiêu")}</span>
                <span>
                  {kpiTarget || "—"} {tx(METRICS.find((m) => m.id === metric)?.label ?? metric)}
                </span>
              </div>

              {/* QR */}
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground shrink-0">{tx("Mã QR")}</span>
                <span>{attachedQrIds.length} QR</span>
              </div>

              {/* Owners */}
              <div className="flex justify-between gap-2 items-center">
                <span className="text-muted-foreground shrink-0">{tx("Phụ trách")}</span>
                {owners.length > 0 ? (
                  <div className="flex -space-x-1">
                    {owners.map((o) => (
                      <span
                        key={o.userId}
                        className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-background bg-primary/20 text-[10px] font-bold text-primary"
                      >
                        {o.name.charAt(0).toUpperCase()}
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="text-muted-foreground">{tx("Chưa chọn")}</span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
