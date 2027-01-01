"use client";

import styles from "./billing.module.css";
import { useState, useRef, useEffect } from "react";
import { TrialInfo, TrialOffer } from "@/components/ProTrial";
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
import {
  PLANS,
  TIER_LIST,
  localizedPlanBullet,
  planBulletEntries,
  formatUsd,
  type Currency,
  type Tier,
} from "@/lib/plan-copy";
import { useOptionalLocale, useOptionalTranslations } from "@/lib/intl-client";
import { dashboardText } from "@/lib/dashboard-copy";
import { billingEvent, type BillingFacts } from "@/lib/ga4";
import { analyticsAllowed, trackFunnelEvent } from "@/lib/ga4-client";
import { PaddleCheckoutButton } from "@/components/paddle-checkout";
import {
  isBillingCountryCode,
  normalizeBillingCountry,
  type BillingCountryOption,
} from "@/lib/billing-country";

/* ─── types ─── */
interface UsageData {
  qrTotal: number;
  qrLimit: number;
  scans: number;
  scansLimit: number;
  seats: number;
  seatsLimit: number;
  workspaces: number;
  workspacesLimit: number;
  campaigns: number;
  campaignsLimit: number;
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
  usdMonthly: string;
  usdYearly: string;
  usdMonthlyEquivYearly: string;
  discountPercent: number;
  usdDiscountPercent: number;
}

interface CheckoutState {
  tier: Tier;
  billingCycle: "monthly" | "yearly";
  operation: "new" | "renewal" | "change";
  originalAmount: number;
  amount: number;
  taxAmount: number;
  totalAmount: number;
  creditApplied: number;
  daysLeft: number;
  periodDays: number;
  periodStart: string | null;
  periodEnd: string | null;
  currency: Currency | null;
  countryRequired: boolean;
  checkoutResult: CheckoutResult | null;
}

interface CheckoutResult {
  sessionId: string;
  planTier?: string;
  gateway: string;
  originalAmount: number;
  discountAmount: number;
  creditApplied?: number;
  amount: number;
  payContent: string;
  qrImage?: string;
  gatewayOrderId: string;
  expiresAt: string;
  currency: Currency;
  checkoutType?: "qr" | "redirect" | "form_post" | "paddle" | "provider";
  payUrl?: string;
  formAction?: string;
  formFields?: Record<string, string>;
  providerTransactionId?: string;
  subscriptionId?: string;
  operation?: "new" | "renewal" | "change";
  billingCycle?: "monthly" | "yearly";
  periodStart?: string;
  periodEnd?: string;
  daysLeft?: number;
  periodDays?: number;
  taxAmount?: number;
  totalAmount?: number;
}

type PaymentStatus = {
  status: "pending" | "paid" | "expired" | "unknown";
  periodEnd?: string;
  throttled?: boolean;
  purchase?: BillingFacts & { transactionId: string };
};

function reportPurchase(data: PaymentStatus) {
  if (data.status !== "paid" || !data.purchase?.transactionId) return;
  const params = billingEvent(data.purchase);
  if (!params) return;
  const transaction_id = data.purchase.transactionId;
  trackFunnelEvent({ name: "purchase", params: { ...params, transaction_id } }, transaction_id);
}

function pendingAnalyticsCheckout(workspaceId: string, sessionId?: string): string | null {
  if (!analyticsAllowed()) return null;
  const key = `qrstudio:ga4:pending:${workspaceId}`;
  try {
    if (sessionId === "") sessionStorage.removeItem(key);
    else if (sessionId) sessionStorage.setItem(key, sessionId);
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

export interface BillingPanelProps {
  workspaceId: string;
  billingCountry: string | null;
  countryOptions?: BillingCountryOption[];
  view?: "full" | "settings";
  tier: Tier;
  trialActive?: boolean;
  pendingTier?: Tier | null;
  planName: string;
  billingCycle: "monthly" | "yearly";
  currentPrice: string;
  renewsAt: Date | string | null;
  cancelAtPeriodEnd: boolean;
  subStatus: string;
  paymentProvider?: string | null;
  usage: UsageData;
  planPrices: Record<Tier, PlanPrice>;
  invoices: InvoiceRow[];
}

/* ─── helpers ─── */
function fmtDate(d: Date | string | null, locale = "vi-VN"): string {
  if (!d) return "—";
  const dt = typeof d === "string" ? new Date(d) : d;
  return dt.toLocaleDateString(locale, { day: "2-digit", month: "2-digit", year: "numeric" });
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

/* ─── plan definitions — sinh từ PLANS, dùng chung với bảng giá landing ─── */
const PLAN_TIERS = TIER_LIST;

const GATEWAY_LABEL: Record<string, string> = {
  vnpay: "VNPay",
  momo: "MoMo",
  zalopay: "ZaloPay",
  sepay: "SePay",
  paddle: "Paddle",
};

const TIER_ICONS: Record<Tier, React.ReactNode> = {
  free: <Zap className="size-5 text-muted-foreground" />,
  pro: <Sparkles className="size-5" style={{ color: "var(--primary)" }} />,
  premium: <Briefcase className="size-5" style={{ color: "var(--primary)" }} />,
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
  currentCycle,
  cycle,
  prices,
  currency,
  onSelect,
  busy,
}: {
  tier: Tier;
  currentTier: Tier | null;
  currentCycle: "monthly" | "yearly";
  cycle: "monthly" | "yearly";
  prices: PlanPrice;
  currency: Currency | null;
  busy: boolean;
  onSelect?: (tier: Tier) => void;
}) {
  const plan = PLANS[tier];
  const locale = useOptionalLocale();
  const tx = (value: string, vars?: Record<string, string | number>) => dashboardText(locale, value, vars);
  const t = useOptionalTranslations("Home");
  const feats = planBulletEntries(tier)
    .slice(0, 5)
    .map(({ id }) => localizedPlanBullet(tier, id, t));
  const isCurrentTier = tier === currentTier;
  const isCurrent = isCurrentTier && (tier === "free" || cycle === currentCycle);
  const isComingSoon = plan.comingSoon === true;
  const isContactOnly = plan.priceMonthly < 0;
  const isFree = plan.priceMonthly === 0;
  const isDowngrade = currentTier !== null && !isCurrent && !isContactOnly &&
    PLAN_TIERS.indexOf(tier) < PLAN_TIERS.indexOf(currentTier);
  const displayMonthly = currency === "USD" ? prices.usdMonthly : prices.monthly;
  const displayYearlyMonthly = currency === "USD" ? prices.usdMonthlyEquivYearly : prices.monthlyEquivYearly;
  const displayYearlyTotal = currency === "USD" ? prices.usdYearly : prices.yearly;
  const yearlyDiscount = currency === "USD" ? prices.usdDiscountPercent : prices.discountPercent;

  return (
    <div
      className={cn(styles.plan, "relative flex flex-col gap-1 rounded-[var(--radius)] border p-[18px] transition-[border-color,box-shadow] duration-150")}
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
          {tx("Hiện tại")}
        </span>
      )}
      {plan.popular && !isCurrent && (
        <span
          className="absolute -top-[10px] left-4 rounded-full px-2.5 py-[2px] text-[10.5px] font-bold tracking-wide"
          style={{
            background: "var(--primary)",
            color: "var(--primary-foreground)",
          }}
        >
          {tx("Phổ biến")}
        </span>
      )}
      {isComingSoon && !isCurrent && (
        <span
          className="absolute -top-[10px] left-4 rounded-full px-2.5 py-[2px] text-[10.5px] font-bold tracking-wide"
          style={{
            background: "var(--secondary)",
            color: "var(--muted-foreground)",
          }}
        >
          {tx("Sắp ra mắt")}
        </span>
      )}
      <div className="text-[15px] font-bold">{plan.name}</div>
      <div className={styles.price}>
        {(["monthly", "yearly"] as const).map(period => (
          <div key={period} aria-hidden={cycle !== period}>
            <div className="my-1 font-mono text-[20px] font-semibold">
              {isContactOnly || isFree ? displayMonthly : !currency ? "—" : period === "yearly" ? displayYearlyMonthly : displayMonthly}
              {!isContactOnly && !isFree && (
                <small className="text-[11px] font-medium text-muted-foreground">
                  {currency ? ` ${tx("/ tháng")}` : ` ${tx("Cài đặt quốc gia")}`}
                </small>
              )}
            </div>
            {period === "yearly" && !isContactOnly && !isFree && currency && (
              <div className="text-[11.5px] text-muted-foreground">
                {tx("Thanh toán {total} mỗi năm · Tiết kiệm {percent}%", { total: displayYearlyTotal, percent: yearlyDiscount })}
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-1.5 my-3">
        {feats.map((f) => (
          <div key={f} className="flex items-start gap-1.5 text-[12px] text-muted-foreground leading-[1.35]">
            <Check
              className="size-3 flex-none mt-[1px]"
              style={{ color: "var(--primary)" }}
            />
            <span>{f}</span>
          </div>
        ))}
      </div>
      {isCurrent || (isFree && currentTier === null) ? (
        <Button variant="outline" size="sm" className="w-full justify-center" disabled>
          {isCurrent ? tx("Gói hiện tại") : plan.name}
        </Button>
      ) : !isFree && !isComingSoon && !isContactOnly && currentCycle === "yearly" && cycle === "monthly" ? (
        <Button variant="outline" size="sm" className="w-full justify-center" disabled>
          {tx("Không hỗ trợ chuyển sang tháng")}
        </Button>
      ) : isComingSoon ? (
        <Button variant="outline" size="sm" className="w-full justify-center" disabled>
          {tx("Sắp ra mắt")}
        </Button>
      ) : isContactOnly ? (
        <Button size="sm" className="w-full justify-center">
          {tx("Liên hệ Sales")}
        </Button>
      ) : (
        <Button
          size="sm"
          variant={isDowngrade ? "outline" : "default"}
          className="w-full justify-center"
          disabled={busy}
          onClick={() => onSelect?.(tier)}
        >
          {isCurrentTier && cycle === "yearly"
            ? tx("Chuyển sang thanh toán năm")
            : isDowngrade ? tx("Hạ xuống") : tx("Nâng lên")}
        </Button>
      )}
    </div>
  );
}

export default function BillingPanel({
  workspaceId,
  billingCountry,
  countryOptions = [],
  view = "full",
  tier,
  trialActive,
  pendingTier,
  planName,
  billingCycle,
  currentPrice,
  renewsAt,
  cancelAtPeriodEnd,
  subStatus,
  paymentProvider,
  usage,
  planPrices,
  invoices,
}: BillingPanelProps) {
  const locale = useOptionalLocale();
  const tx = (value: string, vars?: Record<string, string | number>) => dashboardText(locale, value, vars);
  const [cycle, setCycle] = useState<"monthly" | "yearly">(billingCycle);
  const [toast, setToast] = useState<string | null>(null);
  const plansRef = useRef<HTMLDivElement>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downgrade, setDowngrade] = useState<{ tier: Tier; cycle: "monthly" | "yearly" } | null>(null);
  const confirmDialog = useRef<HTMLDialogElement>(null);
  const [checkoutError, setCheckoutError] = useState("");
  const [portalBusy, setPortalBusy] = useState(false);
  const [changing, setChanging] = useState(false);
  const [checkout, setCheckout] = useState<CheckoutState | null>(null);
  const initialBillingCountry = isBillingCountryCode(billingCountry)
    ? normalizeBillingCountry(billingCountry)
    : null;
  const [savedBillingCountry, setSavedBillingCountry] = useState(initialBillingCountry);
  const [countryDraft, setCountryDraft] = useState(initialBillingCountry ?? "");
  const [savingCountry, setSavingCountry] = useState(false);
  const countrySelect = useRef<HTMLSelectElement>(null);

  /* ── checkout + polling ── */
  const [creatingSession, setCreatingSession] = useState(false);
  const [paymentError, setPaymentError] = useState(false);
  const [paymentSucceeded, setPaymentSucceeded] = useState(false);
  const [confirmedPeriodEnd, setConfirmedPeriodEnd] = useState<string | null>(null);
  const checkoutSubmitting = useRef(false);
  const checkoutTrigger = useRef<HTMLElement | null>(null);
  const successDialog = useRef<HTMLDialogElement>(null);
  const checkoutDialog = useRef<HTMLDialogElement>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const router = useRouter();

  useEffect(() => {
    if (paymentSucceeded) successDialog.current?.showModal();
  }, [paymentSucceeded]);

  useEffect(() => {
    const country = isBillingCountryCode(billingCountry)
      ? normalizeBillingCountry(billingCountry)
      : null;
    setSavedBillingCountry(country);
    setCountryDraft(country ?? "");
  }, [billingCountry]);

  useEffect(() => {
    if (!checkout || !checkoutDialog.current) return;
    if (!checkoutDialog.current.open) checkoutDialog.current.showModal();
    requestAnimationFrame(() =>
      checkoutDialog.current?.querySelector<HTMLElement>("[data-initial-focus]")?.focus(),
    );
  }, [checkout]);

  useEffect(() => {
    if (downgrade) confirmDialog.current?.showModal();
  }, [downgrade]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  // Cleanup polling khi unmount
  useEffect(() => {
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, []);

  // A provider redirect or reload can outlive the checkout dialog.
  useEffect(() => {
    let active = true;
    const recover = async () => {
      const sessionId = pendingAnalyticsCheckout(workspaceId);
      if (!sessionId) return;
      try {
        const response = await fetch(`/api/checkout-status?sessionId=${encodeURIComponent(sessionId)}`, { cache: "no-store" });
        if (!response.ok || !active) return;
        const data: PaymentStatus = await response.json();
        if (!active || pendingAnalyticsCheckout(workspaceId) !== sessionId) return;
        reportPurchase(data);
        if ((data.status === "paid" && data.purchase && window.gtag) || data.status === "expired") {
          pendingAnalyticsCheckout(workspaceId, "");
        }
      } catch {
        // Retry on the next billing visit or window focus.
      }
    };
    if (checkout?.checkoutResult?.sessionId) return;
    void recover();
    window.addEventListener("focus", recover);
    return () => { active = false; window.removeEventListener("focus", recover); };
  }, [checkout?.checkoutResult?.sessionId, workspaceId]);

  // Start polling khi có checkoutResult.sessionId
  useEffect(() => {
    if (!checkout?.checkoutResult?.sessionId) return;
    const sessionId = checkout.checkoutResult.sessionId;
    const isSePay = checkout.checkoutResult.gateway === "sepay";
    const expiresAt = new Date(checkout.checkoutResult.expiresAt).getTime();
    let cancelled = false;
    let checking = false;
    let nextReconcile = 0;
    const check = async () => {
      if (checking || cancelled) return;
      checking = true;
      try {
        const reconcile = isSePay && Date.now() >= nextReconcile;
        if (reconcile) nextReconcile = Date.now() + 30_000;
        const res = await fetch(reconcile ? "/api/checkout-status" : `/api/checkout-status?sessionId=${sessionId}`, reconcile ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId, force: true }),
        } : { cache: "no-store" });
        if (!res.ok) throw new Error("Payment status unavailable");
        const data: PaymentStatus = await res.json();
        if (cancelled) return;
        if (data.status === "paid") {
          reportPurchase(data);
          if (data.purchase && window.gtag && pendingAnalyticsCheckout(workspaceId) === sessionId) pendingAnalyticsCheckout(workspaceId, "");
          if (pollRef.current) clearInterval(pollRef.current);
          cancelled = true;
          setPaymentError(false);
          setConfirmedPeriodEnd(data.periodEnd ?? checkout.periodEnd);
          setPaymentSucceeded(true);
          router.refresh();
          setCheckout(null);
        } else if (data.status === "expired") {
          if (pendingAnalyticsCheckout(workspaceId) === sessionId) pendingAnalyticsCheckout(workspaceId, "");
          if (pollRef.current) clearInterval(pollRef.current);
          setPaymentError(true);
        } else if (reconcile && !data.throttled) {
          setPaymentError(data.status === "unknown" || Date.now() >= expiresAt);
        }
      } catch {
        if (!cancelled) setPaymentError(true);
      } finally {
        checking = false;
      }
    };
    setPaymentError(false);
    void check();
    pollRef.current = setInterval(check, 3000);
    return () => { cancelled = true; if (pollRef.current) clearInterval(pollRef.current); };
  }, [checkout?.checkoutResult?.sessionId, checkout?.checkoutResult?.gateway, checkout?.checkoutResult?.expiresAt, checkout?.periodEnd, router, workspaceId]);

  // Tạo checkout session qua /api/checkout
  async function createCheckoutSession() {
    if (!checkout || checkoutSubmitting.current) return;
    if (!savedBillingCountry) {
      setCheckout((prev) => prev ? { ...prev, countryRequired: true } : prev);
      return;
    }
    checkoutSubmitting.current = true;
    setCheckoutError("");
    setCreatingSession(true);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId,
          planTier: checkout.tier,
          billingCycle: checkout.billingCycle,
          quotedAmount: checkout.amount,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const errMap: Record<string, string> = {
          gateway_not_configured: tx("Phương thức thanh toán chưa được cấu hình."),
          not_checkoutable: tx("Gói này không thể thanh toán trực tiếp."),
          invalid_input: tx("Dữ liệu không hợp lệ."),
          billing_country_required: tx("Vui lòng cài đặt quốc gia thanh toán trước khi tiếp tục."),
          coupons_disabled: tx("Mã giảm giá đang tạm thời tắt."),
        };
        if (data.error === "billing_country_required") {
          setCheckout((prev) => prev ? { ...prev, countryRequired: true } : prev);
          return;
        }
        if (data.error === "quote_changed" && data.quote) {
          setCheckout((prev) => prev ? {
            ...prev,
            originalAmount: data.quote.originalAmount,
            amount: data.quote.amountDue,
            creditApplied: data.quote.creditApplied,
            taxAmount: data.quote.taxAmount ?? 0,
            totalAmount: data.quote.totalAmount ?? data.quote.amountDue,
            daysLeft: data.quote.daysLeft,
            periodStart: data.quote.periodStart,
            periodEnd: data.quote.periodEnd,
          } : prev);
          setCheckoutError(tx("Báo giá đã thay đổi. Vui lòng kiểm tra lại trước khi thanh toán."));
          return;
        }
        setCheckoutError(errMap[data.error] ?? tx("Không thể tạo phiên thanh toán."));
        return;
      }
      const result = data as CheckoutResult;
      if (result.sessionId) {
        const params = billingEvent({
          planTier: result.planTier ?? "",
          billingCycle: result.billingCycle ?? "",
          currency: result.currency,
          amount: result.amount,
        });
        if (params) {
          trackFunnelEvent({ name: "begin_checkout", params }, result.sessionId);
          pendingAnalyticsCheckout(workspaceId, result.sessionId);
        }
      }
      setCheckout((prev) => prev ? {
        ...prev,
        checkoutResult: result,
        currency: result.currency,
      } : prev);
    } catch {
      setCheckoutError(tx("Lỗi mạng. Vui lòng thử lại."));
    } finally {
      checkoutSubmitting.current = false;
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
      showToast(tx("Không thể tải hoá đơn. Vui lòng thử lại."));
    } finally {
      setDownloadingId(null);
    }
  }

  async function openCustomerPortal() {
    if (portalBusy) return;
    setPortalBusy(true);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/billing/portal`, { method: "POST" });
      const data = await res.json() as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        showToast(tx(data.error === "portal_unavailable" ? "Customer Portal chưa khả dụng cho gói này." : "Không thể mở trang quản lý gói."));
        return;
      }
      window.location.assign(data.url);
    } catch {
      showToast(tx("Lỗi mạng. Vui lòng thử lại."));
    } finally {
      setPortalBusy(false);
    }
  }

  function showToast(msg: string) {
    setToast(msg);
  }

  function scrollToPlans() {
    plansRef.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" });
  }

  function selectPlan(target: Tier) {
    if (changing) return;
    if (!trialActive && PLAN_TIERS.indexOf(target) < PLAN_TIERS.indexOf(tier)) {
      setDowngrade({ tier: target, cycle: target === "free" ? billingCycle : cycle });
      return;
    }
    void changePlan(target);
  }

  async function changePlan(newTier: Tier, requestedCycle = cycle) {
    if (changing) return;
    checkoutTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setChanging(true);
    setCheckoutError("");
    setToast(null);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/billing/change-plan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planTier: newTier, billingCycle: requestedCycle }),
      });
      const data = (await res.json()) as
        | {
            type: string;
            operation?: "new" | "renewal" | "change";
            billingCycle?: "monthly" | "yearly";
            amountDue?: number;
            creditApplied?: number;
            originalAmount?: number;
            currency?: Currency | null;
            taxAmount?: number;
            totalAmount?: number;
            daysLeft?: number;
            periodDays?: number;
            effectiveAt?: string;
            periodStart?: string;
            periodEnd?: string;
          }
        | { error: string };
      if (!res.ok) {
        const errKey = "error" in data ? data.error : "unknown";
        const ERR_VI: Record<string, string> = {
          "invalid planTier or billingCycle": tx("Gói hoặc kỳ thanh toán không hợp lệ."),
          subscription_not_found: tx("Không tìm thấy đăng ký. Vui lòng thử lại."),
          subscription_not_active: tx("Đăng ký không còn hoạt động."),
          same_plan: tx("Bạn đang ở gói này rồi."),
          cycle_change_not_supported: tx("Hiện chưa hỗ trợ chuyển từ thanh toán năm sang tháng."),
          gateway_change_not_supported: tx("Quốc gia thanh toán hiện tại yêu cầu cổng khác. Vui lòng liên hệ hỗ trợ để chuyển cổng."),
          server_error: tx("Lỗi máy chủ. Vui lòng thử lại sau."),
          not_checkoutable: tx("Gói này không thể thanh toán trực tiếp."),
        };
        showToast(ERR_VI[errKey] ?? tx("Không thể đổi gói."));
        return;
      }
      if ("type" in data && data.type === "payment_required") {
        setCheckout({
          tier: newTier,
          billingCycle: data.billingCycle ?? requestedCycle,
          operation: data.operation ?? "change",
          originalAmount: data.originalAmount ?? data.amountDue ?? 0,
          amount: data.amountDue ?? 0,
          taxAmount: data.taxAmount ?? 0,
          totalAmount: data.totalAmount ?? data.amountDue ?? 0,
          creditApplied: data.creditApplied ?? 0,
          daysLeft: data.daysLeft ?? 0,
          periodDays: data.periodDays ?? (requestedCycle === "yearly" ? 365 : 30),
          periodStart: data.periodStart ?? null,
          periodEnd: data.periodEnd ?? null,
          currency: data.currency ?? null,
          countryRequired: false,
          checkoutResult: null,
        });
        return;
      }
      if ("type" in data && data.type === "scheduled") {
        showToast(tx("Đã lên lịch chuyển sang {plan} từ {date}.", {
          plan: PLANS[newTier].name, date: fmtDate(data.effectiveAt ?? renewsAt, locale),
        }));
        router.refresh();
        return;
      }
      showToast(tx("Đã đổi gói."));
    } catch {
      showToast(tx("Lỗi mạng. Vui lòng thử lại."));
    } finally {
      setChanging(false);
    }
  }

  function startManualRenewal() {
    void changePlan(tier, billingCycle);
  }

  function closeCheckout() {
    if (checkoutSubmitting.current) return;
    checkoutDialog.current?.close();
    setCheckout(null);
    checkoutTrigger.current?.focus({ preventScroll: true });
  }

  function openBillingSettings() {
    closeCheckout();
    if (view === "settings") {
      requestAnimationFrame(() => countrySelect.current?.focus());
      return;
    }
    router.push(`/workspaces/${encodeURIComponent(workspaceId)}/settings?tab=billing`);
  }

  async function saveBillingCountry() {
    if (!countryDraft || savingCountry) return;
    setSavingCountry(true);
    try {
      const response = await fetch("/api/auth/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ country: countryDraft }),
      });
      if (!response.ok) {
        showToast(tx("Không thể lưu quốc gia thanh toán."));
        return;
      }
      setSavedBillingCountry(countryDraft);
      showToast(tx("Đã lưu quốc gia thanh toán."));
      router.refresh();
    } catch {
      showToast(tx("Không thể lưu quốc gia thanh toán."));
    } finally {
      setSavingCountry(false);
    }
  }

  const planCurrency: Currency | null = savedBillingCountry
    ? savedBillingCountry === "VN" ? "VND" : "USD"
    : null;
  const maxYearlyDiscount = Math.max(...PLAN_TIERS.map((planTier) =>
    planCurrency === "USD" ? planPrices[planTier].usdDiscountPercent : planPrices[planTier].discountPercent,
  ));

  const renewalDateStr = renewsAt ? fmtDate(renewsAt, locale) : null;
  const isActive = subStatus === "active";
  const isFree = tier === "free" || trialActive;
  const trialText = useOptionalTranslations("ProTrial");
  const displayPlan = trialActive ? trialText("label") : planName;

  return (
    <div className={cn(styles.panel, "flex flex-col gap-5")}>

      {trialActive && <TrialInfo />}
      {/* ── page header ── */}
      {view === "full" && <div className="flex items-end justify-between flex-wrap gap-3">
        <div>
          <div className="mb-1 text-[13px] text-muted-foreground">{tx("Tài khoản · Thanh toán")}</div>
          <h1 className="text-[23px] font-semibold tracking-tight leading-none">
            {tx("Thanh toán & Gói")}
          </h1>
        </div>
        {!isFree && paymentProvider === "paddle" && (
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={scrollToPlans}>
              <ArrowDownCircle className="size-4" />
              {tx("Đổi gói")}
            </Button>
            <Button size="sm" disabled={portalBusy} onClick={openCustomerPortal}>
              {tx("Quản lý gói")}
            </Button>
          </div>
        )}
        {!isFree && paymentProvider === "sepay" && (
          <Button size="sm" disabled={changing} onClick={startManualRenewal}>
            {tx("Gia hạn qua SePay")}
          </Button>
        )}
      </div>}

      {/* ── renewal alert ── */}
      {view === "full" && renewalDateStr && !pendingTier && !cancelAtPeriodEnd && (
        <div
          className={cn(styles.banner, "flex items-center gap-3 rounded-[var(--radius)] border px-4 py-3 text-[13px]")}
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
            <div className="font-semibold">
              {paymentProvider === "paddle"
                ? tx("Gia hạn tiếp theo: {date}", { date: renewalDateStr })
                : tx("Hết hạn vào {date}", { date: renewalDateStr })}
            </div>
            <div className="text-[12px] text-muted-foreground">
              {paymentProvider === "paddle"
                ? tx("Gói {plan} sẽ tự động gia hạn vào ngày trên.", { plan: planName })
                : tx("SePay không tự động gia hạn; vui lòng thanh toán thủ công trước hạn.")}
            </div>
          </div>
          {paymentProvider === "paddle" ? (
            <Button
              variant="ghost"
              size="sm"
              className="shrink-0 text-muted-foreground"
              disabled={portalBusy} onClick={openCustomerPortal}
            >
              {tx("Tắt tự động gia hạn")}
            </Button>
          ) : (
            <Button variant="outline" size="sm" className="shrink-0" disabled={changing} onClick={startManualRenewal}>
              {tx("Gia hạn qua SePay")}
            </Button>
          )}
        </div>
      )}

      {view === "full" && cancelAtPeriodEnd && renewalDateStr && (
        <div
          className={cn(styles.banner, "flex items-center gap-3 rounded-[var(--radius)] border px-4 py-3 text-[13px]")}
          style={{
            background: "color-mix(in oklch, var(--destructive) 8%, transparent)",
            borderColor: "color-mix(in oklch, var(--destructive) 30%, transparent)",
          }}
        >
          <AlertTriangle className="size-4 shrink-0" style={{ color: "var(--destructive)" }} />
          <span>
            {tx("Gói sẽ hết hạn vào {date} — không tự động gia hạn.", { date: renewalDateStr })}
          </span>
          {paymentProvider === "paddle" && (
            <Button variant="outline" size="sm" className="ml-auto shrink-0" disabled={portalBusy} onClick={openCustomerPortal}>
              {tx("Bật lại")}
            </Button>
          )}
        </div>
      )}

      {view === "settings" && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-[14px] font-semibold">{tx("Quốc gia thanh toán")}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col items-start gap-3">
            <div className="w-full">
              <label htmlFor="billing-country" className="mb-1.5 block text-[12.5px] font-medium text-muted-foreground">
                {tx("Quốc gia dùng để thanh toán")}
              </label>
              <select
                ref={countrySelect}
                id="billing-country"
                data-testid="billing-country"
                value={countryDraft}
                onChange={(event) => setCountryDraft(event.target.value)}
                disabled={savingCountry}
                className="h-9 w-max max-w-full min-w-52 cursor-pointer appearance-none rounded-lg border border-input bg-transparent px-3 py-1 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50"
              >
                <option value="" disabled>{tx("Chọn quốc gia")}</option>
                {countryOptions.map(({ code, name }) => (
                  <option key={code} value={code}>{name} ({code})</option>
                ))}
              </select>
            </div>
            <p className="text-[12.5px] leading-5 text-muted-foreground">
              {countryDraft === "VN"
                ? tx("Thanh toán tại Việt Nam sử dụng SePay và VND.")
                : countryDraft
                  ? tx("Thanh toán quốc tế sử dụng Paddle và USD.")
                  : tx("Chọn quốc gia để hệ thống xác định tiền tệ và phương thức thanh toán.")}
            </p>
            <Button
              size="sm"
              disabled={!countryDraft || countryDraft === savedBillingCountry || savingCountry}
              onClick={saveBillingCountry}
            >
              {savingCountry ? <Loader2 className="size-4 animate-spin" /> : null}
              {tx("Lưu quốc gia thanh toán")}
            </Button>
          </CardContent>
        </Card>
      )}

      {/* ── plan hero + usage ── */}
      <div className={cn(styles.summary, "grid gap-5", view === "full" && "lg:grid-cols-[1.3fr_1fr]")}>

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
                color: "var(--primary-contrast)",
                borderColor: "color-mix(in oklch, var(--primary) 40%, transparent)",
                background: "color-mix(in oklch, var(--primary) 14%, transparent)",
              }}
            >
              <Sparkles className="size-3" />
              {tx("Gói hiện tại")}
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
              {isActive ? tx("Đang hoạt động") : subStatus === "grace" ? tx("Ân hạn") : tx("Hết hạn")}
            </Badge>
          </div>

          <div className="flex items-center gap-2.5 text-[26px] font-bold tracking-tight leading-none">
            {TIER_ICONS[tier]}
            {displayPlan}
          </div>

          <div className="mt-3.5 font-mono text-[clamp(21px,7cqw,30px)] font-semibold tracking-tight leading-tight">
            {isFree ? (
              "0đ"
            ) : (
              currentPrice
            )}
          </div>

          {pendingTier && renewalDateStr ? (
            <p className="mt-2 mb-4 text-sm font-medium">
              {tx("Đã lên lịch chuyển sang {plan} từ {date}.", { plan: PLANS[pendingTier].name, date: renewalDateStr })}
            </p>
          ) : renewalDateStr && (
            <div className="mt-1 mb-4 flex items-center gap-1.5 text-[12.5px] text-muted-foreground">
              <Repeat className="size-3.5" />
              {tx("Gia hạn {date}", { date: renewalDateStr })}
            </div>
          )}

          {!renewalDateStr && <div className="mb-4" />}

          <div className="flex flex-wrap gap-2">
            {!isFree && tier !== "enterprise" && billingCycle === "monthly" && (
              <Button size="sm" disabled={changing} onClick={() => changePlan(tier, "yearly")}>
                <Repeat className="size-4" />
                {tx("Chuyển sang thanh toán năm")}
              </Button>
            )}
            {!isFree && tier !== "enterprise" && (
              <Button size="sm" onClick={() => showToast(tx("Vui lòng liên hệ Sales để nâng lên Enterprise."))}>
                <ArrowUpCircle className="size-4" />
                {tx("Nâng lên Enterprise")}
              </Button>
            )}
            {tier === "enterprise" && (
              <Button size="sm" onClick={() => showToast(tx("Liên hệ team Sales…"))}>
                {tx("Liên hệ Sales")}
              </Button>
            )}
            {isFree && <TrialOffer />}
            {isFree ? (
              <Button variant={trialActive ? "default" : "outline"} size="sm" disabled={changing} onClick={() => changePlan("pro")}>
                <ArrowUpCircle className="size-4" />
                {trialActive ? trialText("buy") : tx("Nâng cấp ngay")}
              </Button>
            ) : (
              <Button variant="outline" size="sm" disabled={changing} onClick={() => selectPlan("free")}>
                <ArrowDownCircle className="size-4" />
                {tx("Hạ gói")}
              </Button>
            )}
          </div>
        </div>

        {/* usage card */}
        {view === "full" && <Card>
          <CardHeader className="flex-row items-center gap-2 pb-0">
            <CardTitle className="text-[14px] font-semibold whitespace-nowrap">
              {tx("Mức sử dụng kỳ này")}
            </CardTitle>
            <span className="ml-auto font-mono text-[12px] text-muted-foreground whitespace-nowrap">
              {new Date().toLocaleDateString(locale, { month: "long", year: "numeric" })}
            </span>
          </CardHeader>
          <CardContent className="mt-4 grid gap-3.5">
            <UsageBar label={tx("Workspace")} used={usage.workspaces} limit={usage.workspacesLimit} />
            <UsageBar label={tx("Mã QR")} used={usage.qrTotal} limit={usage.qrLimit} />
            <UsageBar label={tx("Chiến dịch")} used={usage.campaigns} limit={usage.campaignsLimit} />
            <UsageBar label={tx("Lượt quét / tháng")} used={usage.scans} limit={usage.scansLimit} />
            <UsageBar label={tx("Thành viên")} used={usage.seats} limit={usage.seatsLimit} />
          </CardContent>
        </Card>}
      </div>

      {/* ── payment methods info ── */}
      {view === "full" && <Card>
        <CardHeader>
          <CardTitle className="text-[14px] font-semibold">{tx("Phương thức thanh toán")}</CardTitle>
        </CardHeader>
        <CardContent className="text-[13px] text-muted-foreground">
          {tx("Việt Nam: SePay (VND) được ưu tiên qua QR/chuyển khoản. Quốc tế: Paddle (USD) hỗ trợ Visa, Mastercard và PayPal; Paddle xử lý thuế và tự gia hạn. Đổi nhà cung cấp áp dụng từ kỳ tiếp theo, không chuyển credit giữa VND và USD.")}
        </CardContent>
      </Card>}

      {/* ── plan comparison ── */}
      <Card ref={plansRef} className="scroll-mt-20">
        <CardHeader className="flex-row items-center pb-0 flex-wrap gap-3">
          <CardTitle className="text-[14px] font-semibold">{tx("Các gói khả dụng")}</CardTitle>
          <span className="text-[11.5px] text-muted-foreground">
            {tx("Tiết kiệm tối đa {percent}%", { percent: maxYearlyDiscount })}
          </span>
          {/* billing cycle toggle */}
          <div
            className={styles.cycle} data-cycle={cycle} role="group" aria-label={tx("Chu kỳ thanh toán:")}
          >
            {(["monthly", "yearly"] as const).map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={cycle === c}
                disabled={changing}
                onClick={() => setCycle(c)}
                onKeyDown={event => {
                  if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
                  event.preventDefault();
                  const next = event.key === "Home" ? "monthly" : event.key === "End" ? "yearly"
                    : c === "monthly" ? "yearly" : "monthly";
                  setCycle(next);
                  event.currentTarget.parentElement?.querySelectorAll("button")[next === "monthly" ? 0 : 1]?.focus();
                }}
              >
                {c === "monthly" ? tx("Hàng tháng") : tx("Hàng năm")}
                {c === "yearly" && (
                  <span
                    className="text-[10px] font-bold rounded-full px-1.5 py-[1px]"
                    style={{
                      background: "color-mix(in oklch, var(--success) 16%, transparent)",
                      color: "var(--success)",
                    }}
                  >
                    -{maxYearlyDiscount}%
                  </span>
                )}
              </button>
            ))}
          </div>
        </CardHeader>
        <CardContent className={cn(
          styles.plans, "mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2",
          view === "full" && "xl:grid-cols-4",
        )}>
          {PLAN_TIERS.map((t) => (
            <PlanCard
              key={t}
              tier={t}
              currentTier={trialActive ? null : tier}
              currentCycle={billingCycle}
              cycle={cycle}
              prices={planPrices[t]}
              currency={planCurrency}
              busy={changing}
              onSelect={selectPlan}
            />
          ))}
        </CardContent>
      </Card>

      {/* ── invoice history ── */}
      {view === "full" && <Card className="overflow-hidden p-0">
        <div className="flex flex-wrap items-center gap-2 border-b px-[18px] py-4">
          <span className="text-[14px] font-semibold">{tx("Lịch sử biên nhận thanh toán")}</span>
          <Button
            variant="outline"
            size="sm"
            className="ml-auto"
            disabled={!invoices.length || downloadingId !== null}
            onClick={async () => {
              for (const inv of invoices) {
                await downloadPdf(inv.id, inv.number);
              }
            }}
          >
            <Download className="size-4" />
            {tx("Tải tất cả")}
          </Button>
        </div>
        {invoices.length === 0 ? (
          <div className="py-12 text-center text-[13px] text-muted-foreground">
            {tx("Chưa có biên nhận nào.")}
          </div>
        ) : (
          <div className={styles.invoices}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-[18px]">{tx("Biên nhận")}</TableHead>
                  <TableHead>{tx("Ngày")}</TableHead>
                  <TableHead>{tx("Gói")}</TableHead>
                  <TableHead className="text-right">{tx("Số tiền")}</TableHead>
                  <TableHead>{tx("Phương thức")}</TableHead>
                  <TableHead>{tx("Trạng thái")}</TableHead>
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
                      {fmtDate(inv.issuedAt, locale)}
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
                          {tx("Đã trả")}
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
                          {tx("Chờ xử lý")}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="pr-[18px] text-right">
                      <button
                        onClick={() => downloadPdf(inv.id, inv.number)}
                        aria-label={`PDF ${inv.number}`}
                        disabled={downloadingId !== null}
                        className="inline-flex items-center gap-1 text-[12.5px] text-muted-foreground cursor-pointer hover:text-foreground transition-colors disabled:opacity-50"
                      >
                        <Download className="size-3.5" />
                        {downloadingId === inv.id ? tx("Đang tải...") : "PDF"}
                      </button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>}

      <dialog ref={confirmDialog} className={styles.confirm} aria-labelledby="downgrade-title"
        aria-describedby="downgrade-description" onClose={() => setDowngrade(null)}>
        {downgrade && <>
          <h2 id="downgrade-title" className="font-semibold">{tx("Hạ gói")}</h2>
          <p id="downgrade-description" className="my-4 text-sm">
            {tx("Xác nhận chuyển từ {current} sang {next}?", {
              current: displayPlan,
              next: PLANS[downgrade.tier].name + (downgrade.tier === "free" ? "" : " · " + tx(downgrade.cycle === "yearly" ? "Hàng năm" : "Hàng tháng")),
            })}
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => confirmDialog.current?.close()}>{tx("Huỷ")}</Button>
            <Button variant="destructive" onClick={() => {
              confirmDialog.current?.close();
              void changePlan(downgrade.tier, downgrade.cycle);
            }}>{tx("Xác nhận")}</Button>
          </div>
        </>}
      </dialog>

      {/* ── checkout modal ── */}
      {checkout && (
        <dialog
          ref={checkoutDialog}
          aria-labelledby="checkout-title"
          onCancel={event => { event.preventDefault(); closeCheckout(); }}
          onClick={(event) => { if (event.target === event.currentTarget) closeCheckout(); }}
          className="m-auto w-full max-w-md border-0 bg-transparent p-0 text-foreground backdrop:bg-black/45"
        >
          <div
            className="relative w-full max-w-md rounded-[calc(var(--radius)+4px)] border p-6 shadow-2xl"
            style={{ background: "var(--card)", borderColor: "var(--border)" }}
          >
            <button
              type="button"
              aria-label={tx("Đóng")} disabled={creatingSession}
              className="absolute right-2 top-2 grid size-10 place-items-center text-muted-foreground hover:text-foreground transition-colors"
              onClick={closeCheckout}
            >
              <X className="size-4" />
            </button>

            {checkout.countryRequired ? (
              <>
                <h2 id="checkout-title" className="pr-8 text-[16px] font-bold">
                  {tx("Cài đặt quốc gia thanh toán")}
                </h2>
                <p className="my-4 text-[13px] leading-5 text-muted-foreground">
                  {tx("Vui lòng cài đặt quốc gia thanh toán trước khi tiếp tục.")}
                </p>
                <Button data-initial-focus className="w-full" onClick={openBillingSettings}>
                  {tx("Đến cài đặt thanh toán")}
                </Button>
              </>
            ) : !checkout.checkoutResult ? (
              <>
                <div className="mb-5">
                  <h2 id="checkout-title" className="pr-8 text-[15px] font-bold mb-1">
                    {tx("Thanh toán gói {plan}", { plan: PLANS[checkout.tier].name })}
                  </h2>
                  <dl className="mt-4 grid gap-2.5 text-[12.5px]">
                    <div className="flex justify-between gap-4">
                      <dt className="text-muted-foreground">{tx("Đăng ký hiện tại")}</dt>
                      <dd className="text-right font-medium">{displayPlan}{!trialActive && (billingCycle === "yearly" ? " · " + tx("Hàng năm") : " · " + tx("Hàng tháng") )}{renewalDateStr ? ` · ${tx("đến {date}", { date: renewalDateStr })}` : ""}</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-muted-foreground">{tx("Đăng ký sau thay đổi")}</dt>
                      <dd className="text-right font-medium">{PLANS[checkout.tier].name} · {checkout.billingCycle === "yearly" ? tx("Hàng năm (365 ngày)") : tx("Hàng tháng (30 ngày)")}</dd>
                    </div>
                    {checkout.currency && <div className="flex justify-between gap-4">
                      <dt className="text-muted-foreground">{tx("Giá gói")}</dt>
                      <dd className="font-mono font-medium">{checkout.currency === "USD" ? formatUsd(checkout.originalAmount, locale) : `${checkout.originalAmount.toLocaleString(locale)}đ`}</dd>
                    </div>}
                    {checkout.currency && checkout.billingCycle === "yearly" && <div className="flex justify-between gap-4">
                      <dt className="text-muted-foreground">{tx("Tương đương mỗi tháng")}</dt>
                      <dd className="text-right font-medium">
                        {checkout.currency === "USD" ? planPrices[checkout.tier].usdMonthlyEquivYearly : planPrices[checkout.tier].monthlyEquivYearly}
                        {" · "}{tx("Tiết kiệm {percent}%", { percent: checkout.currency === "USD" ? planPrices[checkout.tier].usdDiscountPercent : planPrices[checkout.tier].discountPercent })}
                      </dd>
                    </div>}
                    {checkout.creditApplied > 0 && <div className="flex justify-between gap-4">
                      <dt className="text-muted-foreground">{tx("Khấu trừ {days} ngày còn lại", { days: checkout.daysLeft })}</dt>
                      <dd className="font-mono" style={{ color: "var(--success)" }}>−{checkout.currency === "USD" ? formatUsd(checkout.creditApplied, locale) : `${checkout.creditApplied.toLocaleString(locale)}đ`}</dd>
                    </div>}
                    {checkout.taxAmount > 0 && <div className="flex justify-between gap-4">
                      <dt className="text-muted-foreground">{tx("Thuế do Paddle tính")}</dt>
                      <dd className="font-mono">{formatUsd(checkout.taxAmount, locale)}</dd>
                    </div>}
                    {checkout.currency && <div className="flex justify-between gap-4 border-t pt-2.5">
                      <dt className="font-semibold">{tx("Thanh toán hôm nay")}</dt>
                      <dd className="font-mono font-semibold">{checkout.currency === "USD" ? formatUsd(checkout.totalAmount, locale) : `${checkout.totalAmount.toLocaleString(locale)}đ`}</dd>
                    </div>}
                    {checkout.periodEnd && <div className="flex justify-between gap-4">
                      <dt className="text-muted-foreground">{checkout.operation === "renewal" ? tx("Sử dụng đến") : tx("Thời hạn mới dự kiến")}</dt>
                      <dd className="font-medium">{fmtDate(checkout.periodEnd, locale)}</dd>
                    </div>}
                    {checkout.periodEnd && <div className="flex justify-between gap-4">
                      <dt className="text-muted-foreground">{tx("Lần thanh toán tiếp theo")}</dt>
                      <dd className="text-right">{savedBillingCountry === "VN"
                        ? tx("Gia hạn thủ công trước {date}", { date: fmtDate(checkout.periodEnd, locale) })
                        : tx("Tự động gia hạn {amount} vào {date}", {
                            amount: formatUsd(checkout.originalAmount, locale),
                            date: fmtDate(checkout.periodEnd, locale),
                          })}</dd>
                    </div>}
                  </dl>
                  {savedBillingCountry && savedBillingCountry !== "VN" && checkout.operation === "change" && (
                    <p className="mt-3 text-[12px] leading-5 text-muted-foreground">{tx("Paddle sẽ thu tiền qua phương thức thanh toán đã lưu. Thay đổi chỉ áp dụng khi thanh toán thành công.")}</p>
                  )}
                  {!checkout.currency && (
                    <div className="mt-1 text-[13px] text-muted-foreground">
                      {tx("Cài đặt quốc gia thanh toán để xem số tiền.")}
                    </div>
                  )}
                  </div>

                {checkoutError && <p role="alert" className="mb-3 text-sm text-destructive">{checkoutError}</p>}
                <Button
                  data-initial-focus
                  className="w-full"
                  disabled={creatingSession}
                  onClick={createCheckoutSession}
                >
                  {creatingSession ? (
                    <><Loader2 className="size-4 animate-spin" /> {tx("Đang tạo phiên thanh toán…")}</>
                  ) : (
                    tx("Tiếp tục thanh toán")
                  )}
                </Button>
              </>
            ) : (
              <>
                <div className="mb-4">
                  <h2 id="checkout-title" className="pr-8 text-[15px] font-bold mb-1">{tx("Hoàn tất thanh toán")}</h2>
                  <div className="text-[13px] text-muted-foreground">
                    {tx("Gói:")} <strong>{PLANS[checkout.tier].name}</strong> ·{" "}
                    {checkout.billingCycle === "yearly" ? tx("Hàng năm") : tx("Hàng tháng")} ·{" "}
                    <span className="font-mono">
                      {checkout.checkoutResult.currency === "USD"
                        ? formatUsd(checkout.checkoutResult.totalAmount ?? checkout.checkoutResult.amount, locale)
                        : checkout.checkoutResult.amount.toLocaleString(locale) + "đ"}
                    </span>
                  </div>
                </div>

                {checkout.checkoutResult.periodEnd && (
                  <p className="mb-4 text-center text-[12px] text-muted-foreground">
                    {tx("Sử dụng đến {date}", { date: fmtDate(checkout.checkoutResult.periodEnd, locale) })}
                  </p>
                )}

                {checkout.checkoutResult.checkoutType === "paddle" && (
                  <div className="mb-4">
                    <PaddleCheckoutButton
                      transactionId={checkout.checkoutResult.providerTransactionId ?? checkout.checkoutResult.gatewayOrderId}
                      fallbackUrl={checkout.checkoutResult.payUrl}
                      label={tx("Mở Paddle Checkout")}
                      autoOpen
                    />
                    <p className="mt-2 text-center text-[11.5px] text-muted-foreground">
                      {tx("Visa, Mastercard và PayPal được xử lý an toàn bởi Paddle.")}
                    </p>
                  </div>
                )}

                {checkout.checkoutResult.formAction && checkout.checkoutResult.formFields && (
                  <form action={checkout.checkoutResult.formAction} method="post" target="_blank" className="mb-4">
                    {Object.entries(checkout.checkoutResult.formFields).map(([name, value]) => (
                      <input key={name} type="hidden" name={name} value={value} />
                    ))}
                    <Button type="submit" className="w-full">
                      {tx("Mở SePay Checkout")}
                    </Button>
                  </form>
                )}

                {checkout.checkoutResult.checkoutType === "redirect" && checkout.checkoutResult.payUrl && (
                  <Button className="mb-4 w-full" onClick={() => window.location.assign(checkout.checkoutResult!.payUrl!)}>
                    {tx("Tiếp tục thanh toán")}
                  </Button>
                )}

                {checkout.checkoutResult.qrImage && (
                  <div className="flex justify-center mb-4">
                    <img
                      src={checkout.checkoutResult.qrImage}
                      alt={tx("QR thanh toán")}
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
                  {tx("Phiên hết hạn:")}{" "}
                  {new Date(checkout.checkoutResult.expiresAt).toLocaleTimeString(locale)}
                </div>

                <div className="flex items-center justify-center gap-1.5 text-[12px] text-muted-foreground mb-4">
                  <Loader2 className="size-3 animate-spin" />
                  {tx("Đang chờ thanh toán…")}
                </div>

                {paymentError && (
                  <p role="alert" className="mb-4 text-[13px] text-destructive">
                    {tx("Hệ thống chưa thể xác nhận thanh toán. Vui lòng thử lại. Nếu tài khoản đã bị trừ tiền, vui lòng không chuyển lại và liên hệ admin:")} {" "}
                    <a href="mailto:contact@qr-stu.com" className="underline">contact@qr-stu.com</a>
                  </p>
                )}

                <Button variant="ghost" className="w-full" onClick={closeCheckout}>
                  {tx("Đóng")}
                </Button>
              </>
            )}
          </div>
        </dialog>
      )}

      <dialog ref={successDialog} onClose={() => setPaymentSucceeded(false)} aria-labelledby="payment-success-title"
        className="m-auto w-full max-w-md rounded-xl border bg-background p-6 text-foreground shadow-xl backdrop:bg-black/50">
        <h2 id="payment-success-title" className="text-lg font-semibold">{tx("Chúc mừng! Thanh toán thành công.")}</h2>
        <p className="my-4 text-sm">
          {confirmedPeriodEnd
            ? tx("Gói dịch vụ đã được kích hoạt đến {date}.", { date: fmtDate(confirmedPeriodEnd, locale) })
            : tx("Gói dịch vụ của bạn đã được kích hoạt.")}
        </p>
        <Button autoFocus onClick={() => successDialog.current?.close()}>{tx("Đóng")}</Button>
      </dialog>

      {/* ── toast ── */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed max-w-[calc(100vw-3rem)] bottom-6 right-6 z-50 flex items-center gap-2 rounded-[var(--radius)] px-[18px] py-3 text-[13.5px] font-medium shadow-2xl"
          style={{
            background: "var(--foreground)",
            color: "var(--background)",
          }}
        >
          {toast}
        </div>
      )}
    </div>
  );
}
