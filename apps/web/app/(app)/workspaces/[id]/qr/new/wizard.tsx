"use client";

import styles from "./wizard.module.css";
import { appHref } from "@/lib/urls";
import { trackFunnelEvent } from "@/lib/ga4-client";

import {
  startTransition,
  useCallback,
  useDeferredValue,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { TrialBadge, TrialOffer, useTrialDownload, useTrialFeature } from "@/components/ProTrial";
import Image from "next/image";
import { HomeContentTypes, PUBLIC_URL_DESTINATIONS } from "@/components/home-content-types";
import { CLASSIC_QR_STYLE, HomeQrTemplates } from "@/components/home-qr-templates";
import { HomeQrImageDesign } from "@/components/home-qr-image-design";
import { QrArtworkInput } from "@/components/qr-artwork-input";
import { useDesignArtwork, type DesignArtwork } from "./use-design-artwork";
import { LOGO_PRESETS } from "@/lib/logo-presets";
import { optimizeQrImage, prepareQrImage } from "@/lib/prepare-qr-image";
import { ArtPreview, ArtReadiness, HomeImageTabs } from "@/components/home-qr-art";
import { useArtQr } from "@/components/use-art-qr";
import { saveArt } from "@/lib/qr-art/client";
import { QrBackgroundPicker } from "@/components/qr-background-picker";
import { DEFAULT_PHOTO_OPACITY } from "@/lib/qr-backgrounds";
import {
  AppWindow,
  ArrowLeft,
  ArrowRight,
  Check,
  ClipboardCopy,
  CornerDownLeft,
  CircleHelp,
  Download,
  Eye,
  FileText,
  FolderPlus,
  Globe2,
  LayoutTemplate,
  Images,
  List,
  Loader2,
  Lock,
  MonitorSmartphone,
  Palette,
  QrCode,
  RefreshCw,
  Share2,
  ShieldCheck,
  Sparkle,
  TicketPercent,
  UtensilsCrossed,
  UserRound,
  Wifi,
  X,
} from "lucide-react";
import type { QrDesign } from "@qr/qr-core";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ColorPicker } from "@/components/ui/color-picker";
import { CHECKERBOARD, QrCodeRenderer } from "@/components/qr-code-renderer";
import { QrScanPreview } from "@/components/qr-scan-preview";
import { cn } from "@/lib/utils";
import { useOptionalLocale, useOptionalTranslations } from "@/lib/intl-client";
import { dashboardText } from "@/lib/dashboard-copy";
import {
  defaultDownloadSize,
  downloadFormatOptions,
  downloadSizeOptions,
  downloadStyledQr,
  EPS_TRANSPARENCY_NOTICE,
  qrExportErrorMessage,
  TRANSPARENT_BACKGROUND,
  type QrDownloadFormat,
} from "@/lib/qr-renderer";
import { PLANS, type Tier } from "@/lib/plan-copy";
import {
  ContentForm,
  uploadWorkspaceAsset,
  useBrandColors,
} from "./content-forms";
import { DotsSwatch, EyeSwatch, FrameSwatch } from "./design-swatches";
import { buildPreviewContent, type PreviewContent } from "./preview-content";
import { clearQrDraft, readQrDraft, storeQrDraft } from "@/lib/qr-draft";
import { draftWizardState, type WizardDraft } from "./wizard-draft";
import { LinkTools } from "./link-tools";
import { dynamicOptions, optionError, requiresDynamicLink } from "./link-options";
import QrDestinations from "@/components/qr-destinations";
import { suggestQrName } from "./wizard-name";
import {
  buildContentPayload,
  createInitialWizardState,
  DEFAULT_ADVANCED,
  getPreviewQrData,
  validateWizardContent,
  type QrContentType,
  type UploadedAsset,
  type WizardAdvanced,
  type WizardContents,
  type WizardState,
} from "./wizard-model";

type Step = 1 | 2 | 3 | 4;
type PreviewMode = "qr" | "scan";

const STEPS: Array<{ step: Step; label: string; description: string }> = [
  { step: 1, label: "Chọn loại", description: "11 định dạng" },
  { step: 2, label: "Nội dung", description: "Thông tin hiển thị" },
  { step: 3, label: "Thiết kế", description: "Màu, mắt, logo" },
  { step: 4, label: "Xác nhận", description: "Lưu và xuất file" },
];

const RESUME_QR = "/workspaces?resumeQr=1";
const PUBLIC_AUTH_NEXT = encodeURIComponent(RESUME_QR);

const QR_TYPES: Array<{
  id: QrContentType;
  label: string;
  description: string;
  icon: ComponentType<{ className?: string }>;
  static?: boolean;
}> = [
  {
    id: "url",
    label: "Trang web",
    description: "Chuyển hướng đến URL HTTP/HTTPS",
    icon: Globe2,
  },
  {
    id: "pdf",
    label: "PDF",
    description: "Tài liệu kèm trang giới thiệu",
    icon: FileText,
  },
  {
    id: "links",
    label: "Danh sách liên kết",
    description: "Bio link và các kênh social",
    icon: List,
  },
  {
    id: "bio",
    label: "BIO & VCard",
    description: "Chia sẻ thông tin cá nhân",
    icon: UserRound,
  },
  {
    id: "landing",
    label: "Landing page",
    description: "Kéo thả widget và xem trước realtime",
    icon: LayoutTemplate,
  },
  {
    id: "gallery",
    label: "Hình ảnh",
    description: "Bộ sưu tập tối đa 10 ảnh",
    icon: Images,
  },
  {
    id: "menu",
    label: "Thực đơn",
    description: "Nhóm món, giá và giờ mở cửa",
    icon: UtensilsCrossed,
  },
  {
    id: "app",
    label: "Ứng dụng",
    description: "App Store, Google Play, Amazon",
    icon: AppWindow,
  },
  {
    id: "coupon",
    label: "Phiếu giảm giá",
    description: "Mã ưu đãi, hạn dùng và CTA",
    icon: TicketPercent,
  },
  {
    id: "wifi",
    label: "Wi‑Fi",
    description: "WPA, WEP, WPA‑EAP hoặc mở",
    icon: Wifi,
    static: true,
  },
  {
    id: "social",
    label: "Social",
    description: "Bộ ảnh và nhiều mạng xã hội",
    icon: Share2,
  },
];

const QR_TYPE_KEYS: Record<QrContentType, string> = {
  url: "Url",
  pdf: "Pdf",
  links: "Links",
  bio: "Bio",
  landing: "Landing",
  vcard: "Vcard",
  gallery: "Gallery",
  menu: "Menu",
  app: "App",
  coupon: "Coupon",
  wifi: "Wifi",
  social: "Social",
};

function qrTypeCopy(t: (key: string) => string, type: QrContentType, field: "Label" | "Description") {
  return t(`qrType${QR_TYPE_KEYS[type]}${field}`);
}

/**
 * Động vs tĩnh do route quyết định: mode = contentType === "wifi" ? "static" : "dynamic".
 * Cả hai đều dùng được ở gói Free (docs/04_decisions.md, 2026-07-26) — không gắn nhãn Pro ở đây.
 */
const QR_MODE_FACTS: Array<{
  key: "dynamic" | "static";
  badgeKey: string;
  titleKey: string;
  scopeKey: string;
  icon: ComponentType<{ className?: string }>;
  proKeys: string[];
  conKeys: string[];
}> = [
  {
    key: "dynamic",
    badgeKey: "wizardDynamic",
    titleKey: "wizardDynamicTitle",
    scopeKey: "wizardDynamicScope",
    icon: RefreshCw,
    proKeys: ["wizardDynamicPro1", "wizardDynamicPro2", "wizardDynamicPro3"],
    conKeys: ["wizardDynamicCon1"],
  },
  {
    key: "static",
    badgeKey: "wizardStatic",
    titleKey: "wizardStaticTitle",
    scopeKey: "wizardStaticScope",
    icon: Wifi,
    proKeys: ["wizardStaticPro1"],
    conKeys: ["wizardStaticCon1", "wizardStaticCon2"],
  },
];

/** Callout "cái này thuộc gói Pro" — bước 1 (loại QR) và bước 4 (size/định dạng) dùng chung. */
function UpgradeCallout({
  onActivated,
  workspaceId,
  publicMode = false,
  children,
}: {
  workspaceId: string;
  publicMode?: boolean;
  children: ReactNode;
  onActivated?: () => void;
}) {
  const t = useOptionalTranslations("App");
  return (
    <div
      role="status"
      className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4"
    >
      <Lock className="size-4 shrink-0 text-primary" />
      <span className="text-sm">{children}</span>
      {!publicMode && <TrialOffer onActivated={onActivated} />}
      <Link
        href={publicMode ? appHref(`/register?next=${PUBLIC_AUTH_NEXT}`, true) : `/workspaces/${workspaceId}/billing`}
        className={cn(buttonVariants({ size: "sm" }), "ml-auto")}
      >
        {publicMode ? t("wizardRegister") : t("upgradePlan")}
      </Link>
    </div>
  );
}

/** Nhãn gắn lên option ngoài gói. Pro trở lên đã mở hết export nên nhãn cố định "PRO". */
function ProBadge() {
  return (
    <Badge
      variant="outline"
      className="h-4 shrink-0 px-1 text-[8px] leading-none"
    >
      PRO
    </Badge>
  );
}

function QrModeExplainer({
  staticAvailable,
  publicMode = false,
}: {
  staticAvailable: boolean;
  publicMode?: boolean;
}) {
  const t = useOptionalTranslations("App");
  const [open, setOpen] = useState(publicMode);
  return (
    <details
      data-testid="qr-mode-accordion"
      className="mt-8 border-t pt-6"
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary
        className={cn(
          "cursor-pointer text-sm font-semibold",
          publicMode && "list-none [&::-webkit-details-marker]:hidden",
        )}
      >
        <h3 className="inline text-sm font-semibold">{t("wizardModeHeading")}</h3>
      </summary>
      <div className={cn(!publicMode && "pt-3")}>
        <p className="mb-4 mt-1.5 text-xs leading-relaxed text-muted-foreground">
          {t("wizardModeBodyPrefix")} <strong>{t("qrTypeWifiLabel")}</strong> {t("wizardModeBodyMiddle")} {staticAvailable
            ? t("wizardModeBoth")
            : t("wizardModeDynamicOnly")}
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          {QR_MODE_FACTS.map((mode) => {
            const Icon = mode.icon;
            return (
              <div key={mode.key} className="rounded-xl border bg-card p-4">
                <div className="flex items-center gap-2.5">
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-secondary text-foreground">
                    <Icon className="size-4" />
                  </span>
                  <span className="text-sm font-semibold">{t(mode.titleKey)}</span>
                  <Badge variant="outline" className="h-5 px-1.5 text-[9px]">
                    {t(mode.badgeKey)}
                  </Badge>
                  <span className="ml-auto text-[11px] text-muted-foreground">
                    {t(mode.scopeKey)}
                  </span>
                </div>
                <ul className="mt-3 grid gap-1.5">
                  {mode.proKeys.map((key) => (
                    <li key={key} className="flex gap-2 text-xs leading-relaxed">
                      <Check className="mt-0.5 size-3.5 shrink-0 text-success" />
                      <span>{t(key)}</span>
                    </li>
                  ))}
                  {mode.conKeys.map((key) => (
                    <li
                      key={key}
                      className="flex gap-2 text-xs leading-relaxed text-muted-foreground"
                    >
                      <X className="mt-0.5 size-3.5 shrink-0" />
                      <span>{t(key)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </details>
  );
}

const DOT_STYLES: Array<{
  value: NonNullable<QrDesign["dots"]>;
  label: string;
}> = [
  { value: "square", label: "Vuông" },
  { value: "rounded", label: "Bo nhẹ" },
  { value: "dots", label: "Chấm" },
  { value: "classy", label: "Classy" },
  { value: "classy-rounded", label: "Classy tròn" },
  { value: "extra-rounded", label: "Bo tròn" },
  { value: "diamond", label: "Kim cương" },
  { value: "cross", label: "Dấu nhân" },
  { value: "mosaic", label: "Khảm" },
  { value: "plus", label: "Dấu cộng" },
  { value: "star", label: "Ngôi sao" },
  { value: "heart", label: "Trái tim" },
  { value: "sparkle", label: "Lấp lánh" },
  { value: "small-square", label: "Ô vuông nhỏ" },
];

const FRAME_STYLES: Array<{
  value: NonNullable<QrDesign["frame"]>;
  label: string;
}> = [
  { value: "none", label: "Không khung" },
  { value: "caption", label: "Chú thích" },
  { value: "badge", label: "Huy hiệu" },
  { value: "speech", label: "Hội thoại" },
  { value: "banner", label: "Banner" },
  { value: "tote-bag", label: "Túi mua sắm" },
  { value: "ribbon", label: "Ruy băng" },
  { value: "pin-footer", label: "Chân ghim" },
  { value: "phone", label: "Điện thoại" },
  { value: "pointer-caption", label: "Thanh chỉ dẫn" },
  { value: "detached-caption", label: "Thanh rời" },
  { value: "beer-mug", label: "Cốc bia" },
];

const FOREGROUND_COLORS = [
  "#17202a",
  "#1d4ed8",
  "#0f766e",
  "#9a3412",
  "#be123c",
  "#365314",
];
const BACKGROUND_COLORS = [
  "#ffffff",
  "#f8fafc",
  "#fef3c7",
  "#ecfccb",
  "#e0f2fe",
];

interface CreatedQr {
  id: string;
  slug?: string;
  qrData: string;
}

function Stepper({
  step,
  maxStep,
  onSelect,
}: {
  step: Step;
  maxStep: Step;
  onSelect: (step: Step) => void;
}) {
  const t = useOptionalTranslations("App");
  const stepCopy: Record<Step, { label: string; description: string }> = {
    1: { label: t("wizardStepType"), description: t("wizardStepTypeDescription") },
    2: { label: t("wizardStepContent"), description: t("wizardStepContentDescription") },
    3: { label: t("wizardStepDesign"), description: t("wizardStepDesignDescription") },
    4: { label: t("wizardStepConfirm"), description: t("wizardStepConfirmDescription") },
  };
  return (
    <nav aria-label={t("wizardStepsAria")} className="min-w-0 w-full">
      <ol className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {STEPS.map((item) => {
          const active = item.step === step;
          const complete = item.step < step;
          return (
            <li key={item.step}>
              <button
                type="button"
                disabled={item.step > maxStep}
                aria-current={active ? "step" : undefined}
                onClick={() => onSelect(item.step)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition",
                  active && "border-primary bg-primary/7 shadow-sm",
                  !active && complete && "border-primary/25 bg-card",
                  !active &&
                    !complete &&
                    "border-border bg-card/60 text-muted-foreground",
                  "disabled:cursor-not-allowed disabled:opacity-55",
                )}
              >
                <span
                  className={cn(
                    "grid size-8 shrink-0 place-items-center rounded-full border text-xs font-bold",
                    active || complete
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-secondary",
                  )}
                >
                  {complete ? <Check className="size-4" /> : item.step}
                </span>
                <span className="min-w-0">
                  <span id={`wizard-step-${item.step}`} className="block text-sm font-semibold text-foreground">
                    {stepCopy[item.step].label}
                  </span>
                  <span className="block text-pretty text-[11px]">
                    {stepCopy[item.step].description}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function TypeSelector({
  value,
  onChange,
  workspaceId,
  publicMode = false,
  allowedTypes,
  lockedPeek,
  onLockedPeek,
  onTrialType,
}: {
  value: QrContentType;
  onChange: (type: QrContentType) => void;
  workspaceId: string;
  publicMode?: boolean;
  /** Loại QR gói cho phép; "all" = đủ 11 loại mới. VCard cũ vẫn được mở để tương thích dữ liệu. */
  allowedTypes: readonly string[] | "all";
  /** Loại ngoài gói đang được xem thử — state nằm ở wizard vì panel xem trước cũng dùng. */
  lockedPeek: QrContentType | null;
  onLockedPeek: (type: QrContentType) => void;
  onTrialType: (type: QrContentType) => void;
}) {
  const t = useOptionalTranslations("App");
  const trial = useTrialFeature();
  const isLocked = (id: QrContentType) => allowedTypes !== "all" && !allowedTypes.includes(id);
  const peeked = lockedPeek ? QR_TYPES.find((t) => t.id === lockedPeek) : null;

  return (
    <div>
      <div className="mb-5 max-w-2xl">
        <Badge variant="outline" className="mb-3">
          {t("wizardTypeBadge")}
        </Badge>
        <h2 id="qr-type-heading" className="text-2xl font-semibold tracking-tight">
          {t("wizardTypeHeading")}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {t("wizardTypeBody")}
        </p>
      </div>
      <div
        role="group"
        aria-labelledby="qr-type-heading"
        className={cn(
          "grid gap-3 sm:grid-cols-2",
          !publicMode && "min-[360px]:grid-cols-2",
          publicMode ? "xl:grid-cols-3" : "xl:grid-cols-4",
        )}
      >
        {QR_TYPES.map((item) => {
          const Icon = item.icon;
          const selected = value === item.id;
          const locked = isLocked(item.id);
          const offered = locked && trial;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={selected}
              aria-disabled={locked && !offered}
              title={
                offered ? trial.label : locked
                  ? t("wizardLockedType", { type: qrTypeCopy(t, item.id, "Label") })
                  : undefined
              }
              onClick={() => {
                if (offered) return trial.open(() => onTrialType(item.id));
                if (locked) onLockedPeek(item.id);
                else onChange(item.id);
              }}
              className={cn(
                "relative min-h-32 rounded-2xl border p-4 transition duration-200 hover:bg-[color-mix(in_oklab,var(--primary)_7%,transparent)] active:bg-[color-mix(in_oklab,var(--primary)_7%,transparent)]",
                publicMode ? "text-left" : "px-2 text-center",
                locked && !offered
                  ? "border-dashed opacity-60 hover:border-primary/40"
                  : "hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md",
                selected
                  ? "border-primary bg-[color-mix(in_oklab,var(--primary)_7%,transparent)] ring-3 ring-primary/15"
                  : "bg-card",
                locked && lockedPeek === item.id && "border-primary/60 opacity-90",
              )}
            >
              <span
                className={cn(
                  "relative grid size-10 place-items-center rounded-xl",
                  offered ? "mb-2" : "mb-4",
                  !publicMode && "mx-auto",
                  selected
                    ? "bg-primary text-primary-foreground"
                    : "bg-secondary text-foreground",
                )}
              >
                <Icon className="size-5" />
              </span>
              <span
                className={cn(
                  "relative flex flex-wrap items-center gap-1.5 text-sm font-semibold",
                  !publicMode && "justify-center",
                )}
              >
                {qrTypeCopy(t, item.id, "Label")}
                {item.static && (
                  <Badge variant="outline" className="h-5 px-1.5 text-[9px]">
                    {t("wizardStatic")}
                  </Badge>
                )}
                {locked && !offered && (
                  <Badge variant="outline" className="h-5 px-1.5 text-[9px]">
                    {t("wizardPro")}
                  </Badge>
                )}
              </span>
              {offered && <TrialBadge className="mt-1.5" />}
              {publicMode && (
                <span className="relative mt-1.5 block text-xs leading-relaxed text-muted-foreground">
                  {qrTypeCopy(t, item.id, "Description")}
                </span>
              )}
              {selected && (
                <Check className="absolute right-3 top-3 size-4 text-primary" />
              )}
              {locked && !offered && (
                <Lock className="absolute right-3 top-3 size-4 text-muted-foreground" />
              )}
            </button>
          );
        })}
      </div>
      {peeked && (
        <UpgradeCallout workspaceId={workspaceId} publicMode={publicMode} onActivated={() => onTrialType(peeked.id)}>
          <strong>{qrTypeCopy(t, peeked.id, "Label")}</strong> — {qrTypeCopy(t, peeked.id, "Description")}. {t("wizardLocked")}
        </UpgradeCallout>
      )}
      {!publicMode && (
        <QrModeExplainer
          staticAvailable={allowedTypes === "all" || allowedTypes.includes("wifi")}
        />
      )}
    </div>
  );
}

function ColorField({
  label,
  value,
  colors,
  onChange,
  brandColors,
  onSaveBrandColors,
}: {
  label: string;
  value: string;
  colors: string[];
  onChange: (value: string) => void;
  brandColors: string[];
  onSaveBrandColors: (colors: string[]) => void;
}) {
  const locale = useOptionalLocale();
  const tx = (value: string, vars?: Record<string, string | number>) => dashboardText(locale, value, vars);
  return (
    <div className="grid gap-2">
      <Label>{tx(label)}</Label>
      <ColorPicker
        label={tx(label)}
        value={value}
        onChange={onChange}
        recentColors={colors}
        brandColors={brandColors}
        onSaveBrandColors={onSaveBrandColors}
      />
    </div>
  );
}

export function DesignStep({
  workspaceId,
  artwork,
  publicMode = false,
  design,
  designLogo,
  onDesign,
  onLogo,
  compact = false,
  stepLabel,
}: {
  workspaceId: string;
  publicMode?: boolean;
  design: QrDesign;
  artwork: DesignArtwork;
  designLogo?: UploadedAsset;
  onDesign: (patch: Partial<QrDesign>) => void;
  onLogo: (asset?: UploadedAsset) => void;
  compact?: boolean;
  stepLabel?: string;
}) {
  const { brandColors, saveBrandColors } = useBrandColors(workspaceId);
  const id = useId();
  const locale = useOptionalLocale();
  const tx = (value: string, vars?: Record<string, string | number>) => dashboardText(locale, value, vars);
  const t = useOptionalTranslations("App");
  const transparentBackground = design.background === TRANSPARENT_BACKGROUND;
  // Nhớ hex tại lúc bật "nền trong suốt" để tắt đi không làm mất màu đã chọn.
  const [lastBackground, setLastBackground] = useState(
    transparentBackground ? "#ffffff" : design.background,
  );
  const [defaultLogoLoading, setDefaultLogoLoading] = useState<string | null>(null);
  const [defaultLogoError, setDefaultLogoError] = useState("");
  const [designPanel, setDesignPanel] = useState(0);

  async function selectDefaultLogo({ file: name, src }: (typeof LOGO_PRESETS)[number]) {
    artwork.setBusy(true);
    setDefaultLogoLoading(name);
    setDefaultLogoError("");
    try {
      const response = await fetch(src);
      if (!response.ok) throw new Error("default_logo_not_found");
      const file = new File([await response.blob()], name, { type: "image/svg+xml" });
      if (publicMode) {
        // Guests have no workspace to upload to: keep the logo in the draft, like a personal one.
        artwork.setImage("logo", await prepareQrImage(file, "logo", artwork.images.background));
        onLogo({ id: "", name, url: src, mimeType: file.type, sizeBytes: file.size });
        onDesign({ logoFileId: undefined });
      } else {
        const asset = await uploadWorkspaceAsset(workspaceId, file);
        artwork.setImage("logo");
        onLogo(asset);
        onDesign({ logoFileId: asset.id });
      }
    } catch {
      setDefaultLogoError(tx("Không thể tải tệp lên. Vui lòng thử lại."));
    } finally {
      setDefaultLogoLoading(null);
      artwork.setBusy(false);
    }
  }

  return (
    <div className="grid gap-4" data-testid="design-step" data-design-panel={compact ? designPanel : undefined}>
      <div className="mb-1 max-w-2xl">
        <Badge variant="outline" className="mb-3">
          {stepLabel ?? tx("Bước 3 · Thiết kế")}
        </Badge>
        <h2 className="text-2xl font-semibold tracking-tight">
          {tx("Tạo dấu ấn cho mã QR")}
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {tx("Mọi lựa chọn ở đây được lưu và dùng lại nguyên vẹn ở trang chi tiết lẫn file tải xuống.")}
        </p>
      </div>
      {compact && (
        <div className="public-design-tabs" role="group" aria-label={t("wizardStepDesign")}>
          {[t("wizardStepDesign"), tx("Logo"), t("publicStyleTab")].map((label, index) => (
            <button type="button" key={label} aria-pressed={designPanel === index} onClick={() => setDesignPanel(index)}>{label}</button>
          ))}
        </div>
      )}
      <QrBackgroundPicker artwork={artwork} design={design} onDesign={onDesign} />
      {compact && <HomeQrTemplates design={design} onDesign={onDesign} onCustomize={() => setDesignPanel(2)} />}
      <section data-design-section="colors" className="grid gap-5 rounded-xl border bg-card p-4 sm:p-5">
        <div className="flex items-center gap-2">
          <Palette className="size-4 text-primary" />
          <h3 className="text-sm font-semibold">{tx("Màu sắc")}</h3>
        </div>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))] gap-5">
          <ColorField
            label="Màu QR"
            value={design.foreground}
            colors={FOREGROUND_COLORS}
            onChange={(foreground) => onDesign({ foreground })}
            brandColors={brandColors}
            onSaveBrandColors={saveBrandColors}
          />
          {/* ColorPicker chỉ hiểu hex nên khi trong suốt thay bằng tile ô caro tĩnh. */}
          {transparentBackground ? (
            <div className="grid gap-2">
              <Label>{tx("Màu nền")}</Label>
              <div className="flex h-10 items-center gap-2.5 rounded-lg border bg-background px-3 text-sm text-muted-foreground">
                <span
                  aria-hidden
                  className={cn(
                    "size-5 shrink-0 rounded-md border border-black/10",
                    CHECKERBOARD,
                  )}
                />
                {tx("Trong suốt")}
              </div>
            </div>
          ) : (
            <ColorField
              label="Màu nền"
              value={design.background}
              colors={BACKGROUND_COLORS}
              onChange={(background) => onDesign({ background })}
              brandColors={brandColors}
              onSaveBrandColors={saveBrandColors}
            />
          )}
        </div>
        <Switch
          checked={transparentBackground}
          onChange={(enabled) => {
            if (enabled) setLastBackground(design.background);
            onDesign({
              background: enabled ? TRANSPARENT_BACKGROUND : lastBackground,
            });
          }}
          label={tx("Nền trong suốt")}
          description={tx("PNG, SVG và PDF giữ nền trong suốt. JPEG và bản in dùng nền trắng. EPS làm phẳng độ trong suốt trên màu nền đã chọn hoặc nền trắng.")}
        />
        <Switch
          checked={Boolean(design.gradient)}
          onChange={(enabled) =>
            onDesign({
              gradient: enabled
                ? { type: "linear", color: "#0f766e", rotation: 45 }
                : undefined,
            })
          }
          label={tx("Dùng gradient")}
          description={tx("Pha từ màu QR sang màu thứ hai.")}
        />
        {design.gradient && (
          <div className="grid gap-4 rounded-xl border bg-secondary/30 p-4 sm:grid-cols-2">
            <ColorField
              label={tx("Màu gradient")}
              value={design.gradient.color}
              colors={FOREGROUND_COLORS}
              onChange={(color) =>
                onDesign({ gradient: { ...design.gradient!, color } })
              }
              brandColors={brandColors}
              onSaveBrandColors={saveBrandColors}
            />
            <div className="grid gap-3">
              <Label>{tx("Kiểu gradient")}</Label>
              <select
                className="h-8 rounded-lg border bg-background px-2.5 text-sm"
                value={design.gradient.type}
                onChange={(event) =>
                  onDesign({
                    gradient: {
                      ...design.gradient!,
                      type: event.target.value as "linear" | "radial",
                    },
                  })
                }
              >
                <option value="linear">{tx("Tuyến tính")}</option>
                <option value="radial">{tx("Tỏa tròn")}</option>
              </select>
              {design.gradient.type === "linear" && (
                <>
                  <Label htmlFor={`${id}-rotation`} className="tabular-nums">
                    {tx("Góc: {value}°", { value: design.gradient.rotation })}
                  </Label>
                  <input
                    id={`${id}-rotation`}
                    type="range"
                    min="0"
                    max="360"
                    step="15"
                    value={design.gradient.rotation}
                    onChange={(event) =>
                      onDesign({
                        gradient: {
                          ...design.gradient!,
                          rotation: Number(event.target.value),
                        },
                      })
                    }
                  />
                </>
              )}
            </div>
          </div>
        )}
      </section>

      <section data-design-section="patterns" className="grid gap-5 rounded-xl border bg-card p-4 sm:p-5">
        <div>
          <h3 className="text-sm font-semibold">{tx("Pattern và mắt QR")}</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            {tx("Mười bốn pattern, sáu kiểu mắt ngoài và chín kiểu mắt trong.")}
          </p>
        </div>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,110px),1fr))] gap-2">
          {DOT_STYLES.map((style) => (
            <button
              key={style.value}
              type="button"
              aria-pressed={design.dots === style.value}
              onClick={() => onDesign({ dots: style.value })}
              className={cn(
                "flex min-h-24 flex-col items-center justify-center gap-2 rounded-xl border p-3 text-center text-xs font-medium transition duration-200 active:scale-[0.98]",
                design.dots === style.value
                  ? "border-primary bg-primary/7 ring-2 ring-primary/15"
                  : "hover:border-primary/40 hover:bg-foreground/8",
              )}
            >
              <DotsSwatch
                style={style.value}
                foreground={design.foreground}
                background={design.background}
                className="ring-1 ring-foreground/10"
              />
              {tx(style.label)}
            </button>
          ))}
        </div>
        <div className="grid gap-4">
          <div className="grid gap-2">
            <Label>{tx("Mắt ngoài")}</Label>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(40px,1fr))] gap-2">
              {(["square", "rounded", "classy", "classy-rounded", "dot", "extra-rounded"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-label={`${tx("Mắt ngoài")} ${value}`}
                  aria-pressed={design.cornerSquare === value}
                  onClick={() => onDesign({ cornerSquare: value })}
                  className={cn(
                    "grid h-14 place-items-center rounded-xl border transition duration-200 active:scale-[0.98]",
                    design.cornerSquare === value
                      ? "border-primary bg-primary/7 ring-2 ring-primary/15"
                      : "hover:border-primary/40 hover:bg-foreground/8",
                  )}
                >
                  <EyeSwatch
                    cornerSquare={value}
                    cornerDot={design.cornerDot ?? "square"}
                    foreground={design.foreground}
                    background={design.background}
                    className="ring-1 ring-foreground/10"
                  />
                </button>
              ))}
            </div>
          </div>
          <div className="grid gap-2">
            <Label>{tx("Mắt trong")}</Label>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(40px,1fr))] gap-2">
              {(["square", "dot", "star", "diamond", "cross", "flower", "plus", "club", "heart"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-label={`${tx("Mắt trong")} ${value}`}
                  aria-pressed={design.cornerDot === value}
                  onClick={() => onDesign({ cornerDot: value })}
                  className={cn(
                    "grid h-14 place-items-center rounded-xl border transition duration-200 active:scale-[0.98]",
                    design.cornerDot === value
                      ? "border-primary bg-primary/7 ring-2 ring-primary/15"
                      : "hover:border-primary/40 hover:bg-foreground/8",
                  )}
                >
                  <EyeSwatch
                    cornerSquare={design.cornerSquare ?? "square"}
                    cornerDot={value}
                    foreground={design.foreground}
                    background={design.background}
                    className="ring-1 ring-foreground/10"
                  />
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section data-design-section="logo" className="grid gap-4 rounded-xl border bg-card p-4 sm:p-5">
        <h3 className="text-sm font-semibold">{tx("Logo")}</h3>
        <div className="grid gap-4">
          <div className="@container grid content-start gap-2">
            <Label id={`${id}-logo-presets`}>{t("qrSuggestedLogos")}</Label>
            <div role="group" aria-labelledby={`${id}-logo-presets`} data-testid="default-logo-options" className="grid grid-cols-5 gap-2">
              {LOGO_PRESETS.map((preset) => {
                const selected = designLogo?.name === preset.file;
                return (
                  <button
                    key={preset.file}
                    type="button"
                    title={preset.name}
                    aria-label={preset.name}
                    aria-pressed={selected}
                    aria-busy={defaultLogoLoading === preset.file}
                    disabled={artwork.busy}
                    onClick={() => void selectDefaultLogo(preset)}
                    className={cn(
                      "grid min-h-12 min-w-0 place-items-center gap-1 rounded-lg border bg-background px-1 py-2 text-center text-[11px] font-medium transition active:scale-[0.98] @md:min-h-20",
                      selected
                        ? "border-primary bg-primary/7 ring-2 ring-primary/15"
                        : "hover:border-primary/40 hover:bg-foreground/8",
                    )}
                  >
                    {defaultLogoLoading === preset.file ? (
                      <Loader2 className="size-8 animate-spin text-primary" />
                    ) : (
                      <Image src={preset.src} alt="" width={32} height={32} unoptimized className="size-8 object-contain dark:rounded-lg dark:bg-white dark:p-0.5" />
                    )}
                    <span className="hidden @md:block">{preset.name}</span>
                  </button>
                );
              })}
            </div>
            {defaultLogoError && (
              <p role="alert" className="text-xs text-destructive">
                {defaultLogoError}
              </p>
            )}
          </div>
          <QrArtworkInput kind="logo" artwork={artwork} savedUrl={designLogo?.url} disabled={!!defaultLogoLoading}
            onChange={() => {
              setDefaultLogoError("");
              onLogo(undefined);
              onDesign({ logoFileId: undefined });
            }}
          />
        </div>
        {(designLogo || artwork.images.logo) && (
          <div className="grid gap-2">
            <Label htmlFor={`${id}-logo-size`} className="tabular-nums">
              {tx("Kích thước logo: {percent}%", { percent: Math.round((design.logoSize ?? 0.22) * 100) })}
            </Label>
            <input
              id={`${id}-logo-size`}
              type="range"
              min="10"
              max="40"
              value={(design.logoSize ?? 0.22) * 100}
              onChange={(event) =>
                onDesign({ logoSize: Number(event.target.value) / 100 })
              }
            />
          </div>
        )}
      </section>

      <section data-design-section="frame" className="grid gap-4 rounded-xl border bg-card p-4 sm:p-5">
        <div>
          <h3 className="text-sm font-semibold">{tx("Khung CTA")}</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            {tx("Các mẫu khung được ghép trực tiếp vào SVG xuất file.")}
          </p>
        </div>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,88px),1fr))] gap-2">
          {FRAME_STYLES.map((frame) => (
            <button
              key={frame.value}
              type="button"
              data-frame-option={frame.value}
              aria-pressed={design.frame === frame.value}
              onClick={() => onDesign({ frame: frame.value })}
              className={cn(
                "grid min-h-24 place-items-center gap-1.5 rounded-xl border p-2 text-[11px] font-medium transition duration-200 active:scale-[0.98]",
                design.frame === frame.value
                  ? "border-primary bg-primary/7 ring-2 ring-primary/15"
                  : "hover:border-primary/40 hover:bg-foreground/8",
              )}
            >
              <FrameSwatch
                frame={frame.value}
                dots={design.dots ?? "square"}
                foreground={design.foreground}
                background={design.background}
              />
              {tx(frame.label)}
            </button>
          ))}
        </div>
        {design.frame !== "none" && (
          <div className="grid gap-2">
            <Label>{tx("Nội dung CTA")}</Label>
            <Input
              maxLength={40}
              value={design.frameText ?? ""}
              onChange={(event) => onDesign({ frameText: event.target.value })}
            />
          </div>
        )}
        <div className="grid gap-2">
          <Label htmlFor={`${id}-margin`} className="tabular-nums">{tx("Lề an toàn: {value}", { value: design.margin ?? 8 })}</Label>
          <input
            id={`${id}-margin`}
            type="range"
            min="0"
            max="20"
            value={design.margin ?? 8}
            onChange={(event) =>
              onDesign({ margin: Number(event.target.value) })
            }
          />
        </div>
      </section>
    </div>
  );
}

function ConfirmStep({
  state,
  folders,
  newFolderName,
  creatingFolder,
  submitting,
  created,
  exportSize,
  downloadLoading,
  workspaceId,
  tier,
  publicMode = false,
  onState,
  onAdvanced,
  onNewFolderName,
  onCreateFolder,
  onExportSize,
  onDownload,
  onOpenCreatedModal,
  errors,
}: {
  state: WizardState;
  folders: Array<{ id: string; name: string }>;
  newFolderName: string;
  creatingFolder: boolean;
  submitting: boolean;
  created: CreatedQr | null;
  exportSize: number;
  downloadLoading: QrDownloadFormat | null;
  workspaceId: string;
  tier: Tier;
  publicMode?: boolean;
  onState: (patch: Partial<WizardState>) => void;
  onAdvanced: (patch: Partial<WizardAdvanced>) => void;
  onNewFolderName: (name: string) => void;
  onCreateFolder: () => void;
  onExportSize: (size: number) => void;
  onDownload: (format: QrDownloadFormat) => void;
  onOpenCreatedModal?: () => void;
  errors: string[];
}) {
  const id = useId();
  const locale = useOptionalLocale();
  const t = useOptionalTranslations("App");
  const tx = (value: string, vars?: Record<string, string | number>) => dashboardText(locale, value, vars);
  const dynamic = state.type !== "wifi";
  const nameError = !state.name.trim() && errors.includes(tx("Nhập tên mã QR."))
    ? tx("Nhập tên mã QR.") : undefined;
  return (
    <div className="grid gap-4" data-testid="confirm-step">
      <div className="mb-1 max-w-2xl">
        <Badge variant="outline" className="mb-3">
          {tx("Bước 4 · Xác nhận")}
        </Badge>
        <h2 className="text-2xl font-semibold tracking-tight">
          {tx("Sẵn sàng tạo mã QR")}
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {tx("Kiểm tra tên, thư mục và tuỳ chọn vận hành. Sau khi lưu, bạn có thể tải ảnh, vector, PDF hoặc in trực tiếp.")}
        </p>
      </div>
      {created && (
        <section
          className="overflow-hidden rounded-2xl border border-success/30 bg-success/8 p-5"
          data-testid="created-qr-success"
        >
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-success text-white">
              <Check />
            </span>
            <div>
              <h3 className="font-semibold">{tx("Mã QR đã được tạo")}</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                {tx("Thiết kế và nội dung đã lưu đồng bộ. Bạn có thể tải file hoặc mở trang chi tiết.")}
              </p>
            </div>
          </div>
          {!publicMode && onOpenCreatedModal && (
            <Button
              type="button"
              variant="outline"
              className="mt-4 w-full justify-center"
              onClick={onOpenCreatedModal}
            >
              <Download /> {tx("Xuất file")}
            </Button>
          )}
        </section>
      )}
      <fieldset
        disabled={submitting || Boolean(created)}
        className="grid gap-4 disabled:opacity-70"
      >
        <section className="grid gap-4 rounded-xl border bg-card p-4 sm:p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor={`${id}-name`}>
                {tx("Tên mã QR")} <span className="text-destructive">*</span>
              </Label>
              <Input
                id={`${id}-name`}
                aria-required="true"
                aria-invalid={Boolean(nameError)}
                aria-describedby={nameError ? `${id}-name-error` : undefined}
                value={state.name}
                placeholder={qrTypeCopy(t, state.type, "Label")}
                onChange={(event) => onState({ name: event.target.value })}
              />
              {nameError && <p id={`${id}-name-error`} className="text-xs text-destructive">{nameError}</p>}
            </div>
            {!publicMode && <div className="grid gap-2">
                <Label htmlFor={`${id}-folder`}>{tx("Thư mục")}</Label>
                <select
                  id={`${id}-folder`}
                  className="h-8 rounded-lg border bg-background px-2.5 text-sm"
                  value={state.advanced.folderId}
                  onChange={(event) =>
                    onAdvanced({ folderId: event.target.value })
                  }
                >
                  <option value="">{tx("Không có thư mục")}</option>
                  {folders.map((folder) => (
                    <option key={folder.id} value={folder.id}>
                      {folder.name}
                    </option>
                  ))}
                </select>
              </div>}
          </div>
          {!publicMode && <div className="grid gap-2">
              <Label htmlFor={`${id}-new-folder`}>{tx("Tạo thư mục mới")}</Label>
              <div className="flex gap-2">
                <Input
                  id={`${id}-new-folder`}
                  placeholder={tx("Tên thư mục")}
                  value={newFolderName}
                  onChange={(event) => onNewFolderName(event.target.value)}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={onCreateFolder}
                  disabled={!newFolderName.trim() || creatingFolder}
                >
                  {creatingFolder ? (
                    <Loader2 className="animate-spin" />
                  ) : (
                    <FolderPlus />
                  )}{" "}
                  {tx("Tạo")}
                </Button>
              </div>
            </div>}
          <div className="grid gap-2">
            <Label htmlFor={`${id}-tags`}>{tx("Tags")}</Label>
            <Input
              id={`${id}-tags`}
              placeholder={tx("campaign, summer (phân cách bằng dấu phẩy)")}
              value={state.advanced.tags}
              onChange={(event) => onAdvanced({ tags: event.target.value })}
            />
          </div>
        </section>
        {dynamic && (
          <section className="grid gap-5 rounded-xl border bg-card p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <ShieldCheck className="size-4 text-primary" />
              <h3 className="text-sm font-semibold">{tx("Tuỳ chọn QR động")}</h3>
            </div>
            <Switch
              checked={state.advanced.passwordEnabled}
              onChange={(passwordEnabled) => onAdvanced({ passwordEnabled, password: "" })}
              label={tx("Bảo vệ bằng mật khẩu")}
              description={tx("Yêu cầu mật khẩu trước khi chuyển đến trang đích.")}
            />
            {state.advanced.passwordEnabled && (
              <Input
                type="password"
                autoComplete="new-password"
                maxLength={200}
                aria-label={tx("Mật khẩu truy cập")}
                placeholder={tx("Mật khẩu truy cập")}
                value={state.advanced.password}
                onChange={(event) =>
                  onAdvanced({ password: event.target.value })
                }
              />
            )}
            {state.advanced.passwordEnabled && !state.advanced.password && (
              <p className="text-xs text-muted-foreground">
                {locale === "vi" ? "Mật khẩu không được lưu trong bản nháp. Nhập mật khẩu trước khi tạo mã." : "Passwords are excluded from drafts. Enter a password before creating the code."}
              </p>
            )}
            {state.type === "url" && (
              <div className="grid gap-2">
                <Label htmlFor={`${id}-start`}>{locale === "vi" ? "Bắt đầu lúc" : "Starts at"}</Label>
                <Input id={`${id}-start`} type="datetime-local" value={state.advanced.startsAt}
                  onChange={(event) => onAdvanced({ startsAt: event.target.value })} />
              </div>
            )}
            <Switch
              checked={state.advanced.expiryEnabled}
              onChange={(expiryEnabled) => onAdvanced({ expiryEnabled })}
              label={tx("Ngày hết hạn")}
              description={locale === "vi" ? "Dừng QR vào giờ địa phương đã chọn." : "Stop scans at the selected local time."}
            />
            {state.advanced.expiryEnabled && (
              <Input
                type="datetime-local"
                aria-label={tx("Ngày hết hạn")}
                value={state.advanced.expiresAt}
                onChange={(event) =>
                  onAdvanced({ expiresAt: event.target.value })
                }
              />
            )}
            <Switch
              checked={state.advanced.scanLimitEnabled}
              onChange={(scanLimitEnabled) => onAdvanced({ scanLimitEnabled })}
              label={tx("Giới hạn lượt quét")}
              description={tx("Dừng QR khi đạt ngưỡng.")}
            />
            {state.advanced.scanLimitEnabled && (
              <Input
                type="number"
                aria-label={tx("Giới hạn lượt quét")}
                min="1"
                value={state.advanced.scanLimit}
                onChange={(event) =>
                  onAdvanced({ scanLimit: Number(event.target.value) })
                }
              />
            )}
            <div className="grid gap-2">
              <Label htmlFor={`${id}-fallback`}>{tx("URL dự phòng")}</Label>
              <Input
                id={`${id}-fallback`}
                type="url"
                placeholder="https://..."
                maxLength={2000}
                value={state.advanced.fallbackUrl}
                onChange={(event) =>
                  onAdvanced({ fallbackUrl: event.target.value })
                }
              />
            </div>
            {state.type === "url" && (
              <details open={state.advanced.rules.length > 0} className="min-w-0 rounded-lg border p-3">
                <summary className="cursor-pointer text-sm font-semibold">{tx("Đích đến")} ({state.advanced.rules.length})</summary>
                <div className="mt-3">
                  <QrDestinations rules={state.advanced.rules} defaultUrl={state.contents.url.url} vi={locale === "vi"}
                    onChange={(rules) => onAdvanced({ rules })} />
                </div>
              </details>
            )}
          </section>
        )}
      </fieldset>
      {publicMode && (
        <ExportSection
          created={created}
          exportSize={exportSize}
          downloadLoading={downloadLoading}
          workspaceId={workspaceId}
          tier={tier}
          publicMode={publicMode}
          onExportSize={onExportSize}
          onDownload={onDownload}
        />
      )}
    </div>
  );
}

function ExportSection({
  created,
  exportSize,
  downloadLoading,
  workspaceId,
  tier,
  publicMode = false,
  onExportSize,
  onDownload,
}: {
  created: CreatedQr | null;
  exportSize: number;
  downloadLoading: QrDownloadFormat | null;
  workspaceId: string;
  tier: Tier;
  publicMode?: boolean;
  onExportSize: (size: number) => void;
  onDownload: (format: QrDownloadFormat) => void;
}) {
  const locale = useOptionalLocale();
  const tx = (value: string, vars?: Record<string, string | number>) => dashboardText(locale, value, vars);
  const trial = useTrialFeature();
  const trialDownload = useTrialDownload(onDownload);
  const exportFormats = downloadFormatOptions(tier);
  const exportSizes = downloadSizeOptions(tier);
  const exportLimited =
    exportFormats.some((f) => f.locked) || exportSizes.some((s) => s.locked);
  const [lockedPeek, setLockedPeek] = useState<string | null>(null);

  return (
    <section className="grid gap-4 rounded-xl border bg-card p-4 sm:p-5" data-testid="qr-export-section">
      <div>
        <h3 className="text-sm font-semibold">{tx("Xuất file")}</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          {created
            ? tx("File dùng đúng QR data và design vừa lưu.")
            : tx("Các nút tải sẽ mở sau khi QR được tạo.")}
        </p>
      </div>

      <div className="grid gap-2">
        <p className="text-xs font-medium text-muted-foreground">
          {tx("Kích thước")}
        </p>
        <div
          role="group"
          aria-label={tx("Kích thước tải xuống")}
          className="grid grid-cols-2 gap-2 sm:grid-cols-4"
        >
          {exportSizes.map((option) => {
            const selected = !option.locked && exportSize === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={selected}
                aria-disabled={option.locked && !trial}
                onClick={() => {
                  if (option.locked && trial) return trial.open(() => onExportSize(option.value));
                  if (option.locked)
                    return setLockedPeek(`${tx("Kích thước")} ${option.label}`);
                  setLockedPeek(null);
                  onExportSize(option.value);
                }}
                className={cn(
                  "flex h-9 items-center justify-center gap-1.5 rounded-lg border text-xs font-medium transition",
                  trial && "h-auto min-h-10",
                  option.locked && trial && "flex-col gap-1 py-1.5",
                  option.locked && !trial
                    ? "cursor-not-allowed border-dashed text-muted-foreground opacity-60 hover:border-primary/40"
                    : "hover:border-ring hover:text-foreground",
                  selected
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-card text-muted-foreground",
                )}
              >
                {option.locked && !trial && <Lock className="size-3" />}
                {option.label}
                {option.locked && (trial ? <TrialBadge /> : <ProBadge />)}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-2">
        <p className="text-xs font-medium text-muted-foreground">{tx("Định dạng")}</p>
        <div
          role="group"
          aria-label={tx("Định dạng tải xuống")}
          className="grid grid-cols-3 gap-2"
        >
          {exportFormats.map((format) => (
            <Button
              key={format.value}
              type="button"
              variant="outline"
              className={cn(
                "justify-center gap-1.5",
                trial && "h-auto min-h-10",
                format.locked && trial && "flex-col gap-1 px-1 py-1.5",
                format.locked && !trial &&
                  "cursor-not-allowed border-dashed text-muted-foreground opacity-60",
              )}
              aria-disabled={format.locked && !trial}
              // Option bị khoá vẫn bấm được để hiện lý do; chỉ option hợp lệ mới bị chặn bởi trạng thái tải.
              disabled={!format.locked && (!created || downloadLoading !== null)}
              onClick={() => {
                if (format.locked && trial) return created ? trialDownload(format.value) : trial.open();
                if (format.locked)
                  return setLockedPeek(`${tx("Định dạng")} ${format.label}`);
                setLockedPeek(null);
                onDownload(format.value);
              }}
            >
              {format.locked && !trial && <Lock className="size-3.5" />}
              {!format.locked && (downloadLoading === format.value ? <Loader2 className="animate-spin" /> : <Download />)}
              {format.label}
              {format.locked && (trial ? <TrialBadge /> : <ProBadge />)}
            </Button>
          ))}
        </div>
      </div>

      {exportLimited && (
        <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          <Lock className="size-3.5 shrink-0" />
          {tx("Gói {plan} xuất được", { plan: PLANS[tier].name })}{" "}
          {exportFormats
            .filter((f) => !f.locked)
            .map((f) => f.label)
            .join(" / ")}{" "}
          {tx("tối đa {size}px. Các lựa chọn còn lại cần gói Pro trở lên.", { size: PLANS[tier].exportMaxSize })}
        </p>
      )}
      {lockedPeek && (
        <UpgradeCallout workspaceId={workspaceId} publicMode={publicMode}>
          <strong>{lockedPeek}</strong> {tx("chỉ có ở gói Pro trở lên. Gói {plan} xuất tối đa {size}px.", { plan: PLANS[tier].name, size: PLANS[tier].exportMaxSize })}
        </UpgradeCallout>
      )}
      {created && (
        <Link
          className={cn(buttonVariants(), "justify-center")}
          href={`/workspaces/${workspaceId}/qr/${created.id}`}
        >
          {tx("Mở trang chi tiết")} <ArrowRight />
        </Link>
      )}
    </section>
  );
}

function CreatedQrModal({
  created,
  exportSize,
  downloadLoading,
  workspaceId,
  tier,
  errors,
  exportNotice,
  onExportSize,
  onDownload,
  onClose,
}: {
  created: CreatedQr;
  exportSize: number;
  downloadLoading: QrDownloadFormat | null;
  workspaceId: string;
  tier: Tier;
  errors: string[];
  exportNotice?: string;
  onExportSize: (size: number) => void;
  onDownload: (format: QrDownloadFormat) => void;
  onClose: () => void;
}) {
  const t = useOptionalTranslations("App");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    closeButtonRef.current?.focus();
  }, []);

  function close() {
    dialogRef.current?.close();
  }

  function closeOnBackdrop(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) close();
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="qr-created-title"
      aria-describedby="qr-created-description"
      aria-modal="true"
      data-testid="qr-created-modal"
      onClose={onClose}
      onClick={closeOnBackdrop}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-3xl overflow-hidden rounded-2xl border bg-background p-0 text-foreground shadow-2xl backdrop:bg-black/45"
    >
      <div className="flex max-h-[calc(100dvh-2rem)] flex-col">
        <header className="flex shrink-0 items-start justify-between gap-3 border-b p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-success text-white">
              <Check />
            </span>
            <div>
              <h2 id="qr-created-title" className="text-lg font-semibold">
                {t("wizardCreatedTitle")}
              </h2>
              <p id="qr-created-description" className="mt-1 text-sm text-muted-foreground">
                {t("wizardCreatedBody")}
              </p>
            </div>
          </div>
          <Button
            ref={closeButtonRef}
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t("wizardClose")}
            onClick={close}
          >
            <X />
          </Button>
        </header>

        <div className="min-h-0 overflow-y-auto p-4 sm:p-5">
          {errors.length > 0 && (
            <div
              role="alert"
              data-testid="qr-export-errors"
              className="mb-4 rounded-xl border border-destructive/30 bg-destructive/8 p-3 text-sm text-destructive"
            >
              {errors.map((error) => (
                <p key={error}>{error}</p>
              ))}
            </div>
          )}
          {exportNotice && <p role="status" data-testid="qr-export-notice" className="mb-4 text-sm text-muted-foreground">{exportNotice}</p>}
          <ExportSection
            created={created}
            exportSize={exportSize}
            downloadLoading={downloadLoading}
            workspaceId={workspaceId}
            tier={tier}
            onExportSize={onExportSize}
            onDownload={onDownload}
          />
        </div>
      </div>
    </dialog>
  );
}

function PreviewPanel({
  type,
  name,
  data,
  design,
  logoUrl,
  backgroundUrl,
  created,
  mode,
  scanPreview,
  locked,
  onMode,
  locale,
  compact = false,
  imageMode = false,
  backgroundImage,
  imageOpacity = DEFAULT_PHOTO_OPACITY,
  artPreview,
}: {
  type: QrContentType;
  name: string;
  data: string;
  design: QrDesign;
  logoUrl?: string;
  backgroundUrl?: string;
  created: boolean;
  mode: PreviewMode;
  scanPreview: PreviewContent;
  /** Đang xem thử loại QR ngoài gói — nội dung chỉ để tham khảo, chưa chọn được. */
  locked?: boolean;
  onMode: (mode: PreviewMode) => void;
  locale: string;
  compact?: boolean;
  imageMode?: boolean;
  backgroundImage?: string;
  imageOpacity?: number;
  artPreview?: ReactNode;
}) {
  const [copied, setCopied] = useState(false);
  const t = useOptionalTranslations("App");
  const previewDesign = useMemo(() => imageMode ? { ...design, background: TRANSPARENT_BACKGROUND } : design, [design, imageMode]);

  async function copyData() {
    try {
      await navigator.clipboard.writeText(data);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  function movePreviewTab(
    event: KeyboardEvent<HTMLButtonElement>,
    current: PreviewMode,
  ) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const next =
      event.key === "Home"
        ? "qr"
        : event.key === "End"
          ? "scan"
          : current === "qr"
            ? "scan"
            : "qr";
    onMode(next);
    event.currentTarget.parentElement
      ?.querySelector<HTMLButtonElement>(`[data-preview-mode="${next}"]`)
      ?.focus();
  }

  const tabs: Array<{
    value: PreviewMode;
    label: string;
    icon: ComponentType<{ className?: string }>;
  }> = [
    { value: "qr", label: t("wizardQrPreview"), icon: QrCode },
    { value: "scan", label: t("wizardScanPreview"), icon: MonitorSmartphone },
  ];

  return (
    <Card className="relative gap-0 overflow-hidden">
      {/* Lưới điểm nhắc lại module của mã QR — thay cho glow gradient chung chung. */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(color-mix(in_oklab,var(--foreground)_10%,transparent)_1px,transparent_1px)] bg-size-[14px_14px] opacity-70"
      />
      <CardContent className="relative flex flex-col p-5">
        {!compact && <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              {t("wizardPreviewLive")}
            </p>
            <p className="mt-1 truncate font-heading text-[15px] font-semibold tracking-tight">
              {name || qrTypeCopy(t, type, "Label")}
            </p>
          </div>
          <span className="shrink-0 rounded-md bg-secondary px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-secondary-foreground">
            {type === "wifi" ? t("wizardStatic") : t("wizardDynamic")}
          </span>
        </div>}

        {locked && (
          <p className="mt-3 flex items-center gap-1.5 rounded-lg bg-primary/8 px-2.5 py-1.5 text-[11px] font-medium text-foreground/80">
            <Lock className="size-3.5 shrink-0 text-primary" />
            {t("wizardLockedType", { type: qrTypeCopy(t, type, "Label") })}
          </p>
        )}

        <div
          role="tablist"
          aria-label={t("wizardPreviewMode")}
          data-mode={mode}
          className={cn("mt-4 grid grid-cols-2 gap-1 rounded-xl bg-secondary/50 p-1", compact ? "public-preview-tabs" : styles.modes)}
        >
          {tabs.map((tab) => {
            const TabIcon = tab.icon;
            const selected = mode === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                id={`preview-tab-${tab.value}`}
                aria-controls={`preview-panel-${tab.value}`}
                aria-selected={selected}
                tabIndex={selected ? 0 : -1}
                data-preview-mode={tab.value}
                onClick={() => onMode(tab.value)}
                onKeyDown={(event) => movePreviewTab(event, tab.value)}
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition duration-200 active:scale-[0.98]",
                  // Nền primary nhạt thay vì bg-background: dark mode bg-background
                  // tối hơn cả thanh chứa nên tab đang chọn trông như bị tắt.
                  selected ? "text-foreground" : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground",
                  selected && compact && "bg-primary/15 ring-1 ring-primary/30",
                )}
              >
                <TabIcon className="size-3.5" /> <span className={compact ? "sr-only" : undefined}>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {mode === "qr" ? (
          <div
            role="tabpanel"
            id="preview-panel-qr"
            aria-labelledby="preview-tab-qr"
            className="mt-4"
          >
            {/* Nền tile lấy đúng màu nền người dùng chọn: thấy được tương phản thật.
                Khi trong suốt phải bỏ hẳn inline style — shorthand `background`
                sẽ reset background-image và xoá ô caro của QrCodeRenderer. */}
            {artPreview ?? <div
              className={cn("grid place-items-center rounded-2xl p-5 shadow-md ring-1 ring-foreground/10", imageMode && "public-image-qr")}
              style={
                design.backgroundTemplate || design.backgroundFileId || backgroundUrl ? { padding: 0, overflow: "hidden" }
                : imageMode && backgroundImage ? {
                  backgroundColor: "#fff",
                  backgroundImage: `linear-gradient(rgb(255 255 255 / ${100 - imageOpacity}%) 0 100%), url(${JSON.stringify(backgroundImage)})`,
                  backgroundSize: "cover", backgroundPosition: "center",
                } : design.background === TRANSPARENT_BACKGROUND
                  ? undefined
                  : { background: design.background }
              }
            >
              {imageMode && !backgroundImage ? <div className={cn("aspect-square w-full rounded-xl", CHECKERBOARD)} role="img" aria-label={t("publicImageBackground")} /> : <QrCodeRenderer
                data={data}
                design={previewDesign}
                logoUrl={logoUrl}
                backgroundUrl={backgroundUrl}
                size={compact ? "auto" : 300}
                className={compact ? "w-full" : "max-w-62"}
              />}
            </div>}
            {!compact && <div className="mt-3 flex items-start gap-2 rounded-xl bg-secondary/50 px-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
                  <Eye className="size-3.5 text-primary" />
                  {created ? t("wizardQrDataSaved") : t("wizardPreviewDraft")}
                </p>
                <p className="mono mt-1 truncate text-[11px] text-foreground/75" title={data}>
                  {data}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={t("wizardCopyQrData")}
                onClick={() => void copyData()}
              >
                {copied ? (
                  <Check className="text-success" />
                ) : (
                  <ClipboardCopy />
                )}
              </Button>
            </div>}
            <p aria-live="polite" className="sr-only">
              {copied ? t("wizardQrDataCopied") : ""}
            </p>
          </div>
        ) : (
          <div
            role="tabpanel"
            id="preview-panel-scan"
            aria-labelledby="preview-tab-scan"
            className="mt-4"
          >
            {scanPreview.hasSamples && (
              <p
                data-testid="preview-sample-badge"
                className="mb-3 flex items-center gap-1.5 rounded-lg bg-warning/12 px-2.5 py-1.5 text-[11px] font-medium text-foreground/80"
              >
                <Sparkle className="size-3.5 shrink-0 text-warning" />
                {t("wizardSampleData")}
              </p>
            )}
            <QrScanPreview
              type={type}
              content={scanPreview.content}
              assetUrls={scanPreview.assetUrls}
              design={design}
              locale={locale}
              data={data}
              label={qrTypeCopy(t, type, "Label")}
            />
          </div>
        )}
        {!compact && <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
          {mode === "qr" ? t("wizardQrFileHint") : t("wizardScanHint")}
        </p>}
      </CardContent>
    </Card>
  );
}

export default function QrWizard({
  workspaceId,
  tier = "free",
  publicMode = false,
  signedIn = false,
  signInPrompt,
  initialType,
  inlinePublic = false,
  resumeQr = false,
  guestTrialLabel,
}: {
  workspaceId: string;
  tier?: Tier;
  publicMode?: boolean;
  signedIn?: boolean;
  signInPrompt?: { visible: boolean; setVisible: (show: boolean) => void };
  initialType?: QrContentType;
  inlinePublic?: boolean;
  resumeQr?: boolean;
  guestTrialLabel?: string;
}) {
  const locale = useOptionalLocale();
  const t = useOptionalTranslations("App");
  const limits = PLANS[tier];
  const router = useRouter();
  const allowed = limits.qrContentTypes;
  const trial = useTrialFeature();
  // Keep the homepage draft visible. Workspace access is checked before restoring it.
  const draftTypes = publicMode && !inlinePublic ? allowed : "all";
  const canStart = initialType && (allowed === "all" || allowed.includes(initialType));
  const [step, setStep] = useState<Step>(canStart ? 2 : 1);
  const [maxStep, setMaxStep] = useState<Step>(step);
  const [form, setForm] = useState(() => {
    const initial = createInitialWizardState();
    if (canStart) {
      initial.type = initialType;
      if (initialType === "url") initial.contents.url.url = "";
    }
    if (publicMode && inlinePublic) {
      initial.contents.url.url = "";
      initial.design = { ...initial.design, ...CLASSIC_QR_STYLE };
    }
    return initial;
  });
  const [customNames, setCustomNames] = useState<Partial<Record<QrContentType, string>>>({});
  const suggestedName = publicMode && inlinePublic
    ? suggestQrName(form.type, form.contents) || qrTypeCopy(t, form.type, "Label")
    : "";
  const state = publicMode && inlinePublic
    ? {
        ...form,
        name: customNames[form.type] ?? suggestedName,
        // URL controls are hidden for other public content types.
        advanced: form.type === "url" ? form.advanced : DEFAULT_ADVANCED,
      }
    : form;
  const [designLogo, setDesignLogo] = useState<UploadedAsset>();
  const artwork = useDesignArtwork(workspaceId);
  const resetArtwork = artwork.reset;
  const hasPersonalImage = !!(artwork.images.background || artwork.images.logo);
  const logoUrl = artwork.images.logo ?? designLogo?.url;
  const [folders, setFolders] = useState<Array<{ id: string; name: string }>>(
    [],
  );
  const [newFolderName, setNewFolderName] = useState("");
  const [creatingFolder, setCreatingFolder] = useState(false);
  const lockedEntry = initialType && !canStart ? initialType : null;
  const [previewOpen, setPreviewOpen] = useState(Boolean(lockedEntry) || (publicMode && inlinePublic));
  const [previewMode, setPreviewMode] = useState<PreviewMode>(lockedEntry ? "scan" : "qr");
  const [peek, setLockedPeek] = useState<QrContentType | null>(lockedEntry);
  const lockedPeek = peek && allowed !== "all" && !allowed.includes(peek) ? peek : null;
  const [appOrigin, setAppOrigin] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const wizardRef = useRef<HTMLDivElement>(null);
  const stepPanel = useRef<HTMLElement>(null);
  const previewDialog = useRef<HTMLDialogElement>(null);
  const [direction, setDirection] = useState<"next" | "back">();

  const toolStarted = useRef(false);
  const saving = useRef(false);
  const errorRef = useRef<HTMLDivElement>(null);
  const [exportNotice, setExportNotice] = useState<string>();
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState<CreatedQr | null>(null);
  const [createdModalOpen, setCreatedModalOpen] = useState(false);
  const [exportSize, setExportSize] = useState(() => defaultDownloadSize(tier));
  const [downloadLoading, setDownloadLoading] =
    useState<QrDownloadFormat | null>(null);
  const [pendingDraft, setPendingDraft] = useState<WizardDraft | null>(null);
  const [draftExpired, setDraftExpired] = useState(false);
  const draftNeedsPro = !publicMode && pendingDraft && allowed !== "all" && !allowed.includes(pendingDraft.type);
  const authRequired = signInPrompt?.visible ?? false;
  const setAuthRequired = (visible: boolean) => signInPrompt?.setVisible(visible);
  const saveLabel = signedIn ? t("wizardContinue") : t("wizardSaveLogin");
  const [publicDestination, setPublicDestination] = useState("url");
  const [publicStyle, setPublicStyle] = useState<"custom" | "image">("custom");
  const [artSelected, setArtSelected] = useState(false);
  const managedUrl = state.type === "url" && requiresDynamicLink(state.advanced);
  const artActive = !managedUrl && publicMode && inlinePublic && state.type === "url" && publicStyle === "image" && artSelected;
  const art = useArtQr(artActive, state.contents.url.url);
  const [publicBackgroundImage, setPublicBackgroundImage] = useState("");
  const [imageOpacity, setImageOpacity] = useState(DEFAULT_PHOTO_OPACITY);
  const withPreset = publicStyle === "image" && (managedUrl || !!artwork.images.logo) && !!publicBackgroundImage;
  const freeImageDownload = !managedUrl && publicStyle === "image" && state.type === "url" && (artActive || !hasPersonalImage);
  const tx = (value: string) => dashboardText(locale, value);

  function moveTo(next: Step) {
    if (next === step) return;
    startTransition(() => {
      setDirection(next > step ? "next" : "back");
      setStep(next);
    });
  }

  useEffect(() => {
    const panel = stepPanel.current;
    if (!panel || !direction) return;
    panel.focus({ preventScroll: true });
    const top = panel.getBoundingClientRect().top;
    if (top < 72 || top > window.innerHeight / 2) {
      panel.scrollIntoView({ block: "start", behavior: "instant" });
    }
  }, [step, direction]);

  useEffect(() => {
    const dialog = previewDialog.current;
    if (!previewOpen || !dialog) return;
    const desktop = window.matchMedia("(min-width: 64rem)");
    if (desktop.matches) {
      setPreviewOpen(false);
      return;
    }
    dialog.showModal();
    const close = () => dialog.close();
    desktop.addEventListener("change", close);
    return () => desktop.removeEventListener("change", close);
  }, [previewOpen]);

  useEffect(() => {
    if (!errors.length) return;
    const target = wizardRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]') ?? errorRef.current;
    target?.scrollIntoView({ block: "center", behavior: "instant" });
    target?.focus({ preventScroll: true });
  }, [errors, step]);

  const applyDraft = useCallback(({ pendingArtwork, ...draft }: WizardDraft) => {
    const withImages = !!(pendingArtwork?.background || pendingArtwork?.logo);
    setPublicBackgroundImage("");
    setDesignLogo(undefined);
    resetArtwork(pendingArtwork);
    setArtSelected(false);
    setLockedPeek(null);
    setForm(draft);
    toolStarted.current = true;
    setPendingDraft(null);
    setStep(withImages ? 3 : 4);
    setMaxStep(withImages ? 3 : 4);
    if (withImages) {
      setPreviewMode("qr");
      if (publicMode) setPreviewOpen(true);
    }
    setErrors([]);
  }, [publicMode, resetArtwork]);

  useEffect(() => {
    setAppOrigin(window.location.origin);
    const raw = readQrDraft();
    const draft = draftWizardState(raw ?? {}, draftTypes);
    setDraftExpired(resumeQr && !draft);
    if (resumeQr && draft && (allowed === "all" || allowed.includes(draft.type)) && (draft.pendingArtwork?.background || draft.pendingArtwork?.logo)) applyDraft(draft);
    else setPendingDraft(draft);
    if (workspaceId) {
      void fetch(`/api/workspaces/${workspaceId}/folders`)
        .then((response) => (response.ok ? response.json() : null))
        .then((result) => {
          if (Array.isArray(result?.folders)) setFolders(result.folders);
        })
        .catch(() => {});
    }
  }, [allowed, draftTypes, workspaceId, resumeQr, applyDraft]);

  function restoreDraft() {
    if (!pendingDraft) return;
    if (publicMode && inlinePublic) {
      const { type, name, contents } = pendingDraft;
      const suggestion = suggestQrName(type, contents) || qrTypeCopy(t, type, "Label");
      setCustomNames(name && name !== suggestion ? { [type]: name } : {});
    }
    setAuthRequired(false);
    applyDraft(pendingDraft);
  }

  const updateState = (patch: Partial<WizardState>) => {
    if (publicMode && inlinePublic) setAuthRequired(false);
    setForm((current) => ({ ...current, ...patch }));
  };
  const updateAdvanced = (patch: Partial<WizardAdvanced>) => {
    if (publicMode) setAuthRequired(false);
    setErrors([]);
    setForm((current) => ({
      ...current,
      advanced: { ...current.advanced, ...patch },
    }));
  };
  const updateDesign = (patch: Partial<QrDesign>) => {
    if (publicMode) setAuthRequired(false);
    if ("backgroundTemplate" in patch) setPublicBackgroundImage("");
    if ("logoFileId" in patch || "logoSize" in patch) setPreviewMode("qr");
    if ("dots" in patch || "cornerSquare" in patch || "cornerDot" in patch || "backgroundTemplate" in patch || "backgroundOpacity" in patch)
      setPreviewMode("qr");
    setForm((current) => ({
      ...current,
      design: { ...current.design, ...patch },
    }));
  };
  const updateContents = (contents: WizardContents) => {
    if (publicMode && inlinePublic) setAuthRequired(false);
    setErrors([]);
    setForm((current) => ({ ...current, contents }));
  };

  // Loại ngoài gói chỉ đổi khung xem trước, không ghi vào state.type nên
  // validate và submit vẫn chạy trên loại thật đang chọn.
  const previewType = lockedPeek ?? state.type;
  const previewData =
    created?.qrData ?? (managedUrl ? "QR STUDIO · Preview" : getPreviewQrData(previewType, state.contents, appOrigin));
  const deferredData = useDeferredValue(previewData);
  const deferredDesign = useDeferredValue(state.design);
  const deferredContents = useDeferredValue(state.contents);
  const scanPreview = buildPreviewContent(previewType, deferredContents);
  const Heading = publicMode ? "h2" : "h1";

  function trackToolStart(type: QrContentType) {
    if (!toolStarted.current) {
      toolStarted.current = trackFunnelEvent({
        name: "qr_tool_start",
        params: { qr_type: type, surface: publicMode ? "marketing" : "dashboard" },
      });
    }
  }

  function selectType(type: QrContentType) {
    if (created) toolStarted.current = false;
    trackToolStart(type);
    if (type !== state.type) setMaxStep(1);
    updateState({ type });
    setLockedPeek(null);
    setCreated(null);
    setCreatedModalOpen(false);
    setErrors([]);
  }

  function peekLockedType(type: QrContentType) {
    setLockedPeek(type);
    // Giá trị của việc xem thử nằm ở trang sau khi quét, không phải ảnh mã.
    setPreviewMode("scan");
    if (!window.matchMedia("(min-width: 64rem)").matches) setPreviewOpen(true);
  }

  function goTo(next: Step) {
    if (next > maxStep || created || submitting || artwork.busy || next === step) return;
    if (next > 2 && step <= 2 && !validContent()) return;
    setLockedPeek(null);
    setErrors([]);
    moveTo(next);
  }

  function validContent() {
    const contentErrors = validateWizardContent(state.type, state.contents, {
      allowPendingUploads: publicMode,
    });
    if (!contentErrors.length) return true;
    if (step !== 2) moveTo(2);
    setErrors(contentErrors.map(error => tx(error)));
    return false;
  }

  function nextStep() {
    if (step === 1 || step === 2) trackToolStart(state.type);
    if (step === 2 && !validContent()) return;
    const next = Math.min(4, step + 1) as Step;
    setLockedPeek(null);
    if (next === 4 && !state.name.trim())
      updateState({ name: qrTypeCopy(t, state.type, "Label") });
    setErrors([]);
    setMaxStep((current) => Math.max(current, next) as Step);
    moveTo(next);
  }

  async function createFolder() {
    const name = newFolderName.trim();
    if (!name) return;
    setCreatingFolder(true);
    try {
      const response = await fetch(`/api/workspaces/${workspaceId}/folders`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.folder?.id) throw new Error("folder_failed");
      setFolders((current) => [...current, result.folder]);
      updateAdvanced({ folderId: result.folder.id });
      setNewFolderName("");
    } catch {
      setErrors([tx("Không thể tạo thư mục. Vui lòng thử lại.")]);
    } finally {
      setCreatingFolder(false);
    }
  }

  async function submit() {
    if (saving.current || created || artwork.busy) return;
    const nextErrors = validateWizardContent(state.type, state.contents, {
      allowPendingUploads: publicMode,
    });
    if (!state.name.trim()) nextErrors.unshift(tx("Nhập tên mã QR."));
    const problem = optionError(state.advanced, state.type, locale === "vi");
    if (problem) nextErrors.push(problem);
    if (nextErrors.length) {
      setErrors(nextErrors.map((error) => tx(error)));
      return;
    }

    if (publicMode) {
      saving.current = true;
      setSubmitting(true);
      try {
        const pendingArtwork = { ...artwork.images };
        let design = state.design;
        // Preserve a stock background when saving a dynamic code or a personal logo through sign-in.
        if (withPreset) {
          const image = new window.Image();
          image.src = publicBackgroundImage;
          await image.decode();
          pendingArtwork.background = optimizeQrImage(image, "background");
          design = { ...design, backgroundOpacity: imageOpacity };
        }
        const status = storeQrDraft({ ...state, design, pendingArtwork: hasPersonalImage || withPreset ? pendingArtwork : undefined });
        if (status !== "saved") {
          setErrors([status === "too-large" ? t("qrImageDraftLimit") : tx("Không thể lưu bản nháp trên thiết bị này. Hãy bật bộ nhớ trình duyệt rồi thử lại.")]);
          return;
        }
        if (signedIn) {
          const resume = () => router.push(appHref(RESUME_QR, true));
          if (inlinePublic && trial && allowed !== "all" && !allowed.includes(state.type)) return trial.open(resume);
          return resume();
        }
        setPendingDraft(null);
        setAuthRequired(true);
        setErrors([]);
      } catch {
        setErrors([t("qrImageInvalid")]);
      } finally {
        saving.current = false;
        setSubmitting(false);
      }
      return;
    }

    saving.current = true;
    setSubmitting(true);
    setErrors([]);
    try {
      const saved = await artwork.save(state.design).catch(() => { throw new Error(t("qrImageUploadError")); });
      const body: Record<string, unknown> = {
        name: state.name.trim(),
        contentType: state.type,
        content: buildContentPayload(state.type, state.contents),
        ...dynamicOptions(state.advanced, state.type),
        design: saved.design,
        folderId: state.advanced.folderId || undefined,
        tags: state.advanced.tags
          .split(",")
          .map((tag) => tag.trim())
          .filter(Boolean),
      };
      const response = await fetch(`/api/workspaces/${workspaceId}/qr`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json().catch(() => ({}));
      if (
        !response.ok ||
        typeof result.id !== "string" ||
        typeof result.qrData !== "string"
      ) {
        const message =
          result.error === "QuotaExceededError"
            ? tx("Tài khoản đã đạt giới hạn số mã QR của gói hiện tại.")
            : tx("Không thể tạo mã QR. Kiểm tra lại nội dung và thử lại.");
        throw new Error(message);
      }
      trackFunnelEvent({ name: "qr_created", params: { qr_type: state.type, plan_tier: tier } }, result.id);
      updateState({ design: saved.design });
      if (saved.logo) setDesignLogo(saved.logo);
      resetArtwork();
      setCreated({ id: result.id, slug: result.slug, qrData: result.qrData });
      setCreatedModalOpen(true);
      clearQrDraft();
    } catch (error) {
      setErrors([
        error instanceof Error ? error.message : tx("Không thể tạo mã QR."),
      ]);
    } finally {
      saving.current = false;
      setSubmitting(false);
    }
  }

  async function download(format: QrDownloadFormat) {
    if (!created) return;
    setErrors([]);
    setExportNotice(undefined);
    setDownloadLoading(format);
    try {
      const warning = await downloadStyledQr({
        data: created.qrData,
        design: state.design,
        logoUrl: designLogo?.url,
        name: state.name,
        format,
        size: exportSize,
        tier,
        workspaceId,
        qrId: created.id,
      });
      if (warning) setExportNotice(tx(EPS_TRANSPARENCY_NOTICE));
    } catch (error) {
      setErrors([tx(qrExportErrorMessage(error))]);
    } finally {
      setDownloadLoading(null);
    }
  }

  const wizardNavigation = (
    <>
      <Button
        type="button"
        variant="ghost"
        className="h-10"
        disabled={step === 1 || Boolean(created) || submitting || artwork.busy}
        onClick={() => goTo((step - 1) as Step)}
      >
        <ArrowLeft /> {t("wizardBack")}
      </Button>
      {!publicMode && (
        <Button type="button" variant="outline" size="icon" className="size-11 lg:hidden"
          aria-haspopup="dialog" aria-label={t("wizardShowPreview")} title={t("wizardShowPreview")}
          onClick={() => setPreviewOpen(true)}>
          <Eye />
        </Button>
      )}
      {step < 4 ? (
        <Button
          type="button"
          size="lg"
          className="h-10"
          disabled={artwork.busy}
          onClick={nextStep}
        >
          {t("wizardContinue")} <ArrowRight />
        </Button>
      ) : !created ? (
        <Button
          type="button"
          className="h-10"
          onClick={() => void submit()}
          disabled={submitting || authRequired || artwork.busy}
        >
          {submitting ? <Loader2 className="animate-spin" /> : <Check />}
          {submitting ? t("wizardCreating") : authRequired ? t("wizardDraftSaved") : publicMode ? saveLabel : t("wizardCreate")}
        </Button>
      ) : (
        <span className="text-xs font-medium text-success">
          {t("wizardSaved")}
        </span>
      )}
    </>
  );

  if (publicMode && inlinePublic) {
    function updatePublicPreview() {
      const nextErrors = validateWizardContent(state.type, state.contents);
      setErrors(nextErrors.map((error) => tx(error)));
      if (!nextErrors.length) { setPreviewMode("qr"); setPreviewOpen(true); }
    }
    async function exportPublicImage() {
      if (!freeImageDownload) { void submit(); return; }
      const nextErrors = validateWizardContent(state.type, state.contents);
      if (nextErrors.length) { setErrors(nextErrors.map((error) => tx(error))); return; }
      if (artActive) {
        if (art.png) saveArt(art.png);
        return;
      }
      try {
        if (!publicBackgroundImage && !state.design.backgroundTemplate) { setErrors([t("publicImageRequired")]); return; }
        setSubmitting(true);
        const { downloadImageQr } = await import("@/lib/download-image-qr");
        await downloadImageQr(getPreviewQrData(state.type, state.contents, appOrigin), state.design, publicBackgroundImage, imageOpacity, designLogo?.url);
        setErrors([]);
      } catch { setErrors([t("publicImageExportError")]); }
      finally { setSubmitting(false); }
    }
    const showImageTabs = state.type === "url" && !managedUrl;
    const backgrounds = (
      <QrBackgroundPicker artwork={artwork} design={state.design} onDesign={updateDesign} embedded={showImageTabs}>
        <HomeQrImageDesign
          image={publicBackgroundImage}
          disabled={artwork.busy}
          onImage={(image) => {
            artwork.setImage("background");
            updateDesign({ backgroundTemplate: undefined, backgroundFileId: undefined, backgroundOpacity: undefined });
            setPublicBackgroundImage(image);
          }}
          opacity={imageOpacity}
          onOpacity={(value) => { setImageOpacity(value); setAuthRequired(false); }}
        />
      </QrBackgroundPicker>
    );
    return (
      <div ref={wizardRef} data-public-editor className="public-qr-editor">
        <h2 id="home-qr-heading" className="sr-only">{t("wizardTitle")}</h2>
        {pendingDraft && (
          <div role="status" className="flex flex-wrap items-center gap-3 rounded-xl border bg-muted p-4">
            <p className="flex-1 text-sm">{t("wizardDraftFound")}</p>
            <Button type="button" size="sm" onClick={restoreDraft}>{t("wizardRestore")}</Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => { clearQrDraft(); setPendingDraft(null); }}>{t("wizardSkip")}</Button>
          </div>
        )}
        <div className="public-qr-fields" inert={submitting}>
          <section className="public-qr-block">
            <h3 className="public-qr-heading"><span>1</span>{t("publicContentHeading", { type: state.type === "url" ? PUBLIC_URL_DESTINATIONS.find(({ id }) => id === publicDestination)?.name ?? qrTypeCopy(t, state.type, "Label") : qrTypeCopy(t, state.type, "Label") })}</h3>
            <HomeContentTypes
              active={state.type === "url" ? publicDestination : state.type}
              shortcuts={[
                ...PUBLIC_URL_DESTINATIONS.slice(0, 2),
                ...(["pdf", "bio", "landing"] as const).map((id) => ({
                  id,
                  label: qrTypeCopy(t, id, "Label"),
                  logo: id === "bio" ? "vcard" : id === "landing" ? "link" : id,
                  trialLabel: allowed !== "all" && !allowed.includes(id) ? trial?.label ?? guestTrialLabel : undefined,
                })),
              ]}
              choices={[...PUBLIC_URL_DESTINATIONS.slice(2), ...QR_TYPES.map(({ id }) => ({
                id,
                label: qrTypeCopy(t, id, "Label"),
                logo: ({ url: "link", links: "linktree", bio: "vcard", landing: "link", app: "app-store-play-store", social: "instagram" } as Record<string, string>)[id] ?? id,
                trialLabel: allowed !== "all" && !allowed.includes(id) ? trial?.label ?? guestTrialLabel : undefined,
              }))]}
              onSelect={(id) => {
                if (PUBLIC_URL_DESTINATIONS.some((item) => item.id === id)) {
                  setPublicDestination(id);
                  selectType("url");
                } else selectType(id as QrContentType);
              }}
            />
            <div className="public-content-form">
              <ContentForm type={state.type} contents={state.contents} workspaceId="" publicMode
                urlPlaceholder={PUBLIC_URL_DESTINATIONS.find(({ id }) => id === publicDestination)?.placeholder}
                urlError={state.type === "url" ? errors[0] : undefined} onChange={updateContents} />
              {state.type === "url" && <button className="public-url-refresh" type="button" aria-label={t("publicUpdatePreview")} onClick={updatePublicPreview}><CornerDownLeft size={19} /></button>}
            </div>
            {state.type === "url" && (
              <>
                <LinkTools url={state.contents.url.url} advanced={state.advanced} onAdvanced={updateAdvanced}
                  onUrl={(url) => updateContents({ ...state.contents, url: { ...state.contents.url, url } })} />
                {managedUrl && <p role="status" className="mt-3 text-xs leading-relaxed text-muted-foreground lg:ms-[50px] lg:me-5">
                  {locale === "vi" ? "Đây là mã xem trước. Lưu QR động trong workspace để nhận mã quét được. QR nghệ thuật chỉ hỗ trợ liên kết trực tiếp." : "This is a preview. Save the dynamic code in your workspace to activate scanning. Artistic QR codes require a direct link."}
                </p>}
              </>
            )}
          </section>
          <section className="public-qr-block">
            <h3 className="public-qr-heading"><span>2</span>{t("publicStyleHeading")}</h3>
            <div className="public-qr-style-grid public-qr-style-grid-two">
              {([
                { mode: "custom", label: t("publicStyleCustom"), body: t("publicStyleCustomBody"), image: "custom.webp", height: 275 },
                { mode: "image", label: t("publicStyleImage"), body: t("publicStyleImageBody"), image: "art.webp", height: 256 },
              ] as const).map((style) => (
                <button type="button" key={style.mode} aria-pressed={publicStyle === style.mode} disabled={artwork.busy} onClick={() => {
                  if (publicStyle !== style.mode) {
                    setAuthRequired(false);
                    setErrors([]);
                  }
                  setPublicStyle(style.mode);
                  setPreviewMode("qr");
                }}>
                  <Image className="public-style-illustration" src={`/marketing/home/picker/${style.image}`} alt="" width={768} height={style.height} sizes="(max-width: 1023px) 160px, 264px" />
                  <span>{style.label}<small>{style.body}</small></span>
                </button>
              ))}
            </div>
          </section>
          <section id="thiet-ke-qr" className="public-qr-block">
            <h3 className="public-qr-heading"><span>3</span>{t("publicDesignHeading")}</h3>
            {hasPersonalImage && !artActive && (
              <p role="status" className="mb-3 text-sm text-muted-foreground lg:hidden">
                {t(signedIn ? "qrImageContinue" : "qrImagePreview")}
              </p>
            )}
            {publicStyle === "custom" ? <DesignStep workspaceId="" artwork={artwork} publicMode design={state.design} designLogo={designLogo} compact
              onDesign={updateDesign} onLogo={setDesignLogo} /> : (
              <div className="grid min-w-0 gap-4 lg:ms-[50px] lg:me-5">
                {showImageTabs ? (
                  <HomeImageTabs art={art} selected={artSelected} onSelect={(selected) => {
                    setArtSelected(selected);
                    setPreviewMode("qr");
                    setErrors([]);
                    setAuthRequired(false);
                  }}>
                    {backgrounds}
                  </HomeImageTabs>
                ) : backgrounds}
              </div>
            )}
          </section>
          <section id="dat-ten-qr" className="public-qr-block scroll-mt-24">
            <h3 className="public-qr-heading">
              <span>4</span>
              <label htmlFor="public-qr-name">{tx("Tên mã QR")}</label>
            </h3>
            <div className="public-content-form">
              <Input
                id="public-qr-name"
                value={state.name}
                placeholder={suggestedName}
                onChange={(event) => {
                  const name = event.target.value;
                  setAuthRequired(false);
                  setCustomNames((names) => ({ ...names, [state.type]: name }));
                }}
                onBlur={() => {
                  if (!state.name.trim()) setCustomNames((names) => ({ ...names, [state.type]: undefined }));
                }}
              />
            </div>
          </section>
        </div>
        <aside className="public-qr-preview" data-minimized={(!previewOpen && !artActive) || undefined} data-art-active={artActive || undefined}>
          <button type="button" className="public-preview-toggle" onClick={() => setPreviewOpen(!previewOpen)} aria-label={previewOpen ? t("wizardHidePreview") : t("wizardShowPreview")}>
            {previewOpen ? <X className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
          </button>
          <div className="public-preview-heading"><span>5</span><div><h3>{t("publicPreviewTitle")}</h3><p>{t("publicPreviewBody")}</p></div></div>
          <PreviewPanel type={previewType} name={state.name} data={deferredData}
            design={withPreset ? { ...deferredDesign, backgroundOpacity: imageOpacity } : deferredDesign}
            backgroundUrl={withPreset ? publicBackgroundImage : artwork.images.background}
            artPreview={artActive ? <ArtPreview art={art} /> : undefined}
            logoUrl={logoUrl} created={false} mode={previewMode} scanPreview={scanPreview}
            locked={Boolean(lockedPeek)} onMode={setPreviewMode} locale={locale} compact imageMode={publicStyle === "image" && !deferredDesign.backgroundTemplate && !hasPersonalImage}
            backgroundImage={publicBackgroundImage} imageOpacity={imageOpacity} />
          {artActive ? <ArtReadiness art={art} /> : <>
            {!managedUrl && <div className="public-qr-readiness" aria-label={t("publicPreviewLabel")}><p>{t("publicPreviewReadiness")}</p><div><CircleHelp size={20} /><span><i /></span></div></div>}
            {hasPersonalImage ? (
              <p aria-live="polite" className="mt-3 text-center text-xs leading-relaxed text-muted-foreground">
                {t(signedIn ? "qrImageContinue" : "qrImagePreview")}
              </p>
            ) : <p className="public-export-formats">PNG · JPG · PDF · SVG · EPS</p>}
          </>}
          {errors.length > 0 && <div ref={errorRef} tabIndex={-1} role="alert" data-testid="wizard-errors" className="mt-4 rounded-xl border border-destructive/40 p-3 text-sm text-destructive">
            {errors.map((error) => <p key={error}>{error}</p>)}
          </div>}
          <Button type="button" className="mt-3 min-h-11 w-full rounded-full" disabled={authRequired || submitting || artwork.busy || (artActive && !art.png) || (state.type === "url" && !state.contents.url.url.trim())} onClick={() => { trackToolStart(state.type); if (publicStyle === "image") void exportPublicImage(); else void submit(); }}>
            {freeImageDownload ? <Download aria-hidden="true" /> : <ArrowRight aria-hidden="true" />}{freeImageDownload ? t("publicCreateDownload") : authRequired ? t("wizardDraftSaved") : saveLabel}
          </Button>
          <a className="public-analytics-link" href={locale === "vi" ? "/qr-code-analytics" : "/en/qr-code-analytics"}>{tx("Xem phân tích")}</a>
          {authRequired && (
            <div role="status" className="mt-4 rounded-xl border bg-muted p-4">
              <p className="text-sm font-semibold">{t("wizardAuthDraft")}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link href={appHref(`/register?next=${PUBLIC_AUTH_NEXT}`, true)} className={buttonVariants({ size: "sm" })}>{t("wizardRegister")}</Link>
                <Link href={appHref(`/login?next=${PUBLIC_AUTH_NEXT}`, true)} className={buttonVariants({ variant: "outline", size: "sm" })}>{t("wizardLogin")}</Link>
              </div>
            </div>
          )}
        </aside>
      </div>
    );
  }

  const preview = (
    <PreviewPanel
      type={previewType}
      name={lockedPeek ? "" : state.name}
      data={deferredData}
      design={deferredDesign}
      logoUrl={logoUrl}
      backgroundUrl={artwork.images.background}
      created={Boolean(created)}
      mode={previewMode}
      scanPreview={scanPreview}
      locked={Boolean(lockedPeek)}
      onMode={setPreviewMode}
      locale={locale}
    />
  );

  return (
    <div
      ref={wizardRef}
      data-qr-wizard={!publicMode || undefined}
      className={cn(styles.wizard, "mx-auto flex w-full max-w-[1280px] flex-col gap-5 p-4 sm:p-6")}
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          {!publicMode && (
            <Link
              href={`/workspaces/${workspaceId}/qr`}
              className="mb-2 inline-flex min-h-8 items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" /> {t("wizardQrBack")}
            </Link>
          )}
          <Heading
            id={publicMode ? "home-qr-heading" : undefined}
            className="text-2xl font-semibold tracking-tight sm:text-3xl"
          >
            {t("wizardTitle")}
          </Heading>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {t("wizardSubtitle")}
          </p>
        </div>
        <Badge variant="outline" className="gap-1.5">
          <QrCode className="size-3.5" /> {qrTypeCopy(t, state.type, "Label")}
        </Badge>
      </header>

      {draftExpired && <p role="status" className="text-sm text-muted-foreground">{t("qrImageExpired")}</p>}
      {pendingDraft && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4" role="status">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">{t("wizardDraftFound")}</p>
            <p className="mt-1 text-xs text-muted-foreground">{draftNeedsPro
              ? t("wizardLockedType", { type: qrTypeCopy(t, pendingDraft.type, "Label") })
              : t("wizardDraftBody")}</p>
          </div>
          {draftNeedsPro
            ? <TrialOffer onActivated={restoreDraft} fallback={
                <Link href={`/workspaces/${workspaceId}/billing`} className={buttonVariants({ size: "sm" })}>{t("upgradePlan")}</Link>
              } />
            : <Button type="button" size="sm" onClick={restoreDraft}>{t("wizardRestore")}</Button>}
          <Button type="button" variant="ghost" size="sm" onClick={() => { clearQrDraft(); setPendingDraft(null); }}>{t("wizardSkip")}</Button>
        </div>
      )}

      {authRequired && (
        <div className="rounded-xl border border-primary/30 bg-primary/5 p-4" role="status">
          <p className="text-sm font-semibold">{t("wizardAuthDraft")}</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{t("wizardAuthBody")}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href={appHref(`/register?next=${PUBLIC_AUTH_NEXT}`, true)} className={cn(buttonVariants({ size: "sm" }))}>{t("wizardRegister")} <ArrowRight /></Link>
            <Link href={appHref(`/login?next=${PUBLIC_AUTH_NEXT}`, true)} className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>{t("wizardLogin")}</Link>
          </div>
        </div>
      )}

      <Stepper step={step} maxStep={maxStep} onSelect={goTo} />
      {publicMode && hasPersonalImage && <p role="status" className="text-sm text-muted-foreground">{t(signedIn ? "qrImageContinue" : "qrImagePreview")}</p>}

      {publicMode && (
        <Button
          type="button"
          variant="outline"
          className="justify-center lg:hidden"
          onClick={() => setPreviewOpen((open) => !open)}
        >
          <Eye /> {previewOpen ? t("wizardHidePreview") : t("wizardShowPreview")}
        </Button>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_362px]">
        <section
          key={step}
          ref={stepPanel}
          tabIndex={-1}
          aria-labelledby={`wizard-step-${step}`}
          data-direction={direction}
          className={cn(styles.step, "min-w-0 scroll-mt-20 rounded-2xl bg-background p-4 focus-visible:ring-2 focus-visible:ring-ring sm:p-6", !publicMode && "border shadow-sm")}
        >
          {errors.length > 0 && (
            <div
              ref={errorRef}
              tabIndex={-1}
              role="alert"
              data-testid="wizard-errors"
              className="mb-5 rounded-xl border border-destructive/30 bg-destructive/8 p-3 text-sm text-destructive"
            >
              {errors.map((error) => <p key={error}>{error}</p>)}
            </div>
          )}
          {step === 1 && (
            <TypeSelector
              value={state.type}
              onChange={selectType}
              workspaceId={workspaceId}
              publicMode={publicMode}
              allowedTypes={limits.qrContentTypes}
              lockedPeek={lockedPeek}
              onLockedPeek={peekLockedType}
              onTrialType={(type) => {
                selectType(type);
                setMaxStep((current) => Math.max(2, current) as Step);
                moveTo(2);
              }}
            />
          )}
          {step === 2 && (
            <div className="grid gap-5">
              <div>
                <Badge variant="outline" className="mb-3">
                  {t("wizardContentBadge", { type: qrTypeCopy(t, state.type, "Label") })}
                </Badge>
                <h2 className="text-2xl font-semibold tracking-tight">
                  {t("wizardContentHeading")}
                </h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  {t("wizardContentBody")}
                </p>
              </div>
              <ContentForm
                type={state.type}
                contents={state.contents}
                workspaceId={workspaceId}
                publicMode={publicMode}
                urlError={state.type === "url" ? errors[0] : undefined}
                onChange={updateContents}
              />
            </div>
          )}
          {step === 3 && (
            <DesignStep
              workspaceId={workspaceId}
              artwork={artwork}
              publicMode={publicMode}
              design={state.design}
              designLogo={designLogo}
              onDesign={updateDesign}
              onLogo={setDesignLogo}
            />
          )}
          {step === 4 && (
            <ConfirmStep
              state={state}
              folders={folders}
              newFolderName={newFolderName}
              creatingFolder={creatingFolder}
              submitting={submitting}
              created={created}
              exportSize={exportSize}
              downloadLoading={downloadLoading}
              workspaceId={workspaceId}
              tier={tier}
              publicMode={publicMode}
              onState={updateState}
              onAdvanced={updateAdvanced}
              onNewFolderName={setNewFolderName}
              onCreateFolder={() => void createFolder()}
              onExportSize={setExportSize}
              onDownload={(format) => void download(format)}
              onOpenCreatedModal={() => setCreatedModalOpen(true)}
              errors={errors}
            />
          )}

          {exportNotice && !createdModalOpen && <p role="status" data-testid="qr-export-notice" className="mt-5 text-sm text-muted-foreground">{exportNotice}</p>}

        </section>

        {!publicMode && previewOpen ? (
          <dialog ref={previewDialog} className={styles.preview} aria-label={t("wizardPreviewLive")}
            onClose={() => setPreviewOpen(false)}>
            <div className="sticky top-0 z-10 flex justify-end bg-background py-1">
              <Button type="button" variant="ghost" size="icon" className="size-11"
                aria-label={t("wizardHidePreview")} onClick={() => previewDialog.current?.close()}>
                <X />
              </Button>
            </div>
            {preview}
          </dialog>
        ) : (
          <aside className={cn("lg:sticky lg:self-start", publicMode ? "lg:top-5" : "lg:top-20", !previewOpen && "hidden lg:block")}>
            {preview}
          </aside>
        )}
      </div>

      <footer
        data-testid="wizard-navigation"
        className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-1 border-t bg-background/95 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur"
      >
        {wizardNavigation}
      </footer>

      {!publicMode && created && createdModalOpen && (
        <CreatedQrModal
          created={created}
          exportSize={exportSize}
          downloadLoading={downloadLoading}
          workspaceId={workspaceId}
          tier={tier}
          errors={errors}
          exportNotice={exportNotice}
          onExportSize={setExportSize}
          onDownload={(format) => void download(format)}
          onClose={() => setCreatedModalOpen(false)}
        />
      )}
    </div>
  );
}
