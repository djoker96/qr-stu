"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CampaignPicker, type Choice } from "./campaign-picker";
import styles from "./create.module.css";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Megaphone, UserPlus, MessageSquareHeart, ShoppingBag,
  Check, Printer, Store, Share2, Mail, Package, CalendarDays,
  ScanLine, MessageSquare, ShoppingCart, ChevronLeft,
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
  const [qrs, setQrs] = useState<Choice[]>([]);
  const [owners, setOwners] = useState<Choice[]>([]);
  const [submitting, setSubmitting] = useState<"draft" | "active" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [invalid, setInvalid] = useState("");

  function toggleChannel(id: ChannelId) {
    setChannels((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]
    );
  }

  function setObjectiveAndMetric(id: ObjectiveId) {
    if (id === objective) return;
    setObjective(id);
    const obj = OBJECTIVES.find((o) => o.id === id);
    if (obj) setMetric(obj.defaultMetric as MetricId);
  }

  function rejectField(id: string) {
    setInvalid(id);
    setError(null);
    document.getElementById(id)?.focus();
  }

  async function handleSubmit(asDraft: boolean) {
    if (submitting) return;
    if (!name.trim()) return rejectField("campaign-name");
    if (!noLimit && startDate && endDate && endDate <= startDate) return rejectField("campaign-end");
    const target = Number(kpiTarget);
    if (kpiTarget && (!Number.isInteger(target) || target < 1 || target > 2147483647)) {
      return rejectField("campaign-target");
    }
    setInvalid("");
    setSubmitting(asDraft ? "draft" : "active");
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
          ownerIds: owners.map((o, i) => ({ userId: o.id, isLead: i === 0 })),
          attachQrIds: qrs.length ? qrs.map(q => q.id) : undefined,
          status: asDraft ? "draft" : "active",
        }),
      });
      if (!res.ok) {
        setError(tx(res.status === 402 ? "Vượt giới hạn gói" : "Tạo chiến dịch thất bại."));
        setSubmitting(null);
        return;
      }
      router.push(`/workspaces/${workspaceId}/campaigns`);
    } catch {
      setError(tx("Không thể kết nối. Vui lòng thử lại."));
      setSubmitting(null);
    }
  }

  return (
    <div className={styles.create}>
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

      <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_280px]">
        {/* Main form — left column */}
        <div className="min-w-0 flex flex-col gap-5">

          {/* Section 1 — Thông tin cơ bản */}
          <div className="rounded-xl border bg-card p-5 flex flex-col gap-4">
            <h2 className="text-[13px] font-semibold uppercase tracking-wider text-muted-foreground">
              {tx("Thông tin cơ bản")}
            </h2>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="campaign-name" className="text-sm font-medium">{tx("Tên chiến dịch")}</label>
              <Input
                id="campaign-name" aria-invalid={invalid === "campaign-name"} aria-describedby={invalid === "campaign-name" ? "campaign-name-error" : undefined}
                value={name}
                onChange={(e) => { setName(e.target.value); if (invalid === "campaign-name") setInvalid(""); }}
                placeholder={tx("VD: Khuyến mãi Tết 2026")}
                className="h-9"
              />
              {invalid === "campaign-name" && <p id="campaign-name-error" role="alert" className="text-sm text-destructive">{tx("Vui lòng nhập tên chiến dịch.")}</p>}
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="campaign-desc" className="text-sm font-medium">
                {tx("Mô tả")} <span className="text-muted-foreground font-normal">{tx("(tuỳ chọn)")}</span>
              </label>
              <textarea
                id="campaign-desc"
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
            <div className="grid sm:grid-cols-2 gap-2.5">
              {OBJECTIVES.map((obj) => {
                const Icon = obj.icon;
                const selected = objective === obj.id;
                return (
                  <button
                    key={obj.id} aria-pressed={selected}
                    type="button"
                    onClick={() => setObjectiveAndMetric(obj.id)}
                    className={[
                      "relative flex items-start gap-3 rounded-lg border p-3.5 pr-8 text-left transition-colors",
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
                    <span data-check="" className="absolute top-2.5 right-2.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
                      <Check className="h-2.5 w-2.5" />
                    </span>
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
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="campaign-start" className="text-sm font-medium">{tx("Bắt đầu")}</label>
                <Input
                  type="date"
                  id="campaign-start"
                  value={startDate}
                  onChange={(e) => { setStartDate(e.target.value); if (invalid === "campaign-end") setInvalid(""); }}
                  className="h-9"
                />
              </div>
              <div className={["flex flex-col gap-1.5 transition-opacity", noLimit ? "opacity-40" : ""].join(" ")}>
                <label htmlFor="campaign-end" className="text-sm font-medium">{tx("Kết thúc")}</label>
                <Input
                  type="date"
                  id="campaign-end" aria-invalid={invalid === "campaign-end"} aria-describedby={invalid === "campaign-end" ? "campaign-end-error" : undefined}
                  value={endDate}
                  onChange={(e) => { setEndDate(e.target.value); if (invalid === "campaign-end") setInvalid(""); }}
                  disabled={noLimit}
                  className="h-9"
                />
                {invalid === "campaign-end" && <p id="campaign-end-error" role="alert" className="text-sm text-destructive">{tx("Ngày kết thúc phải sau ngày bắt đầu.")}</p>}
              </div>
            </div>
            <Switch
              id="noLimit"
              checked={noLimit}
              onChange={checked => { setNoLimit(checked); if (invalid === "campaign-end") setInvalid(""); }}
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
                    key={ch.id} aria-pressed={on}
                    type="button"
                    onClick={() => toggleChannel(ch.id)}
                    className={[
                      "flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors",
                      on
                        ? "border-primary bg-primary/10 text-primary-contrast"
                        : "border-border hover:border-primary/40 text-muted-foreground hover:text-foreground",
                    ].join(" ")}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {tx(ch.label)}
                    <Check data-check="" className="size-3" />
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
              <span className="text-sm font-medium">{tx("Đo lường theo")}</span>
              <div className="flex flex-wrap gap-2">
                {METRICS.map((m) => {
                  const Icon = m.icon;
                  const on = metric === m.id;
                  return (
                    <button
                      key={m.id} aria-pressed={on}
                      type="button"
                      onClick={() => setMetric(m.id)}
                      className={[
                        "flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm transition-colors",
                        on
                          ? "border-primary bg-primary/10 text-primary-contrast"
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
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="campaign-target" className="text-sm font-medium">{tx("Mục tiêu")}</label>
                <Input
                  type="number"
                  id="campaign-target" aria-invalid={invalid === "campaign-target"} aria-describedby={invalid === "campaign-target" ? "campaign-target-error" : undefined}
                  value={kpiTarget}
                  onChange={(e) => { setKpiTarget(e.target.value); if (invalid === "campaign-target") setInvalid(""); }}
                  min="1" max="2147483647"
                  className="h-9"
                />
                {invalid === "campaign-target" && <p id="campaign-target-error" role="alert" className="text-sm text-destructive">{tx("Chỉ tiêu phải là số nguyên từ 1 đến 2.147.483.647.")}</p>}
              </div>
              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-medium">{tx("Đơn vị")}</span>
                <div className="flex h-9 items-center rounded-md border bg-muted px-3 text-sm text-muted-foreground">
                  {tx(METRICS.find((m) => m.id === metric)?.label ?? metric)}
                </div>
              </div>
            </div>
          </div>

          <CampaignPicker workspaceId={workspaceId} kind="qr" selected={qrs} onChange={setQrs} />
          <CampaignPicker workspaceId={workspaceId} kind="members" selected={owners} onChange={setOwners} />
        </div>

        {/* Summary sidebar — right column */}
        <div className="min-w-0 xl:sticky xl:top-6 xl:row-span-2 xl:col-start-2 xl:row-start-1">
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
                <div className={["text-sm font-medium", !name.trim() ? "text-muted-foreground" : ""].join(" ")}>
                  {name.trim() || tx("Chiến dịch chưa đặt tên")}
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
                    : noLimit ? tx("Không giới hạn thời gian") : endDate ? "→ " + endDate.split("-").reverse().join("/") : <span className="text-muted-foreground">{tx("Chưa chọn")}</span>}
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
                <span>{qrs.length} QR</span>
              </div>

              {/* Owners */}
              <div className="flex justify-between gap-2 items-center">
                <span className="text-muted-foreground shrink-0">{tx("Phụ trách")}</span>
                {owners.length > 0 ? (
                  <div className="flex flex-wrap justify-end gap-1">
                    {owners.map((o) => (
                      <span
                        key={o.id} title={o.name}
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
        <div className="flex flex-wrap gap-3 pb-8 xl:col-start-1">
          {error && <p role="alert" className="w-full text-sm text-destructive">{error}</p>}
          <Button type="button" variant="outline" onClick={() => handleSubmit(true)} disabled={!!submitting}>
            {tx(submitting === "draft" ? "Đang tạo…" : "Tạo bản nháp")}
          </Button>
          <Button type="button" onClick={() => handleSubmit(false)} disabled={!!submitting}>
            {tx(submitting === "active" ? "Đang tạo…" : "Tạo chiến dịch")}
          </Button>
        </div>
      </div>
    </div>
  );
}
