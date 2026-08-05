"use client";

import {
  startTransition,
  useDeferredValue,
  useEffect,
  useState,
  type ComponentType,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import Link from "next/link";
import {
  AppWindow,
  ArrowLeft,
  ArrowRight,
  Check,
  ClipboardCopy,
  ContactRound,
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
import {
  defaultDownloadSize,
  downloadFormatOptions,
  downloadSizeOptions,
  downloadStyledQr,
  TRANSPARENT_BACKGROUND,
  type QrDownloadFormat,
} from "@/lib/qr-renderer";
import { PLANS, type Tier } from "@/lib/plan-copy";
import { ContentForm, SingleAssetField, useBrandColors } from "./content-forms";
import { DotsSwatch, EyeSwatch, FrameSwatch } from "./design-swatches";
import { buildPreviewContent, type PreviewContent } from "./preview-content";
import { clearQrDraft, readQrDraft, saveQrDraft } from "@/lib/qr-draft";
import {
  buildContentPayload,
  createInitialWizardState,
  getPreviewQrData,
  TYPE_LABELS,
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
  { step: 1, label: "Chọn loại", description: "12 định dạng" },
  { step: 2, label: "Nội dung", description: "Thông tin hiển thị" },
  { step: 3, label: "Thiết kế", description: "Màu, mắt, logo" },
  { step: 4, label: "Xác nhận", description: "Lưu và xuất file" },
];

const PUBLIC_AUTH_NEXT = encodeURIComponent("/workspaces?resumeQr=1");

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
    label: "BIO",
    description: "Avatar, cover, liên kết và social",
    icon: UserRound,
  },
  {
    id: "landing",
    label: "Landing page",
    description: "Kéo thả widget và xem trước realtime",
    icon: LayoutTemplate,
  },
  {
    id: "vcard",
    label: "vCard",
    description: "Danh thiếp và thông tin liên hệ",
    icon: ContactRound,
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

/**
 * Động vs tĩnh do route quyết định: mode = contentType === "wifi" ? "static" : "dynamic".
 * Cả hai đều dùng được ở gói Free (docs/04_decisions.md, 2026-07-26) — không gắn nhãn Pro ở đây.
 */
const QR_MODE_FACTS: Array<{
  key: "dynamic" | "static";
  badge: string;
  title: string;
  scope: string;
  icon: ComponentType<{ className?: string }>;
  pros: string[];
  cons: string[];
}> = [
  {
    key: "dynamic",
    badge: "Động",
    title: "QR động",
    scope: "11 / 12 loại",
    icon: RefreshCw,
    pros: [
      "Đổi được đích đến sau khi in — ảnh mã giữ nguyên",
      "Thống kê từng lượt quét: thời gian, thiết bị, vị trí",
      "Có mật khẩu, ngày hết hạn, giới hạn quét, URL dự phòng",
    ],
    cons: ["Cần internet và dịch vụ chuyển hướng của QRStudio"],
  },
  {
    key: "static",
    badge: "Tĩnh",
    title: "QR tĩnh",
    scope: "Chỉ Wi‑Fi",
    icon: Wifi,
    pros: ["Dữ liệu nằm thẳng trong mã — chạy vĩnh viễn, không cần internet"],
    cons: ["Không sửa được sau khi in", "Không đếm được lượt quét"],
  },
];

/** Callout "cái này thuộc gói Pro" — bước 1 (loại QR) và bước 4 (size/định dạng) dùng chung. */
function UpgradeCallout({
  workspaceId,
  publicMode = false,
  children,
}: {
  workspaceId: string;
  publicMode?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      role="status"
      className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4"
    >
      <Lock className="size-4 shrink-0 text-primary" />
      <span className="text-sm">{children}</span>
      <Link
        href={publicMode ? `/register?next=${PUBLIC_AUTH_NEXT}` : `/workspaces/${workspaceId}/billing`}
        className={cn(buttonVariants({ size: "sm" }), "ml-auto")}
      >
        {publicMode ? "Đăng ký để tiếp tục" : "Nâng cấp gói"}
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

function QrModeExplainer({ staticAvailable }: { staticAvailable: boolean }) {
  return (
    <section className="mt-8 border-t pt-6">
      <h3 className="text-sm font-semibold">QR động và QR tĩnh khác gì nhau?</h3>
      <p className="mb-4 mt-1.5 text-xs leading-relaxed text-muted-foreground">
        Loại nội dung quyết định luôn kiểu mã: chỉ <strong>Wi‑Fi</strong> tạo ra
        QR tĩnh, 11 loại còn lại đều là QR động. {staticAvailable
          ? "Cả hai kiểu đều dùng được ở gói hiện tại của bạn."
          : "Gói hiện tại dùng được QR động; QR Wi‑Fi cần nâng cấp Pro."}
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
                <span className="text-sm font-semibold">{mode.title}</span>
                <Badge variant="outline" className="h-5 px-1.5 text-[9px]">
                  {mode.badge}
                </Badge>
                <span className="ml-auto text-[11px] text-muted-foreground">
                  {mode.scope}
                </span>
              </div>
              <ul className="mt-3 grid gap-1.5">
                {mode.pros.map((line) => (
                  <li key={line} className="flex gap-2 text-xs leading-relaxed">
                    <Check className="mt-0.5 size-3.5 shrink-0 text-success" />
                    <span>{line}</span>
                  </li>
                ))}
                {mode.cons.map((line) => (
                  <li
                    key={line}
                    className="flex gap-2 text-xs leading-relaxed text-muted-foreground"
                  >
                    <X className="mt-0.5 size-3.5 shrink-0" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </section>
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function cloneDraftValue(value: unknown, depth = 0): unknown {
  if (depth > 8) return undefined;
  if (typeof value === "string") return value.slice(0, 2_000);
  if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
  if (typeof value === "boolean" || value === null) return value;
  if (Array.isArray(value)) return value.slice(0, 100).map((item) => cloneDraftValue(item, depth + 1));
  if (isRecord(value)) {
    return Object.fromEntries(
      Object.entries(value)
        .slice(0, 100)
        .map(([key, item]) => [key, cloneDraftValue(item, depth + 1)]),
    );
  }
  return undefined;
}

function copyDraftAsset(value: unknown): UploadedAsset | undefined {
  if (!isRecord(value)) return undefined;
  if (
    typeof value.id !== "string" ||
    typeof value.name !== "string" ||
    typeof value.mimeType !== "string" ||
    typeof value.sizeBytes !== "number" ||
    !Number.isFinite(value.sizeBytes) ||
    typeof value.url !== "string"
  )
    return undefined;
  return {
    id: value.id.slice(0, 200),
    name: value.name.slice(0, 200),
    mimeType: value.mimeType.slice(0, 120),
    sizeBytes: value.sizeBytes,
    url: value.url.slice(0, 2_000),
  };
}

function mergeDraftValue(template: unknown, value: unknown, depth = 0): unknown {
  if (depth > 8) return template;
  if (typeof template === "string") return typeof value === "string" ? value.slice(0, 2_000) : template;
  if (typeof template === "number") return typeof value === "number" && Number.isFinite(value) ? value : template;
  if (typeof template === "boolean") return typeof value === "boolean" ? value : template;
  if (template === undefined) return copyDraftAsset(value);
  if (Array.isArray(template)) {
    if (!Array.isArray(value)) return template;
    // Landing widgets are a tagged union; applying the first widget's shape to
    // every item would turn text/image/button blocks into malformed heroes.
    if (
      template.length &&
      isRecord(template[0]) &&
      typeof template[0].type === "string"
    )
      return cloneDraftValue(value, depth + 1);
    return template.length
      ? value.slice(0, 100).map((item) => mergeDraftValue(template[0], item, depth + 1))
      : cloneDraftValue(value, depth + 1);
  }
  if (isRecord(template)) {
    if (!isRecord(value)) return template;
    return Object.fromEntries(
      Object.entries(template).map(([key, fallback]) => [
        key,
        mergeDraftValue(fallback, value[key], depth + 1),
      ]),
    );
  }
  return template;
}

function draftWizardState(
  value: Record<string, unknown>,
  allowedTypes: readonly string[] | "all" = "all",
): WizardState | null {
  const type = value.type;
  if (
    typeof type !== "string" ||
    !QR_TYPES.some((item) => item.id === type) ||
    (allowedTypes !== "all" && !allowedTypes.includes(type)) ||
    typeof value.name !== "string" ||
    !isRecord(value.contents) ||
    !isRecord(value.contents[type])
  )
    return null;

  const state = createInitialWizardState();
  state.type = type as QrContentType;
  state.name = value.name.slice(0, 120);
  state.contents = mergeDraftValue(state.contents, value.contents) as WizardContents;
  state.advanced = mergeDraftValue(state.advanced, value.advanced) as WizardState["advanced"];
  state.advanced.password = "";
  state.contents.wifi.password = "";
  state.contents.wifi.identity = "";
  state.contents.wifi.anonymousIdentity = "";

  if (isRecord(value.design)) {
    state.design = mergeDraftValue(state.design, value.design) as QrDesign;
    if (isRecord(value.design.gradient)) {
      const gradient = mergeDraftValue(
        { type: "linear", color: "#0f766e", rotation: 45 },
        value.design.gradient,
      );
      if (isRecord(gradient)) state.design.gradient = gradient as QrDesign["gradient"];
    }
    if (typeof value.design.logoFileId === "string") state.design.logoFileId = value.design.logoFileId.slice(0, 200);
  }

  // localStorage is user-controlled; reject malformed shapes before rendering them.
  try {
    validateWizardContent(state.type, state.contents);
  } catch {
    return null;
  }
  return state;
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
  return (
    <nav aria-label="Các bước tạo mã QR" className="min-w-0 w-full max-w-full overflow-x-auto pb-1">
      <ol className="grid min-w-[620px] grid-cols-4 gap-2">
        {STEPS.map((item) => {
          const active = item.step === step;
          const complete = item.step < step;
          return (
            <li key={item.step}>
              <button
                type="button"
                disabled={item.step > maxStep}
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
                  <span className="block text-sm font-semibold text-foreground">
                    {item.label}
                  </span>
                  <span className="block truncate text-[11px]">
                    {item.description}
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
}: {
  value: QrContentType;
  onChange: (type: QrContentType) => void;
  workspaceId: string;
  publicMode?: boolean;
  /** Loại QR gói cho phép; "all" = đủ 12 loại. Ngoài danh sách vẫn xem được nhưng không chọn được. */
  allowedTypes: readonly string[] | "all";
  /** Loại ngoài gói đang được xem thử — state nằm ở wizard vì panel xem trước cũng dùng. */
  lockedPeek: QrContentType | null;
  onLockedPeek: (type: QrContentType) => void;
}) {
  const isLocked = (id: QrContentType) => allowedTypes !== "all" && !allowedTypes.includes(id);
  const peeked = lockedPeek ? QR_TYPES.find((t) => t.id === lockedPeek) : null;

  return (
    <div>
      <div className="mb-5 max-w-2xl">
        <Badge variant="outline" className="mb-3">
          Bước 1 · Loại nội dung
        </Badge>
        <h2 id="qr-type-heading" className="text-2xl font-semibold tracking-tight">
          Bạn muốn chia sẻ điều gì?
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Chọn một loại để mở đúng bộ trường nội dung. Bạn có thể quay lại đổi
          loại trước khi tạo.
        </p>
      </div>
      <div role="group" aria-labelledby="qr-type-heading" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {QR_TYPES.map((item) => {
          const Icon = item.icon;
          const selected = value === item.id;
          const locked = isLocked(item.id);
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={selected}
              aria-disabled={locked}
              title={
                locked
                  ? "Xem thử nội dung sau khi quét — cần gói Pro để dùng loại mã QR này"
                  : undefined
              }
              onClick={() => (locked ? onLockedPeek(item.id) : onChange(item.id))}
              className={cn(
                "relative min-h-32 rounded-2xl border p-4 text-left transition duration-200 hover:bg-[color-mix(in_oklab,var(--primary)_7%,transparent)] active:bg-[color-mix(in_oklab,var(--primary)_7%,transparent)]",
                locked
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
                  "relative mb-4 grid size-10 place-items-center rounded-xl",
                  selected
                    ? "bg-primary text-primary-foreground"
                    : "bg-secondary text-foreground",
                )}
              >
                <Icon className="size-5" />
              </span>
              <span className="relative flex items-center gap-2 text-sm font-semibold">
                {item.label}
                {item.static && (
                  <Badge variant="outline" className="h-5 px-1.5 text-[9px]">
                    Tĩnh
                  </Badge>
                )}
                {locked && (
                  <Badge variant="outline" className="h-5 px-1.5 text-[9px]">
                    Pro
                  </Badge>
                )}
              </span>
              <span className="relative mt-1.5 block text-xs leading-relaxed text-muted-foreground">
                {item.description}
              </span>
              {selected && (
                <Check className="absolute right-3 top-3 size-4 text-primary" />
              )}
              {locked && (
                <Lock className="absolute right-3 top-3 size-4 text-muted-foreground" />
              )}
            </button>
          );
        })}
      </div>
      {peeked && (
        <UpgradeCallout workspaceId={workspaceId} publicMode={publicMode}>
          <strong>{peeked.label}</strong> — {peeked.description}. Đang xem thử
          trang sau khi quét ở khung bên phải; cần gói Pro trở lên để tạo loại
          mã này.
        </UpgradeCallout>
      )}
      <QrModeExplainer staticAvailable={allowedTypes === "all" || allowedTypes.includes("wifi")} />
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
  return (
    <div className="grid gap-2">
      <Label>{label}</Label>
      <ColorPicker
        label={label}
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
  publicMode = false,
  design,
  designLogo,
  onDesign,
  onLogo,
}: {
  workspaceId: string;
  publicMode?: boolean;
  design: QrDesign;
  designLogo?: UploadedAsset;
  onDesign: (patch: Partial<QrDesign>) => void;
  onLogo: (asset?: UploadedAsset) => void;
}) {
  const { brandColors, saveBrandColors } = useBrandColors(workspaceId);
  const transparentBackground = design.background === TRANSPARENT_BACKGROUND;
  // Nhớ hex tại lúc bật "nền trong suốt" để tắt đi không làm mất màu đã chọn.
  const [lastBackground, setLastBackground] = useState(
    transparentBackground ? "#ffffff" : design.background,
  );
  return (
    <div className="grid gap-4" data-testid="design-step">
      <div className="mb-1 max-w-2xl">
        <Badge variant="outline" className="mb-3">
          Bước 3 · Thiết kế
        </Badge>
        <h2 className="text-2xl font-semibold tracking-tight">
          Tạo dấu ấn cho mã QR
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Mọi lựa chọn ở đây được lưu và dùng lại nguyên vẹn ở trang chi tiết
          lẫn file tải xuống.
        </p>
      </div>
      <section className="grid gap-5 rounded-xl border bg-card p-4 sm:p-5">
        <div className="flex items-center gap-2">
          <Palette className="size-4 text-primary" />
          <h3 className="text-sm font-semibold">Màu sắc</h3>
        </div>
        <div className="grid gap-5 lg:grid-cols-2">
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
              <Label>Màu nền</Label>
              <div className="flex h-10 items-center gap-2.5 rounded-lg border bg-background px-3 text-sm text-muted-foreground">
                <span
                  aria-hidden
                  className={cn(
                    "size-5 shrink-0 rounded-md border border-black/10",
                    CHECKERBOARD,
                  )}
                />
                Trong suốt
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
          label="Nền trong suốt"
          description="PNG, SVG và EPS giữ nền trong suốt. JPEG, PDF và bản in dùng nền trắng."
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
          label="Dùng gradient"
          description="Pha từ màu QR sang màu thứ hai."
        />
        {design.gradient && (
          <div className="grid gap-4 rounded-xl border bg-secondary/30 p-4 sm:grid-cols-2">
            <ColorField
              label="Màu gradient"
              value={design.gradient.color}
              colors={FOREGROUND_COLORS}
              onChange={(color) =>
                onDesign({ gradient: { ...design.gradient!, color } })
              }
              brandColors={brandColors}
              onSaveBrandColors={saveBrandColors}
            />
            <div className="grid gap-3">
              <Label>Kiểu gradient</Label>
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
                <option value="linear">Tuyến tính</option>
                <option value="radial">Tỏa tròn</option>
              </select>
              {design.gradient.type === "linear" && (
                <>
                  <Label className="tabular-nums">
                    Góc: {design.gradient.rotation}°
                  </Label>
                  <input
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

      <section className="grid gap-5 rounded-xl border bg-card p-4 sm:p-5">
        <div>
          <h3 className="text-sm font-semibold">Pattern và mắt QR</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Mười bốn pattern, sáu kiểu mắt ngoài và chín kiểu mắt trong.
          </p>
        </div>
        <div className="grid gap-2 sm:grid-cols-3">
          {DOT_STYLES.map((style) => (
            <button
              key={style.value}
              type="button"
              aria-pressed={design.dots === style.value}
              onClick={() => onDesign({ dots: style.value })}
              className={cn(
                "flex h-16 items-center gap-3 rounded-xl border px-3 text-left text-xs font-medium transition duration-200 active:scale-[0.98]",
                design.dots === style.value
                  ? "border-primary bg-primary/7 ring-2 ring-primary/15"
                  : "hover:border-primary/40 hover:bg-secondary/40",
              )}
            >
              <DotsSwatch
                style={style.value}
                foreground={design.foreground}
                background={design.background}
                className="ring-1 ring-foreground/10"
              />
              {style.label}
            </button>
          ))}
        </div>
        <div className="grid gap-4">
          <div className="grid gap-2">
            <Label>Mắt ngoài</Label>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {(["square", "rounded", "classy", "classy-rounded", "dot", "extra-rounded"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-label={`Mắt ngoài ${value}`}
                  aria-pressed={design.cornerSquare === value}
                  onClick={() => onDesign({ cornerSquare: value })}
                  className={cn(
                    "grid h-14 place-items-center rounded-xl border transition duration-200 active:scale-[0.98]",
                    design.cornerSquare === value
                      ? "border-primary bg-primary/7 ring-2 ring-primary/15"
                      : "hover:border-primary/40 hover:bg-secondary/40",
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
            <Label>Mắt trong</Label>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-9">
              {(["square", "dot", "star", "diamond", "cross", "flower", "plus", "club", "heart"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-label={`Mắt trong ${value}`}
                  aria-pressed={design.cornerDot === value}
                  onClick={() => onDesign({ cornerDot: value })}
                  className={cn(
                    "grid h-14 place-items-center rounded-xl border transition duration-200 active:scale-[0.98]",
                    design.cornerDot === value
                      ? "border-primary bg-primary/7 ring-2 ring-primary/15"
                      : "hover:border-primary/40 hover:bg-secondary/40",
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

      <section className="grid gap-4 rounded-xl border bg-card p-4 sm:p-5">
        <div>
          <h3 className="text-sm font-semibold">Logo</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Nhận PNG, JPG, WebP và SVG. Logo SVG được giữ nguyên vector khi tải file
            SVG. Logo lưu trong storage, design chỉ giữ fileId.
          </p>
        </div>
        {publicMode ? (
          <p className="rounded-xl border border-primary/30 bg-primary/5 p-4 text-xs leading-relaxed text-muted-foreground">
            Logo sẽ được tải sau khi bạn đăng nhập và chọn workspace. Các màu, pattern và khung CTA vẫn được xem trước ngay bây giờ.
          </p>
        ) : (
          <SingleAssetField
            workspaceId={workspaceId}
            value={designLogo}
            accept="image/*"
            label="Tải logo QR"
            image
            onChange={(asset) => {
              onLogo(asset);
              onDesign({ logoFileId: asset?.id });
            }}
          />
        )}
        {designLogo && (
          <div className="grid gap-2">
            <Label className="tabular-nums">
              Kích thước logo: {Math.round((design.logoSize ?? 0.22) * 100)}%
            </Label>
            <input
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

      <section className="grid gap-4 rounded-xl border bg-card p-4 sm:p-5">
        <div>
          <h3 className="text-sm font-semibold">Khung CTA</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Các mẫu khung được ghép trực tiếp vào SVG xuất file.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-5">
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
                  : "hover:border-primary/40 hover:bg-secondary/40",
              )}
            >
              <FrameSwatch
                frame={frame.value}
                dots={design.dots ?? "square"}
                foreground={design.foreground}
                background={design.background}
              />
              {frame.label}
            </button>
          ))}
        </div>
        {design.frame !== "none" && (
          <div className="grid gap-2">
            <Label>Nội dung CTA</Label>
            <Input
              maxLength={40}
              value={design.frameText ?? ""}
              onChange={(event) => onDesign({ frameText: event.target.value })}
            />
          </div>
        )}
        <div className="grid gap-2">
          <Label className="tabular-nums">Lề an toàn: {design.margin ?? 8}</Label>
          <input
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
}: {
  state: WizardState;
  folders: Array<{ id: string; name: string }>;
  newFolderName: string;
  creatingFolder: boolean;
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
}) {
  const dynamic = state.type !== "wifi";
  // Hiện đủ mọi option; cái ngoài gói khoá lại kèm nhãn PRO thay vì ẩn đi.
  const exportFormats = downloadFormatOptions(tier);
  const exportSizes = downloadSizeOptions(tier);
  const exportLimited =
    exportFormats.some((f) => f.locked) || exportSizes.some((s) => s.locked);
  const [lockedPeek, setLockedPeek] = useState<string | null>(null);
  return (
    <div className="grid gap-4" data-testid="confirm-step">
      <div className="mb-1 max-w-2xl">
        <Badge variant="outline" className="mb-3">
          Bước 4 · Xác nhận
        </Badge>
        <h2 className="text-2xl font-semibold tracking-tight">
          Sẵn sàng tạo mã QR
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Kiểm tra tên, thư mục và tuỳ chọn vận hành. Sau khi lưu, bạn có thể
          tải ảnh, vector, PDF hoặc in trực tiếp.
        </p>
      </div>
      {created && (
        <section className="overflow-hidden rounded-2xl border border-success/30 bg-success/8 p-5">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-success text-white">
              <Check />
            </span>
            <div>
              <h3 className="font-semibold">Mã QR đã được tạo</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Thiết kế và nội dung đã lưu đồng bộ. Bạn có thể tải file hoặc mở
                trang chi tiết.
              </p>
            </div>
          </div>
        </section>
      )}
      <fieldset
        disabled={Boolean(created)}
        className="grid gap-4 disabled:opacity-70"
      >
        <section className="grid gap-4 rounded-xl border bg-card p-4 sm:p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label>
                Tên mã QR <span className="text-destructive">*</span>
              </Label>
              <Input
                value={state.name}
                placeholder={TYPE_LABELS[state.type]}
                onChange={(event) => onState({ name: event.target.value })}
              />
            </div>
            {!publicMode && <div className="grid gap-2">
                <Label>Thư mục</Label>
                <select
                  className="h-8 rounded-lg border bg-background px-2.5 text-sm"
                  value={state.advanced.folderId}
                  onChange={(event) =>
                    onAdvanced({ folderId: event.target.value })
                  }
                >
                  <option value="">Không có thư mục</option>
                  {folders.map((folder) => (
                    <option key={folder.id} value={folder.id}>
                      {folder.name}
                    </option>
                  ))}
                </select>
              </div>}
          </div>
          {!publicMode && <div className="grid gap-2">
              <Label>Tạo thư mục mới</Label>
              <div className="flex gap-2">
                <Input
                  placeholder="Tên thư mục"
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
                  Tạo
                </Button>
              </div>
            </div>}
          <div className="grid gap-2">
            <Label>Tags</Label>
            <Input
              placeholder="campaign, summer (phân cách bằng dấu phẩy)"
              value={state.advanced.tags}
              onChange={(event) => onAdvanced({ tags: event.target.value })}
            />
          </div>
        </section>
        {dynamic && (
          <section className="grid gap-5 rounded-xl border bg-card p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <ShieldCheck className="size-4 text-primary" />
              <h3 className="text-sm font-semibold">Tuỳ chọn QR động</h3>
            </div>
            <Switch
              checked={state.advanced.passwordEnabled}
              onChange={(passwordEnabled) => onAdvanced({ passwordEnabled })}
              label="Bảo vệ bằng mật khẩu"
              description="Yêu cầu mật khẩu trước khi chuyển đến trang đích."
            />
            {state.advanced.passwordEnabled && (
              <Input
                type="password"
                placeholder="Mật khẩu truy cập"
                value={state.advanced.password}
                onChange={(event) =>
                  onAdvanced({ password: event.target.value })
                }
              />
            )}
            <Switch
              checked={state.advanced.expiryEnabled}
              onChange={(expiryEnabled) => onAdvanced({ expiryEnabled })}
              label="Ngày hết hạn"
              description="Dừng QR sau ngày đã chọn."
            />
            {state.advanced.expiryEnabled && (
              <Input
                type="date"
                value={state.advanced.expiresAt}
                onChange={(event) =>
                  onAdvanced({ expiresAt: event.target.value })
                }
              />
            )}
            <Switch
              checked={state.advanced.scanLimitEnabled}
              onChange={(scanLimitEnabled) => onAdvanced({ scanLimitEnabled })}
              label="Giới hạn lượt quét"
              description="Dừng QR khi đạt ngưỡng."
            />
            {state.advanced.scanLimitEnabled && (
              <Input
                type="number"
                min="1"
                value={state.advanced.scanLimit}
                onChange={(event) =>
                  onAdvanced({ scanLimit: Number(event.target.value) })
                }
              />
            )}
            <div className="grid gap-2">
              <Label>URL dự phòng</Label>
              <Input
                type="url"
                placeholder="https://..."
                value={state.advanced.fallbackUrl}
                onChange={(event) =>
                  onAdvanced({ fallbackUrl: event.target.value })
                }
              />
            </div>
          </section>
        )}
      </fieldset>
      <section className="grid gap-4 rounded-xl border bg-card p-4 sm:p-5">
        <div>
          <h3 className="text-sm font-semibold">Xuất file</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            {created
              ? "File dùng đúng QR data và design vừa lưu."
              : "Các nút tải sẽ mở sau khi QR được tạo."}
          </p>
        </div>

        <div className="grid gap-2">
          <p className="text-xs font-medium text-muted-foreground">
            Kích thước
          </p>
          <div
            role="group"
            aria-label="Kích thước tải xuống"
            className="grid grid-cols-2 gap-2 sm:grid-cols-4"
          >
            {exportSizes.map((option) => {
              const selected = !option.locked && exportSize === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={selected}
                  aria-disabled={option.locked}
                  onClick={() => {
                    if (option.locked)
                      return setLockedPeek(`Kích thước ${option.label}`);
                    setLockedPeek(null);
                    onExportSize(option.value);
                  }}
                  className={cn(
                    "flex h-9 items-center justify-center gap-1.5 rounded-lg border text-xs font-medium transition",
                    option.locked
                      ? "cursor-not-allowed border-dashed text-muted-foreground opacity-60 hover:border-primary/40"
                      : "hover:border-ring hover:text-foreground",
                    selected
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-card text-muted-foreground",
                  )}
                >
                  {option.locked && <Lock className="size-3" />}
                  {option.label}
                  {option.locked && <ProBadge />}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-2">
          <p className="text-xs font-medium text-muted-foreground">Định dạng</p>
          <div
            role="group"
            aria-label="Định dạng tải xuống"
            className="grid grid-cols-3 gap-2"
          >
            {exportFormats.map((format) => (
              <Button
                key={format.value}
                type="button"
                variant="outline"
                className={cn(
                  "justify-center gap-1.5",
                  format.locked &&
                    "cursor-not-allowed border-dashed text-muted-foreground opacity-60",
                )}
                aria-disabled={format.locked}
                // Option bị khoá vẫn bấm được để hiện lý do; chỉ option hợp lệ mới bị chặn bởi trạng thái tải.
                disabled={
                  !format.locked && (!created || downloadLoading !== null)
                }
                onClick={() => {
                  if (format.locked)
                    return setLockedPeek(`Định dạng ${format.label}`);
                  setLockedPeek(null);
                  onDownload(format.value);
                }}
              >
                {format.locked ? (
                  <Lock className="size-3.5" />
                ) : downloadLoading === format.value ? (
                  <Loader2 className="animate-spin" />
                ) : (
                  <Download />
                )}
                {format.label}
                {format.locked && <ProBadge />}
              </Button>
            ))}
          </div>
        </div>

        {exportLimited && (
          <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            <Lock className="size-3.5 shrink-0" />
            Gói {PLANS[tier].name} xuất được{" "}
            {exportFormats
              .filter((f) => !f.locked)
              .map((f) => f.label)
              .join(" / ")}{" "}
            tối đa {PLANS[tier].exportMaxSize}px. Các lựa chọn còn lại cần gói
            Pro trở lên.
          </p>
        )}
        {lockedPeek && (
          <UpgradeCallout workspaceId={workspaceId} publicMode={publicMode}>
            <strong>{lockedPeek}</strong> chỉ có ở gói Pro trở lên. Gói{" "}
            {PLANS[tier].name} xuất tối đa {PLANS[tier].exportMaxSize}px.
          </UpgradeCallout>
        )}
        {created && (
          <Link
            className={cn(buttonVariants(), "justify-center")}
            href={`/workspaces/${workspaceId}/qr/${created.id}`}
          >
            Mở trang chi tiết <ArrowRight />
          </Link>
        )}
      </section>
    </div>
  );
}

function PreviewPanel({
  type,
  name,
  data,
  design,
  logoUrl,
  created,
  mode,
  scanPreview,
  locked,
  onMode,
}: {
  type: QrContentType;
  name: string;
  data: string;
  design: QrDesign;
  logoUrl?: string;
  created: boolean;
  mode: PreviewMode;
  scanPreview: PreviewContent;
  /** Đang xem thử loại QR ngoài gói — nội dung chỉ để tham khảo, chưa chọn được. */
  locked?: boolean;
  onMode: (mode: PreviewMode) => void;
}) {
  const [copied, setCopied] = useState(false);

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
    { value: "qr", label: "Mã QR", icon: QrCode },
    { value: "scan", label: "Sau khi quét", icon: MonitorSmartphone },
  ];

  return (
    <Card className="relative gap-0 overflow-hidden">
      {/* Lưới điểm nhắc lại module của mã QR — thay cho glow gradient chung chung. */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(color-mix(in_oklab,var(--foreground)_10%,transparent)_1px,transparent_1px)] bg-size-[14px_14px] opacity-70"
      />
      <CardContent className="relative flex flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              Xem trước trực tiếp
            </p>
            <p className="mt-1 truncate font-heading text-[15px] font-semibold tracking-tight">
              {name || TYPE_LABELS[type]}
            </p>
          </div>
          <span className="shrink-0 rounded-md bg-secondary px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-secondary-foreground">
            {type === "wifi" ? "Tĩnh" : "Động"}
          </span>
        </div>

        {locked && (
          <p className="mt-3 flex items-center gap-1.5 rounded-lg bg-primary/8 px-2.5 py-1.5 text-[11px] font-medium text-foreground/80">
            <Lock className="size-3.5 shrink-0 text-primary" />
            Xem thử loại {TYPE_LABELS[type]} — cần gói Pro để tạo
          </p>
        )}

        <div
          role="tablist"
          aria-label="Chế độ xem trước"
          className="mt-4 grid grid-cols-2 gap-1 rounded-xl bg-secondary/50 p-1"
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
                  selected
                    ? "bg-primary/15 text-foreground ring-1 ring-primary/30"
                    : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground",
                )}
              >
                <TabIcon className="size-3.5" /> {tab.label}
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
            <div
              className="grid place-items-center rounded-2xl p-5 shadow-md ring-1 ring-foreground/10"
              style={
                design.background === TRANSPARENT_BACKGROUND
                  ? undefined
                  : { background: design.background }
              }
            >
              <QrCodeRenderer
                data={data}
                design={design}
                logoUrl={logoUrl}
                size={300}
                className="max-w-62"
              />
            </div>
            <div className="mt-3 flex items-start gap-2 rounded-xl bg-secondary/50 px-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
                  <Eye className="size-3.5 text-primary" />
                  {created ? "Dữ liệu QR đã lưu" : "Bản xem trước"}
                </p>
                <p className="mono mt-1 truncate text-[11px] text-foreground/75" title={data}>
                  {data}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Sao chép dữ liệu QR"
                onClick={() => void copyData()}
              >
                {copied ? (
                  <Check className="text-success" />
                ) : (
                  <ClipboardCopy />
                )}
              </Button>
            </div>
            <p aria-live="polite" className="sr-only">
              {copied ? "Đã sao chép dữ liệu QR" : ""}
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
                Đang hiển thị dữ liệu mẫu
              </p>
            )}
            <QrScanPreview
              type={type}
              content={scanPreview.content}
              assetUrls={scanPreview.assetUrls}
              design={design}
              data={data}
              label={TYPE_LABELS[type]}
            />
          </div>
        )}
        <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
          {mode === "qr"
            ? "File tải xuống dùng đúng bản vẽ này, không lệch một pixel."
            : "Nội dung bạn nhập sẽ thay từng phần dữ liệu mẫu ngay lập tức."}
        </p>
      </CardContent>
    </Card>
  );
}

export default function QrWizard({
  workspaceId,
  tier = "free",
  publicMode = false,
}: {
  workspaceId: string;
  tier?: Tier;
  publicMode?: boolean;
}) {
  const limits = PLANS[tier];
  const [step, setStep] = useState<Step>(1);
  const [maxStep, setMaxStep] = useState<Step>(1);
  const [state, setState] = useState(createInitialWizardState);
  const [designLogo, setDesignLogo] = useState<UploadedAsset>();
  const [folders, setFolders] = useState<Array<{ id: string; name: string }>>(
    [],
  );
  const [newFolderName, setNewFolderName] = useState("");
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewMode, setPreviewMode] = useState<PreviewMode>("qr");
  const [lockedPeek, setLockedPeek] = useState<QrContentType | null>(null);
  const [appOrigin, setAppOrigin] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState<CreatedQr | null>(null);
  const [exportSize, setExportSize] = useState(() => defaultDownloadSize(tier));
  const [downloadLoading, setDownloadLoading] =
    useState<QrDownloadFormat | null>(null);
  const [pendingDraft, setPendingDraft] = useState<WizardState | null>(null);
  const [authRequired, setAuthRequired] = useState(false);

  useEffect(() => {
    setAppOrigin(window.location.origin);
    const draft = draftWizardState(readQrDraft() ?? {}, limits.qrContentTypes);
    if (draft) setPendingDraft(draft);
    if (workspaceId) {
      void fetch(`/api/workspaces/${workspaceId}/folders`)
        .then((response) => (response.ok ? response.json() : null))
        .then((result) => {
          if (Array.isArray(result?.folders)) setFolders(result.folders);
        })
        .catch(() => {});
    }
  }, [limits.qrContentTypes, workspaceId]);

  function restoreDraft() {
    if (!pendingDraft) return;
    setState(pendingDraft);
    setPendingDraft(null);
    setStep(4);
    setMaxStep(4);
    setErrors([]);
    setAuthRequired(false);
  }

  const updateState = (patch: Partial<WizardState>) =>
    setState((current) => ({ ...current, ...patch }));
  const updateAdvanced = (patch: Partial<WizardAdvanced>) =>
    setState((current) => ({
      ...current,
      advanced: { ...current.advanced, ...patch },
    }));
  const updateDesign = (patch: Partial<QrDesign>) => {
    if ("dots" in patch || "cornerSquare" in patch || "cornerDot" in patch)
      setPreviewMode("qr");
    setState((current) => ({
      ...current,
      design: { ...current.design, ...patch },
    }));
  };
  const updateContents = (contents: WizardContents) =>
    setState((current) => ({ ...current, contents }));

  // Loại ngoài gói chỉ đổi khung xem trước, không ghi vào state.type nên
  // validate và submit vẫn chạy trên loại thật đang chọn.
  const previewType = lockedPeek ?? state.type;
  const previewData =
    created?.qrData ?? getPreviewQrData(previewType, state.contents, appOrigin);
  const deferredData = useDeferredValue(previewData);
  const deferredDesign = useDeferredValue(state.design);
  const deferredContents = useDeferredValue(state.contents);
  const scanPreview = buildPreviewContent(previewType, deferredContents);
  const Heading = publicMode ? "h2" : "h1";
  const Content = publicMode ? "div" : "main";

  function selectType(type: QrContentType) {
    updateState({ type });
    setLockedPeek(null);
    setCreated(null);
    setErrors([]);
  }

  function peekLockedType(type: QrContentType) {
    setLockedPeek(type);
    // Giá trị của việc xem thử nằm ở trang sau khi quét, không phải ảnh mã.
    setPreviewMode("scan");
    setPreviewOpen(true);
  }

  function goTo(next: Step) {
    if (next > maxStep || created) return;
    setLockedPeek(null);
    setErrors([]);
    startTransition(() => setStep(next));
  }

  function nextStep() {
    if (step === 2) {
      const contentErrors = validateWizardContent(state.type, state.contents, {
        allowPendingUploads: publicMode,
      });
      if (contentErrors.length) {
        setErrors(contentErrors);
        return;
      }
    }
    const next = Math.min(4, step + 1) as Step;
    setLockedPeek(null);
    if (next === 4 && !state.name.trim())
      updateState({ name: TYPE_LABELS[state.type] });
    setErrors([]);
    setMaxStep((current) => Math.max(current, next) as Step);
    startTransition(() => setStep(next));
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
      setErrors(["Không thể tạo thư mục. Vui lòng thử lại."]);
    } finally {
      setCreatingFolder(false);
    }
  }

  async function submit() {
    const nextErrors = validateWizardContent(state.type, state.contents, {
      allowPendingUploads: publicMode,
    });
    if (!state.name.trim()) nextErrors.unshift("Nhập tên mã QR.");
    if (
      state.type !== "wifi" &&
      state.advanced.passwordEnabled &&
      !state.advanced.password
    )
      nextErrors.push("Nhập mật khẩu bảo vệ QR.");
    if (
      state.type !== "wifi" &&
      state.advanced.expiryEnabled &&
      !state.advanced.expiresAt
    )
      nextErrors.push("Chọn ngày hết hạn.");
    if (state.advanced.fallbackUrl) {
      try {
        const fallback = new URL(state.advanced.fallbackUrl);
        if (!["http:", "https:"].includes(fallback.protocol)) throw new Error();
      } catch {
        nextErrors.push("URL dự phòng chưa hợp lệ.");
      }
    }
    if (nextErrors.length) {
      setErrors(nextErrors);
      return;
    }

    if (publicMode) {
      if (!saveQrDraft(state)) {
        setErrors(["Không thể lưu bản nháp trên thiết bị này. Hãy bật bộ nhớ trình duyệt rồi thử lại."]);
        return;
      }
      setAuthRequired(true);
      setErrors([]);
      return;
    }

    setSubmitting(true);
    setErrors([]);
    try {
      const body: Record<string, unknown> = {
        name: state.name.trim(),
        contentType: state.type,
        content: buildContentPayload(state.type, state.contents),
        design: state.design,
        folderId: state.advanced.folderId || undefined,
        tags: state.advanced.tags
          .split(",")
          .map((tag) => tag.trim())
          .filter(Boolean),
      };
      if (state.type !== "wifi") {
        if (state.advanced.passwordEnabled)
          body.password = state.advanced.password;
        if (state.advanced.expiryEnabled)
          body.expiresAt = state.advanced.expiresAt;
        if (state.advanced.scanLimitEnabled)
          body.scanLimit = state.advanced.scanLimit;
        if (state.advanced.fallbackUrl)
          body.fallbackUrl = state.advanced.fallbackUrl;
      }
      const response = await fetch(`/api/workspaces/${workspaceId}/qr`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        const message =
          result.error === "QuotaExceededError"
            ? "Tài khoản đã đạt giới hạn số mã QR của gói hiện tại."
            : "Không thể tạo mã QR. Kiểm tra lại nội dung và thử lại.";
        throw new Error(message);
      }
      setCreated({ id: result.id, slug: result.slug, qrData: result.qrData });
      clearQrDraft();
    } catch (error) {
      setErrors([
        error instanceof Error ? error.message : "Không thể tạo mã QR.",
      ]);
    } finally {
      setSubmitting(false);
    }
  }

  async function download(format: QrDownloadFormat) {
    if (!created) return;
    setDownloadLoading(format);
    try {
      await downloadStyledQr({
        data: created.qrData,
        design: state.design,
        logoUrl: designLogo?.url,
        name: state.name,
        format,
        size: exportSize,
        tier,
      });
    } catch {
      setErrors(["Không thể xuất file QR. Vui lòng thử lại."]);
    } finally {
      setDownloadLoading(null);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-5 p-4 sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link
            href={publicMode ? "/" : `/workspaces/${workspaceId}/qr`}
            className="mb-2 inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" /> {publicMode ? "Trang chủ" : "Mã QR"}
          </Link>
          <Heading
            id={publicMode ? "home-qr-heading" : undefined}
            className="text-2xl font-semibold tracking-tight sm:text-3xl"
          >
            Tạo mã QR mới
          </Heading>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Nội dung linh hoạt, thiết kế đồng nhất và trang đích tối ưu mobile.
          </p>
        </div>
        <Badge variant="outline" className="gap-1.5">
          <QrCode className="size-3.5" /> {TYPE_LABELS[state.type]}
        </Badge>
      </header>

      {pendingDraft && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4" role="status">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">Tìm thấy bản nháp từ trang chủ</p>
            <p className="mt-1 text-xs text-muted-foreground">Khôi phục để tiếp tục ở bước xác nhận. Bạn vẫn có thể chỉnh sửa trước khi lưu.</p>
          </div>
          <Button type="button" size="sm" onClick={restoreDraft}>Khôi phục</Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => { clearQrDraft(); setPendingDraft(null); }}>Bỏ qua</Button>
        </div>
      )}

      {authRequired && (
        <div className="rounded-xl border border-primary/30 bg-primary/5 p-4" role="status">
          <p className="text-sm font-semibold">Bản nháp đã được giữ lại</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">Đăng nhập hoặc đăng ký để chọn workspace và tạo mã QR. Các trường bí mật sẽ cần nhập lại sau khi xác thực.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href={`/register?next=${PUBLIC_AUTH_NEXT}`} className={cn(buttonVariants({ size: "sm" }))}>Đăng ký miễn phí <ArrowRight /></Link>
            <Link href={`/login?next=${PUBLIC_AUTH_NEXT}`} className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>Đăng nhập</Link>
          </div>
        </div>
      )}

      <Stepper step={step} maxStep={maxStep} onSelect={goTo} />

      <Button
        type="button"
        variant="outline"
        className="justify-center lg:hidden"
        onClick={() => setPreviewOpen((open) => !open)}
      >
        <Eye /> {previewOpen ? "Ẩn xem trước" : "Hiện xem trước"}
      </Button>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_350px]">
        <Content className="min-w-0 rounded-2xl border bg-background p-4 shadow-sm sm:p-6">
          {step === 1 && (
            <TypeSelector
              value={state.type}
              onChange={selectType}
              workspaceId={workspaceId}
              publicMode={publicMode}
              allowedTypes={limits.qrContentTypes}
              lockedPeek={lockedPeek}
              onLockedPeek={peekLockedType}
            />
          )}
          {step === 2 && (
            <div className="grid gap-5">
              <div>
                <Badge variant="outline" className="mb-3">
                  Bước 2 · {TYPE_LABELS[state.type]}
                </Badge>
                <h2 className="text-2xl font-semibold tracking-tight">
                  Thêm nội dung
                </h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  Các trường bắt buộc sẽ được kiểm tra trước khi sang bước thiết
                  kế.
                </p>
              </div>
              <ContentForm
                type={state.type}
                contents={state.contents}
                workspaceId={workspaceId}
                publicMode={publicMode}
                onChange={updateContents}
              />
            </div>
          )}
          {step === 3 && (
            <DesignStep
              workspaceId={workspaceId}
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
            />
          )}

          {errors.length > 0 && (
            <div
              role="alert"
              data-testid="wizard-errors"
              className="mt-5 rounded-xl border border-destructive/30 bg-destructive/8 p-3 text-sm text-destructive"
            >
              {errors.map((error) => (
                <p key={error}>{error}</p>
              ))}
            </div>
          )}

          <footer className="mt-6 flex items-center justify-between gap-3 border-t pt-4">
            <Button
              type="button"
              variant="ghost"
              disabled={step === 1 || Boolean(created)}
              onClick={() => goTo((step - 1) as Step)}
            >
              <ArrowLeft /> Quay lại
            </Button>
            {step < 4 ? (
              <Button type="button" onClick={nextStep}>
                Tiếp tục <ArrowRight />
              </Button>
            ) : !created ? (
              <Button
                type="button"
                onClick={() => void submit()}
                disabled={submitting || authRequired}
              >
                {submitting ? <Loader2 className="animate-spin" /> : <Check />}
                {submitting ? "Đang tạo..." : authRequired ? "Đã lưu bản nháp" : publicMode ? "Lưu và đăng nhập" : "Tạo mã QR"}
              </Button>
            ) : (
              <span className="text-xs font-medium text-success">
                Đã lưu thành công
              </span>
            )}
          </footer>
        </Content>

        <aside
          className={cn(
            "lg:sticky lg:top-5",
            !previewOpen && "hidden lg:block",
          )}
        >
          <PreviewPanel
            type={previewType}
            name={lockedPeek ? "" : state.name}
            data={deferredData}
            design={deferredDesign}
            logoUrl={designLogo?.url}
            created={Boolean(created)}
            mode={previewMode}
            scanPreview={scanPreview}
            locked={Boolean(lockedPeek)}
            onMode={setPreviewMode}
          />
        </aside>
      </div>
    </div>
  );
}
