"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Briefcase,
  Sparkles,
  Repeat,
  ArrowUpCircle,
  ArrowDownCircle,
  CalendarClock,
  Check,
  Download,
  Plus,
  MoreHorizontal,
  CreditCard,
  Wallet,
  X,
  AlertTriangle,
  Zap,
  Loader2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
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
import type { Tier } from "@qr/billing-core";

/* ─── types ─── */
interface UsageData {
  qrTotal: number;
  qrLimit: number;
  dynamicQr: number;
  dynamicQrLimit: number;
  scans: number;
  scansLimit: number;
  seats: number;
  seatsLimit: number;
}

interface InvoiceRow {
  id: string;
  number: string;
  amount: string;
  issuedAt: Date | string;
  gateway: string;
  planName: string;
  paid: boolean;
}

interface PlanPrice {
  monthly: string;
  yearly: string;
  monthlyEquivYearly: string;
}

interface CheckoutState {
  tier: Tier;
  amount: number;
  creditApplied: number;
  gateway: string | null;
  checkoutResult: CheckoutResult | null;
  loading: boolean;
}

interface CheckoutResult {
  sessionId: string;
  gateway: string;
  originalAmount: number;
  discountAmount: number;
  amount: number;
  payContent: string;
  qrImage: string;
  gatewayOrderId: string;
  expiresAt: string;
  subscriptionId?: string;
}

interface Props {
  workspaceId: string;
  tier: Tier;
  planName: string;
  billingCycle: "monthly" | "yearly";
  currentPrice: string;
  renewsAt: Date | string | null;
  cancelAtPeriodEnd: boolean;
  subStatus: string;
  usage: UsageData;
  planPrices: Record<Tier, PlanPrice>;
  invoices: InvoiceRow[];
}

/* ─── helpers ─── */
function fmtDate(d: Date | string | null): string {
  if (!d) return "—";
  const dt = typeof d === "string" ? new Date(d) : d;
  return dt.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function pct(used: number, limit: number): number {
  if (limit <= 0) return 0;
  return Math.min(100, Math.round((used / limit) * 100));
}

function fmtNum(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1).replace(/\.0$/, "") + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(0) + "K";
  return n.toString();
}

/* ─── plan definitions ─── */
const PLAN_TIERS: Tier[] = ["free", "pro", "business", "enterprise"];
const PLAN_DISPLAY: Record<
  Tier,
  { name: string; feats: string[]; tag: "current" | "popular" | null }
> = {
  free: {
    name: "Free",
    feats: ["3 QR tĩnh", "Xuất PNG", "1 thành viên", "Có watermark"],
    tag: null,
  },
  pro: {
    name: "Pro",
    feats: ["Dynamic QR", "Analytics cơ bản", "SVG / PDF", "1 thành viên"],
    tag: null,
  },
  business: {
    name: "Business",
    feats: ["Team & phân quyền", "Bulk & chiến dịch", "API & báo cáo", "10 thành viên"],
    tag: null,
  },
  enterprise: {
    name: "Enterprise",
    feats: ["White-label", "Tên miền riêng", "SLA & hỗ trợ 24/7", "Không giới hạn"],
    tag: "popular",
  },
};

const GATEWAY_LABEL: Record<string, string> = {
  vnpay: "VNPay",
  momo: "MoMo",
  bank: "Chuyển khoản",
};

const TIER_ICONS: Record<Tier, React.ReactNode> = {
  free: <Zap className="size-5 text-muted-foreground" />,
  pro: <Sparkles className="size-5" style={{ color: "var(--primary)" }} />,
  business: <Briefcase className="size-5" style={{ color: "var(--primary)" }} />,
  enterprise: <Zap className="size-5" style={{ color: "var(--warning)" }} />,
};

/* ─── usage bar component ─── */
function UsageBar({
  label,
  used,
  limit,
}: {
  label: string;
  used: number;
  limit: number;
}) {
  const p = pct(used, limit);
  const isWarn = p >= 80 && p < 95;
  const isDanger = p >= 95;
  const barColor = isDanger
    ? "var(--destructive)"
    : isWarn
      ? "var(--warning)"
      : "var(--primary)";
  const valColor = isDanger
    ? "var(--destructive)"
    : isWarn
      ? "var(--warning)"
      : undefined;

  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <span className="text-[12.5px] font-medium text-muted-foreground whitespace-nowrap">
          {label}
        </span>
        <span
          className="font-mono text-[12.5px] font-semibold whitespace-nowrap"
          style={valColor ? { color: valColor } : undefined}
        >
          {limit < 0 ? "∞" : `${fmtNum(used)} / ${fmtNum(limit)}`}
        </span>
      </div>
      <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--secondary)" }}>
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{ width: limit < 0 ? "100%" : `${p}%`, background: barColor }}
        />
      </div>
    </div>
  );
}

/* ─── plan card component ─── */
function PlanCard({
  tier,
  currentTier,
  cycle,
  prices,
  onSelect,
}: {
  tier: Tier;
  currentTier: Tier;
  cycle: "monthly" | "yearly";
  prices: PlanPrice;
  onSelect?: (tier: Tier) => void;
}) {
  const info = PLAN_DISPLAY[tier];
  const isCurrent = tier === currentTier;
  const isEnterprise = tier === "enterprise";
  const isFree = tier === "free";
  const isDowngrade = !isCurrent && !isEnterprise &&
    PLAN_TIERS.indexOf(tier) < PLAN_TIERS.indexOf(currentTier);

  const displayPrice =
    isEnterprise
      ? "Liên hệ"
      : isFree
        ? "0đ"
        : cycle === "yearly"
          ? prices.monthlyEquivYearly
          : prices.monthly;

  return (
    <div
      className="relative flex flex-col gap-1 rounded-[var(--radius)] border p-[18px] transition-[border-color,box-shadow] duration-150"
      style={
        isCurrent
          ? {
              borderColor: "var(--primary)",
              boxShadow: "0 0 0 1px var(--primary)",
              background: "var(--card)",
            }
          : { borderColor: "var(--border)", background: "var(--card)" }
      }
    >
      {isCurrent && (
        <span
          className="absolute -top-[10px] left-4 rounded-full px-2.5 py-[2px] text-[10.5px] font-bold tracking-wide"
          style={{
            background: "var(--foreground)",
            color: "var(--background)",
          }}
        >
          Hiện tại
        </span>
      )}
      {info.tag === "popular" && !isCurrent && (
        <span
          className="absolute -top-[10px] left-4 rounded-full px-2.5 py-[2px] text-[10.5px] font-bold tracking-wide"
          style={{
            background: "var(--primary)",
            color: "var(--primary-foreground)",
          }}
        >
          Đề xuất
        </span>
      )}
      <div className="text-[15px] font-bold">{info.name}</div>
      <div className="font-mono text-[20px] font-semibold my-1">
        {displayPrice}
        {!isEnterprise && !isFree && (
          <small className="text-[11px] font-medium text-muted-foreground">
            {" "}/ tháng
          </small>
        )}
      </div>
      <div className="flex flex-col gap-1.5 my-3">
        {info.feats.map((f) => (
          <div key={f} className="flex items-start gap-1.5 text-[12px] text-muted-foreground leading-[1.35]">
            <Check
              className="size-3 flex-none mt-[1px]"
              style={{ color: "var(--primary)" }}
            />
            <span>{f}</span>
          </div>
        ))}
      </div>
      {isCurrent ? (
        <Button variant="outline" size="sm" className="w-full justify-center" disabled>
          Gói hiện tại
        </Button>
      ) : isEnterprise ? (
        <Button size="sm" className="w-full justify-center">
          Liên hệ Sales
        </Button>
      ) : (
        <Button
          size="sm"
          variant={isDowngrade ? "outline" : "default"}
          className="w-full justify-center"
          onClick={() => onSelect?.(tier)}
        >
          {isDowngrade ? "Hạ xuống" : "Nâng lên"}
        </Button>
      )}
    </div>
  );
}

/* ─── main component ─── */
const GATEWAY_OPTIONS = [
  { id: "vnpay", label: "VNPay", icon: <CreditCard className="size-4" /> },
  { id: "momo", label: "MoMo", icon: <Wallet className="size-4" /> },
  { id: "bank", label: "Chuyển khoản", icon: <CreditCard className="size-4" /> },
];

export default function BillingPanel({
  workspaceId,
  tier,
  planName,
  billingCycle,
  currentPrice,
  renewsAt,
  cancelAtPeriodEnd,
  subStatus,
  usage,
  planPrices,
  invoices,
}: Props) {
  const [cycle, setCycle] = useState<"monthly" | "yearly">(billingCycle);
  const [toast, setToast] = useState<string | null>(null);
  const plansRef = useRef<HTMLDivElement>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [couponCode, setCouponCode] = useState("");
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponPreview, setCouponPreview] = useState<{ valid: boolean; discountAmount?: number; finalAmount?: number; error?: string } | null>(null);
  const [changing, setChanging] = useState(false);
  const [checkout, setCheckout] = useState<CheckoutState | null>(null);

  /* ── gateway selection + polling ── */
  const [selectedGateway, setSelectedGateway] = useState<"vnpay" | "momo" | "zalopay">("vnpay");
  const [creatingSession, setCreatingSession] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const router = useRouter();

  // Cleanup polling khi unmount
  useEffect(() => {
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, []);

  // Start polling khi có checkoutResult.sessionId
  useEffect(() => {
    if (!checkout?.checkoutResult?.sessionId) return;
    const sessionId = checkout.checkoutResult.sessionId;
    pollRef.current = setInterval(async () => {
      try {
        const res = await fetch(`/api/checkout-status?sessionId=${sessionId}`);
        const data = await res.json() as { status: "pending" | "paid" | "expired" };
        if (data.status === "paid") {
          if (pollRef.current) clearInterval(pollRef.current);
          showToast("Thanh toán thành công!");
          setTimeout(() => router.refresh(), 1500);
          setCheckout(null);
        } else if (data.status === "expired") {
          if (pollRef.current) clearInterval(pollRef.current);
          showToast("Phiên thanh toán hết hạn. Vui lòng thử lại.");
          setCheckout(null);
        }
        // pending → continue polling
      } catch {
        // Lỗi mạng → silent retry lần sau
      }
    }, 3000);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [checkout?.checkoutResult?.sessionId]);

  // Tạo checkout session qua /api/checkout
  async function createCheckoutSession(newTier: Tier) {
    setCreatingSession(true);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId,
          planTier: newTier,
          billingCycle: cycle,
          gateway: selectedGateway,
          couponCode: couponPreview?.valid ? couponCode : undefined,
          returnUrl: `${window.location.origin}/workspaces/${workspaceId}/billing?paid=1`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const errMap: Record<string, string> = {
          gateway_not_configured: "Phương thức thanh toán chưa cấu hình. Vui lòng chọn phương thức khác.",
          not_checkoutable: "Gói này không thể thanh toán trực tiếp.",
          invalid_input: "Dữ liệu không hợp lệ.",
        };
        showToast(errMap[data.error] ?? "Không thể tạo phiên thanh toán.");
        return;
      }
      setCheckout((prev) => prev ? {
        ...prev,
        gateway: selectedGateway,
        checkoutResult: data as CheckoutResult,
        loading: false,
      } : prev);
    } catch {
      showToast("Lỗi mạng. Vui lòng thử lại.");
    } finally {
      setCreatingSession(false);
    }
  }

  async function downloadPdf(invoiceId: string, number: string) {
    setDownloadingId(invoiceId);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/invoices/${invoiceId}/pdf`);
      if (!res.ok) throw new Error("failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${number}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      showToast("Không thể tải hoá đơn. Vui lòng thử lại.");
    } finally {
      setDownloadingId(null);
    }
  }

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  }

  function scrollToPlans() {
    plansRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function changePlan(newTier: Tier) {
    if (changing) return;
    setChanging(true);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/billing/change-plan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planTier: newTier, billingCycle: cycle }),
      });
      const data = (await res.json()) as
        | { type: string; amountDue?: number; creditApplied?: number; originalAmount?: number }
        | { error: string };
      if (!res.ok) {
        const errKey = "error" in data ? data.error : "unknown";
        const ERR_VI: Record<string, string> = {
          "invalid planTier or billingCycle": "Gói hoặc kỳ thanh toán không hợp lệ.",
          subscription_not_found: "Không tìm thấy đăng ký. Vui lòng thử lại.",
          subscription_not_active: "Đăng ký không còn hoạt động.",
          same_plan: "Bạn đang ở gói này rồi.",
          server_error: "Lỗi máy chủ. Vui lòng thử lại sau.",
          not_checkoutable: "Gói này không thể thanh toán trực tiếp.",
        };
        showToast(ERR_VI[errKey] ?? "Không thể đổi gói.");
        return;
      }
      if ("type" in data && data.type === "payment_required") {
        // Mở modal chọn gateway, user sẽ click "Tạo QR" → createCheckoutSession
        setCheckout({
          tier: newTier,
          amount: data.amountDue ?? 0,
          creditApplied: data.creditApplied ?? 0,
          gateway: null,
          checkoutResult: null,
          loading: false,
        });
        return;
      }
      if ("type" in data && data.type === "scheduled") {
        showToast(`Đã đổi sang gói ${PLAN_DISPLAY[newTier].name}. Credit ${(data.creditApplied ?? 0).toLocaleString("vi-VN")}đ áp dụng kỳ sau.`);
        return;
      }
      showToast("Đã đổi gói.");
    } catch {
      showToast("Lỗi mạng. Vui lòng thử lại.");
    } finally {
      setChanging(false);
    }
  }

  const renewalDateStr = renewsAt ? fmtDate(renewsAt) : null;
  const isActive = subStatus === "active";
  const isFree = tier === "free";

  return (
    <div className="flex flex-col gap-5">

      {/* ── page header ── */}
      <div className="flex items-end justify-between flex-wrap gap-3">
        <div>
          <div className="mb-1 text-[13px] text-muted-foreground">Tài khoản · Thanh toán</div>
          <h1 className="text-[23px] font-semibold tracking-tight leading-none">
            Thanh toán &amp; Gói
          </h1>
        </div>
        {!isFree && (
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={scrollToPlans}>
              <ArrowDownCircle className="size-4" />
              Đổi gói
            </Button>
            <Button size="sm" onClick={() => showToast("Mở trang quản lý gói…")}>
              Quản lý gói
            </Button>
          </div>
        )}
      </div>

      {/* ── renewal alert ── */}
      {renewalDateStr && !cancelAtPeriodEnd && (
        <div
          className="flex items-center gap-3 rounded-[var(--radius)] border px-4 py-3 text-[13px]"
          style={{
            background: "color-mix(in oklch, var(--warning) 11%, transparent)",
            borderColor: "color-mix(in oklch, var(--warning) 35%, transparent)",
          }}
        >
          <div
            className="grid size-8 shrink-0 place-items-center rounded-lg"
            style={{
              background: "color-mix(in oklch, var(--warning) 18%, transparent)",
              color: "var(--warning)",
            }}
          >
            <CalendarClock className="size-4" />
          </div>
          <div className="flex-1">
            <div className="font-semibold">Gia hạn tiếp theo: {renewalDateStr}</div>
            <div className="text-[12px] text-muted-foreground">
              Gói {planName} sẽ tự động gia hạn vào ngày trên.
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="shrink-0 text-muted-foreground"
            onClick={() => showToast("Đã tắt tự động gia hạn.")}
          >
            Tắt tự động gia hạn
          </Button>
        </div>
      )}

      {cancelAtPeriodEnd && renewalDateStr && (
        <div
          className="flex items-center gap-3 rounded-[var(--radius)] border px-4 py-3 text-[13px]"
          style={{
            background: "color-mix(in oklch, var(--destructive) 8%, transparent)",
            borderColor: "color-mix(in oklch, var(--destructive) 30%, transparent)",
          }}
        >
          <AlertTriangle className="size-4 shrink-0" style={{ color: "var(--destructive)" }} />
          <span>
            Gói sẽ hết hạn vào <strong>{renewalDateStr}</strong> — không tự động gia hạn.
          </span>
          <Button variant="outline" size="sm" className="ml-auto shrink-0" onClick={() => showToast("Đã bật lại tự động gia hạn.")}>
            Bật lại
          </Button>
        </div>
      )}

      {/* ── plan hero + usage ── */}
      <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">

        {/* current plan hero */}
        <div
          className="flex flex-col rounded-[calc(var(--radius)+2px)] p-[22px]"
          style={{
            background:
              "linear-gradient(135deg, color-mix(in oklch, var(--primary) 14%, var(--card)), var(--card) 60%)",
            border: "1px solid color-mix(in oklch, var(--primary) 30%, var(--border))",
          }}
        >
          <div className="mb-3.5 flex items-center justify-between">
            <Badge
              variant="outline"
              className="gap-1.5 text-[11.5px]"
              style={{
                color: "oklch(0.45 0.13 132)",
                borderColor: "color-mix(in oklch, var(--primary) 40%, transparent)",
                background: "color-mix(in oklch, var(--primary) 14%, transparent)",
              }}
            >
              <Sparkles className="size-3" />
              Gói hiện tại
            </Badge>
            <Badge
              variant="outline"
              className="gap-1.5 text-[11.5px]"
              style={
                isActive
                  ? {
                      color: "var(--success)",
                      borderColor: "color-mix(in oklch, var(--success) 35%, transparent)",
                      background: "color-mix(in oklch, var(--success) 10%, transparent)",
                    }
                  : {
                      color: "var(--warning)",
                      borderColor: "color-mix(in oklch, var(--warning) 35%, transparent)",
                      background: "color-mix(in oklch, var(--warning) 10%, transparent)",
                    }
              }
            >
              <span
                className="inline-block size-1.5 rounded-full"
                style={{ background: "currentColor" }}
              />
              {isActive ? "Đang hoạt động" : subStatus === "grace" ? "Ân hạn" : "Hết hạn"}
            </Badge>
          </div>

          <div className="flex items-center gap-2.5 text-[26px] font-bold tracking-tight leading-none">
            {TIER_ICONS[tier]}
            {planName}
          </div>

          <div className="mt-3.5 font-mono text-[30px] font-semibold tracking-tight leading-none">
            {isFree ? (
              "0đ"
            ) : (
              currentPrice
            )}
          </div>

          {renewalDateStr && (
            <div className="mt-1 mb-4 flex items-center gap-1.5 text-[12.5px] text-muted-foreground">
              <Repeat className="size-3.5" />
              Gia hạn {renewalDateStr}
            </div>
          )}

          {!renewalDateStr && <div className="mb-4" />}

          <div className="flex flex-wrap gap-2">
            {!isFree && tier !== "enterprise" && (
              <Button size="sm" onClick={() => showToast("Vui lòng liên hệ Sales để nâng lên Enterprise.")}>
                <ArrowUpCircle className="size-4" />
                Nâng lên Enterprise
              </Button>
            )}
            {tier === "enterprise" && (
              <Button size="sm" onClick={() => showToast("Liên hệ team Sales…")}>
                Liên hệ Sales
              </Button>
            )}
            {isFree ? (
              <Button size="sm" onClick={() => changePlan("pro")}>
                <ArrowUpCircle className="size-4" />
                Nâng cấp ngay
              </Button>
            ) : (
              <Button variant="outline" size="sm" onClick={() => changePlan("free")}>
                <ArrowDownCircle className="size-4" />
                Hạ gói
              </Button>
            )}
          </div>
        </div>

        {/* usage card */}
        <Card>
          <CardHeader className="flex-row items-center gap-2 pb-0">
            <CardTitle className="text-[14px] font-semibold whitespace-nowrap">
              Mức sử dụng kỳ này
            </CardTitle>
            <span className="ml-auto font-mono text-[12px] text-muted-foreground whitespace-nowrap">
              {new Date().toLocaleDateString("vi-VN", { month: "long", year: "numeric" })}
            </span>
          </CardHeader>
          <CardContent className="mt-4 grid gap-3.5">
            <UsageBar label="Mã QR" used={usage.qrTotal} limit={usage.qrLimit} />
            <UsageBar label="Dynamic QR" used={usage.dynamicQr} limit={usage.dynamicQrLimit} />
            <UsageBar label="Lượt quét / tháng" used={usage.scans} limit={usage.scansLimit} />
            <UsageBar label="Thành viên" used={usage.seats} limit={usage.seatsLimit} />
          </CardContent>
        </Card>
      </div>

      {/* ── payment methods info ── */}
      <Card>
        <CardHeader>
          <CardTitle className="text-[14px] font-semibold">Phương thức thanh toán</CardTitle>
        </CardHeader>
        <CardContent className="text-[13px] text-muted-foreground">
          Thanh toán qua QR (VNPay / MoMo / ZaloPay) — chọn phương thức khi nâng gói.
        </CardContent>
      </Card>

      {/* ── plan comparison ── */}
      <Card ref={plansRef}>
        <CardHeader className="flex-row items-center pb-0 flex-wrap gap-3">
          <CardTitle className="text-[14px] font-semibold">Các gói khả dụng</CardTitle>
          {/* billing cycle toggle */}
          <div
            className="ml-auto flex items-center gap-0.5 rounded-lg p-[3px]"
            style={{ background: "var(--secondary)" }}
          >
            {(["monthly", "yearly"] as const).map((c) => (
              <button
                key={c}
                onClick={() => setCycle(c)}
                className={cn(
                  "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-all duration-150 whitespace-nowrap cursor-pointer border-none",
                  cycle === c
                    ? "bg-card text-foreground font-semibold shadow-sm"
                    : "bg-transparent text-muted-foreground",
                )}
              >
                {c === "monthly" ? "Hàng tháng" : "Hàng năm"}
                {c === "yearly" && (
                  <span
                    className="text-[10px] font-bold rounded-full px-1.5 py-[1px]"
                    style={{
                      background: "color-mix(in oklch, var(--success) 16%, transparent)",
                      color: "var(--success)",
                    }}
                  >
                    -17%
                  </span>
                )}
              </button>
            ))}
          </div>
        </CardHeader>
        <CardContent className="mt-4 grid gap-3.5 grid-cols-2 xl:grid-cols-4">
          {PLAN_TIERS.map((t) => (
            <PlanCard
              key={t}
              tier={t}
              currentTier={tier}
              cycle={cycle}
              prices={planPrices[t]}
              onSelect={changePlan}
            />
          ))}
        </CardContent>
      </Card>

      {/* ── coupon section ── */}
      <Card>
        <CardHeader className="flex-row items-center pb-0">
          <CardTitle className="text-[14px] font-semibold">Mã giảm giá</CardTitle>
        </CardHeader>
        <CardContent className="mt-4">
          <div className="flex flex-col gap-3 max-w-md">
            <div className="flex gap-2">
              <input
                type="text"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                placeholder="Nhập mã coupon..."
                className="flex-1 rounded-md border px-3 py-2 text-[13px] uppercase"
                style={{ borderColor: "var(--border)", background: "var(--card)" }}
              />
              <Button
                size="sm"
                variant="outline"
                disabled={!couponCode.trim() || couponLoading}
                onClick={async () => {
                  setCouponLoading(true);
                  setCouponPreview(null);
                  try {
                    const params = new URLSearchParams({
                      code: couponCode.trim(),
                      planTier: tier,
                      billingCycle: cycle,
                    });
                    const res = await fetch(`/api/coupons/validate?${params}`);
                    const data = await res.json();
                    if (data.valid) {
                      setCouponPreview({ valid: true, discountAmount: data.discountAmount, finalAmount: data.finalAmount });
                    } else {
                      setCouponPreview({ valid: false, error: data.error });
                    }
                  } catch {
                    setCouponPreview({ valid: false, error: "network_error" });
                  } finally {
                    setCouponLoading(false);
                  }
                }}
              >
                {couponLoading ? "Đang kiểm tra..." : "Áp dụng"}
              </Button>
            </div>
            {couponPreview && (
              <div
                className="rounded-md border px-4 py-2.5 text-[13px]"
                style={{
                  borderColor: couponPreview.valid
                    ? "color-mix(in oklch, var(--success) 35%, transparent)"
                    : "color-mix(in oklch, var(--destructive) 35%, transparent)",
                  background: couponPreview.valid
                    ? "color-mix(in oklch, var(--success) 8%, var(--card))"
                    : "color-mix(in oklch, var(--destructive) 8%, var(--card))",
                  color: couponPreview.valid ? "var(--success)" : "var(--destructive)",
                }}
              >
                {couponPreview.valid ? (
                  <div className="flex items-center gap-2">
                    <Check className="size-4" />
                    <span>Giảm {couponPreview.discountAmount?.toLocaleString("vi-VN")}đ — Còn {couponPreview.finalAmount?.toLocaleString("vi-VN")}đ</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="size-4" />
                    <span>
                      {couponPreview.error === "not_found" && "Mã không tồn tại"}
                      {couponPreview.error === "expired" && "Mã đã hết hạn"}
                      {couponPreview.error === "exhausted" && "Mã đã hết lượt sử dụng"}
                      {couponPreview.error === "network_error" && "Lỗi mạng"}
                      {!["not_found", "expired", "exhausted", "network_error"].includes(couponPreview.error!) && "Mã không hợp lệ"}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* ── invoice history ── */}
      <Card className="overflow-hidden p-0">
        <div className="flex items-center gap-2 border-b px-[18px] py-4">
          <span className="text-[14px] font-semibold">Lịch sử thanh toán</span>
          <Button
            variant="outline"
            size="sm"
            className="ml-auto"
            disabled={downloadingId !== null}
            onClick={async () => {
              for (const inv of invoices) {
                await downloadPdf(inv.id, inv.number);
              }
            }}
          >
            <Download className="size-4" />
            Tải tất cả
          </Button>
        </div>
        {invoices.length === 0 ? (
          <div className="py-12 text-center text-[13px] text-muted-foreground">
            Chưa có hoá đơn nào.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-[18px]">Hoá đơn</TableHead>
                  <TableHead>Ngày</TableHead>
                  <TableHead>Gói</TableHead>
                  <TableHead className="text-right">Số tiền</TableHead>
                  <TableHead>Phương thức</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoices.map((inv) => (
                  <TableRow key={inv.number}>
                    <TableCell className="pl-[18px] font-mono text-[12.5px] font-medium">
                      {inv.number}
                    </TableCell>
                    <TableCell className="font-mono text-[12.5px] text-muted-foreground">
                      {fmtDate(inv.issuedAt)}
                    </TableCell>
                    <TableCell>{inv.planName}</TableCell>
                    <TableCell className="text-right font-mono font-semibold">
                      {inv.amount}
                    </TableCell>
                    <TableCell className="text-[12.5px] text-muted-foreground">
                      {GATEWAY_LABEL[inv.gateway] ?? inv.gateway}
                    </TableCell>
                    <TableCell>
                      {inv.paid ? (
                        <Badge
                          variant="outline"
                          className="gap-1.5 text-[11.5px]"
                          style={{
                            color: "var(--success)",
                            borderColor: "color-mix(in oklch, var(--success) 35%, transparent)",
                            background: "color-mix(in oklch, var(--success) 10%, transparent)",
                          }}
                        >
                          <span className="inline-block size-1.5 rounded-full bg-current" />
                          Đã trả
                        </Badge>
                      ) : (
                        <Badge
                          variant="outline"
                          className="gap-1.5 text-[11.5px]"
                          style={{
                            color: "var(--warning)",
                            borderColor: "color-mix(in oklch, var(--warning) 38%, transparent)",
                            background: "color-mix(in oklch, var(--warning) 12%, transparent)",
                          }}
                        >
                          <span className="inline-block size-1.5 rounded-full bg-current" />
                          Chờ xử lý
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="pr-[18px] text-right">
                      <button
                        onClick={() => downloadPdf(inv.id, inv.number)}
                        disabled={downloadingId === inv.id}
                        className="inline-flex items-center gap-1 text-[12.5px] text-muted-foreground cursor-pointer hover:text-foreground transition-colors disabled:opacity-50"
                      >
                        <Download className="size-3.5" />
                        {downloadingId === inv.id ? "Đang tải..." : "PDF"}
                      </button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>

      {/* ── checkout modal ── */}
      {checkout && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center"
          style={{ background: "rgba(0,0,0,0.45)" }}
          onClick={(e) => { if (e.target === e.currentTarget) setCheckout(null); }}
        >
          <div
            className="relative w-full max-w-md rounded-[calc(var(--radius)+4px)] border p-6 shadow-2xl"
            style={{ background: "var(--card)", borderColor: "var(--border)" }}
          >
            <button
              className="absolute right-4 top-4 text-muted-foreground hover:text-foreground transition-colors"
              onClick={() => setCheckout(null)}
            >
              <X className="size-4" />
            </button>

            {!checkout.checkoutResult ? (
              <>
                <div className="mb-5">
                  <div className="text-[15px] font-bold mb-1">Nâng lên gói {PLAN_DISPLAY[checkout.tier].name}</div>
                  <div className="text-[13px] text-muted-foreground">
                    Số tiền cần thanh toán:{" "}
                    <span className="font-mono font-semibold text-foreground">
                      {checkout.amount.toLocaleString("vi-VN")}đ
                    </span>
                    {checkout.creditApplied > 0 && (
                      <span className="ml-2 text-[12px]" style={{ color: "var(--success)" }}>
                        (đã trừ {checkout.creditApplied.toLocaleString("vi-VN")}đ credit)
                      </span>
                    )}
                  </div>
                </div>

                <div className="mb-4">
                  <div className="text-[12.5px] font-semibold text-muted-foreground mb-2">Chọn phương thức thanh toán</div>
                  <select
                    value={selectedGateway}
                    onChange={(e) => setSelectedGateway(e.target.value as "vnpay" | "momo" | "zalopay")}
                    disabled={creatingSession}
                    className="w-full rounded-md border px-3 py-2 text-[13px]"
                    style={{ borderColor: "var(--border)", background: "var(--card)" }}
                  >
                    <option value="vnpay">VNPay (Bank QR)</option>
                    <option value="momo">MoMo</option>
                    <option value="zalopay">ZaloPay</option>
                  </select>
                </div>

                <Button
                  className="w-full"
                  disabled={creatingSession}
                  onClick={() => createCheckoutSession(checkout.tier)}
                >
                  {creatingSession ? (
                    <><Loader2 className="size-4 animate-spin" /> Đang tạo QR…</>
                  ) : (
                    "Tạo QR thanh toán"
                  )}
                </Button>
              </>
            ) : (
              <>
                <div className="mb-4">
                  <div className="text-[15px] font-bold mb-1">Hoàn tất thanh toán</div>
                  <div className="text-[13px] text-muted-foreground">
                    Gói: <strong>{PLAN_DISPLAY[checkout.tier].name}</strong> ·{" "}
                    <span className="font-mono">{checkout.checkoutResult.amount.toLocaleString("vi-VN")}đ</span>
                  </div>
                </div>

                {checkout.checkoutResult.qrImage && (
                  <div className="flex justify-center mb-4">
                    <img
                      src={checkout.checkoutResult.qrImage}
                      alt="QR thanh toán"
                      className="size-48 rounded-[var(--radius)] border"
                      style={{ borderColor: "var(--border)" }}
                    />
                  </div>
                )}

                {checkout.checkoutResult.payContent && (
                  <div
                    className="mb-4 rounded-[var(--radius)] border px-4 py-3 font-mono text-[12.5px] break-all"
                    style={{ borderColor: "var(--border)", background: "var(--secondary)" }}
                  >
                    {checkout.checkoutResult.payContent}
                  </div>
                )}

                <div className="text-center text-[12px] text-muted-foreground mb-4">
                  Phiên hết hạn:{" "}
                  {new Date(checkout.checkoutResult.expiresAt).toLocaleTimeString("vi-VN")}
                </div>

                <div className="flex items-center justify-center gap-1.5 text-[12px] text-muted-foreground mb-4">
                  <Loader2 className="size-3 animate-spin" />
                  Đang chờ thanh toán…
                </div>

                <Button
                  variant="outline"
                  className="w-full mb-2"
                  onClick={async () => {
                    try {
                      const res = await fetch("/api/checkout-status", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          sessionId: checkout.checkoutResult!.sessionId,
                          force: true,
                        }),
                      });
                      const data = await res.json() as { status: "paid" | "pending" | "expired" | "unknown" };
                      if (data.status === "paid") {
                        if (pollRef.current) clearInterval(pollRef.current);
                        showToast("Thanh toán thành công!");
                        setTimeout(() => router.refresh(), 1000);
                        setCheckout(null);
                      } else {
                        showToast("Chưa phát hiện thanh toán. Vui lòng thử lại sau.");
                      }
                    } catch {
                      showToast("Lỗi mạng. Vui lòng thử lại.");
                    }
                  }}
                >
                  Tôi đã chuyển khoản
                </Button>

                <Button variant="ghost" className="w-full" onClick={() => setCheckout(null)}>
                  Đóng
                </Button>
              </>
            )}
          </div>
        </div>
      )}

      {/* ── toast ── */}
      {toast && (
        <div
          className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-[var(--radius)] px-[18px] py-3 text-[13.5px] font-medium shadow-2xl"
          style={{
            background: "var(--foreground)",
            color: "var(--background)",
          }}
        >
          <Check
            className="size-[17px]"
            style={{ color: "var(--primary)" }}
          />
          {toast}
        </div>
      )}
    </div>
  );
}
