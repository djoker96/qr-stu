"use client";

import {
  cloneElement,
  isValidElement,
  useEffect,
  useId,
  useRef,
  useState,
  type DragEvent,
  type ReactNode,
} from "react";
import Image from "next/image";
import {
  ArrowDown,
  ArrowUp,
  FileText,
  GripVertical,
  Loader2,
  Plus,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ColorPicker } from "@/components/ui/color-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { useOptionalLocale } from "@/lib/intl-client";
import { dashboardText } from "@/lib/dashboard-copy";
import {
  BIO_SOCIAL_PLATFORMS,
  DEFAULT_BIO_CONTACT_BUTTON_COLOR,
  DEFAULT_BIO_CONTACT_ICON_COLOR,
  DEFAULT_LINKS_HEADER_COLOR,
  DEFAULT_PDF_BACKGROUND_COLOR,
  DEFAULT_URL,
  newItemId,
  type ContactItem,
  type LandingWidget,
  type LinkItem,
  type MenuItem,
  type MenuSection,
  type QrContentType,
  type SocialItem,
  type UploadedAsset,
  type WizardContents,
} from "./wizard-model";
import { createPdfThumbnail } from "./pdf-thumbnail";
import { parseUtmUrl, updateUtmParameter, TRACKING_FIELDS } from "./utm";

const textareaClass =
  "min-h-24 w-full resize-y rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none transition focus:border-ring focus:ring-3 focus:ring-ring/30";
const selectClass =
  "h-8 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus:border-ring focus:ring-3 focus:ring-ring/30";

// Keep landing colors aligned with the presets shown in the Design step.
const LANDING_BACKGROUND_COLORS = [
  "#ffffff",
  "#f8fafc",
  "#fef3c7",
  "#ecfccb",
  "#e0f2fe",
];
const LANDING_TEXT_COLORS = [
  "#17202a",
  "#1d4ed8",
  "#0f766e",
  "#9a3412",
  "#be123c",
  "#365314",
  "#ffffff",
];
const LINKS_HEADER_COLORS = [
  DEFAULT_LINKS_HEADER_COLOR,
  "#2563eb",
  "#f97316",
  "#e11d48",
  "#7c3aed",
  "#111827",
  "#ffffff",
];
const BIO_CONTACT_BUTTON_COLORS = [
  DEFAULT_BIO_CONTACT_BUTTON_COLOR,
  "#2563eb",
  "#f97316",
  "#e11d48",
  "#7c3aed",
  "#111827",
  "#ffffff",
];
const BIO_CONTACT_ICON_COLORS = [
  DEFAULT_BIO_CONTACT_ICON_COLOR,
  "#ffffff",
  "#17202a",
  "#2563eb",
  "#e11d48",
  "#7c3aed",
  "#111827",
];
const PDF_THEME_COLORS = [
  DEFAULT_PDF_BACKGROUND_COLOR,
  "#2563eb",
  "#7c3aed",
  "#111827",
  "#0f766e",
  "#f97316",
  "#ffffff",
];

export function useBrandColors(workspaceId: string) {
  const [brandColors, setBrandColors] = useState<string[]>([]);

  useEffect(() => {
    if (!workspaceId) return;
    fetch(`/api/workspaces/${workspaceId}/branding`)
      .then((response) => response.json())
      .then((data) => {
        if (Array.isArray(data.brandColors)) setBrandColors(data.brandColors);
      })
      .catch(() => {});
  }, [workspaceId]);

  const saveBrandColors = (colors: string[]) => {
    setBrandColors(colors);
    if (!workspaceId) return;
    fetch(`/api/workspaces/${workspaceId}/branding`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ brandColors: colors }),
    }).catch(() => {});
  };

  return { brandColors, saveBrandColors };
}

function GuestFileGate({ label }: { label: string }) {
  const locale = useOptionalLocale();
  const tx = (value: string, vars?: Record<string, string | number>) => dashboardText(locale, value, vars);
  return (
    <div className="rounded-xl border border-primary/30 bg-primary/5 p-4">
      <p className="text-sm font-semibold">{tx("{label} cần đăng nhập", { label })}</p>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
        {tx("File chỉ được tải vào workspace sau khi xác thực. Các trường văn bản sẽ được giữ trong bản nháp; bạn sẽ tải file sau khi đăng nhập.")}
      </p>
      <p className="mt-3 text-xs font-semibold text-primary">{tx("Tiếp tục đến bước cuối để đăng nhập và tải file an toàn.")}</p>
    </div>
  );
}

function Field({
  label,
  required,
  hint,
  children,
  className,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  const locale = useOptionalLocale();
  const tx = (value: string) => dashboardText(locale, value);
  const generatedId = useId();
  const isLabelledControl = isValidElement<{ id?: string }>(children) &&
    (children.type === Input || children.type === "textarea" || children.type === "select");
  const controlId = isLabelledControl ? (children.props.id ?? generatedId) : undefined;
  return (
    <div className={cn("grid gap-2", className)}>
      <Label htmlFor={controlId}>
        {tx(label)}
        {required && <span className="text-destructive">*</span>}
      </Label>
      {isLabelledControl ? cloneElement(children, { id: controlId }) : children}
      {hint && (
        <p className="text-xs leading-relaxed text-muted-foreground">{tx(hint)}</p>
      )}
    </div>
  );
}

function FormSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  const locale = useOptionalLocale();
  const tx = (value: string) => dashboardText(locale, value);
  return (
    <section className="rounded-xl border border-border/80 bg-card p-4 sm:p-5">
      <div className="mb-4">
        <h3 className="text-sm font-semibold">{tx(title)}</h3>
        {description && (
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {tx(description)}
          </p>
        )}
      </div>
      <div className="grid gap-4">{children}</div>
    </section>
  );
}

function LandingColorField({
  label,
  value,
  colors,
  brandColors,
  onSaveBrandColors,
  onChange,
}: {
  label: string;
  value: string;
  colors: string[];
  brandColors: string[];
  onSaveBrandColors: (colors: string[]) => void;
  onChange: (value: string) => void;
}) {
  const locale = useOptionalLocale();
  const tx = (value: string) => dashboardText(locale, value);
  return (
    <Field label={label}>
      <ColorPicker
        label={tx(label)}
        value={value}
        onChange={onChange}
        recentColors={colors}
        brandColors={brandColors}
        onSaveBrandColors={onSaveBrandColors}
      />
    </Field>
  );
}

function PdfThemeColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const locale = useOptionalLocale();
  const tx = (value: string) => dashboardText(locale, value);
  return (
    <Field label={label}>
      <ColorPicker
        label={tx(label)}
        value={value}
        onChange={onChange}
        recentColors={PDF_THEME_COLORS}
      />
    </Field>
  );
}

function AssetUploader({
  workspaceId,
  accept,
  multiple = false,
  maxFiles = 1,
  label,
  onUploaded,
}: {
  workspaceId: string;
  accept: string;
  multiple?: boolean;
  maxFiles?: number;
  label: string;
  onUploaded: (assets: UploadedAsset[]) => void;
}) {
  const locale = useOptionalLocale();
  const tx = (value: string) => dashboardText(locale, value);
  const inputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setLoading(true);
    setError("");
    try {
      const assets: UploadedAsset[] = [];
      for (const file of [...files].slice(0, maxFiles)) {
        assets.push(await uploadWorkspaceAsset(workspaceId, file));
      }
      onUploaded(assets);
    } catch (uploadError) {
      setError(
        uploadError instanceof Error && uploadError.message.includes("10MB")
          ? tx("Tệp vượt quá giới hạn 10 MB.")
          : tx("Không thể tải tệp lên. Vui lòng thử lại."),
      );
    } finally {
      setLoading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="grid gap-2">
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className="sr-only"
        onChange={(event) => void upload(event.target.files)}
      />
      <Button
        type="button"
        variant="outline"
        className="h-11 justify-center border-dashed"
        onClick={() => inputRef.current?.click()}
        disabled={loading}
      >
        {loading ? <Loader2 className="animate-spin" /> : <UploadCloud />}
        {loading ? tx("Đang tải lên...") : tx(label)}
      </Button>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export async function uploadWorkspaceAsset(
  workspaceId: string,
  file: File,
): Promise<UploadedAsset> {
  const formData = new FormData();
  formData.append("file", file);
  const response = await fetch(`/api/workspaces/${workspaceId}/files`, {
    method: "POST",
    body: formData,
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.file?.id) {
    const message = response.status === 413
      ? "file exceeds 10MB limit"
      : String(result.error || "upload_failed");
    throw new Error(message);
  }
  return {
    id: result.file.id,
    name: result.file.originalName || file.name,
    mimeType: result.file.mimeType || file.type,
    sizeBytes: result.file.sizeBytes ?? file.size,
    url: result.file.downloadUrl || `/api/files/${result.file.id}`,
  };
}

export async function replaceWorkspaceAsset(
  workspaceId: string,
  fileId: string,
  file: File,
): Promise<UploadedAsset> {
  const formData = new FormData();
  formData.append("file", file);
  const response = await fetch(`/api/workspaces/${workspaceId}/files/${fileId}`, {
    method: "PATCH",
    body: formData,
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.file?.id) throw new Error(String(result.error || "replace_failed"));
  return {
    id: result.file.id,
    name: result.file.originalName || file.name,
    mimeType: result.file.mimeType || file.type,
    sizeBytes: result.file.sizeBytes ?? file.size,
    url: result.file.downloadUrl || `/api/files/${result.file.id}`,
  };
}

function AssetPreview({
  asset,
  onRemove,
  image = false,
}: {
  asset: UploadedAsset;
  onRemove: () => void;
  image?: boolean;
}) {
  const locale = useOptionalLocale();
  const tx = (value: string, vars?: Record<string, string | number>) => dashboardText(locale, value, vars);
  return (
    <div className="flex items-center gap-3 rounded-lg border bg-secondary/35 p-2.5">
      {image ? (
        <Image
          src={asset.url}
          alt=""
          width={48}
          height={48}
          unoptimized
          className="size-12 rounded-md border bg-background object-cover"
        />
      ) : (
        <span className="grid size-12 place-items-center rounded-md bg-background text-muted-foreground">
          <FileText />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{asset.name}</p>
        <p className="text-xs text-muted-foreground">
          {(asset.sizeBytes / 1024 / 1024).toFixed(2)} MB
        </p>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={tx("Bỏ {name}", { name: asset.name })}
        onClick={onRemove}
      >
        <X />
      </Button>
    </div>
  );
}

export function SingleAssetField({
  workspaceId,
  value,
  accept,
  label,
  image,
  onChange,
}: {
  workspaceId: string;
  value?: UploadedAsset;
  accept: string;
  label: string;
  image?: boolean;
  onChange: (asset: UploadedAsset | undefined) => void;
}) {
  if (!workspaceId && !value) return <GuestFileGate label={label} />;
  return value ? (
    <AssetPreview
      asset={value}
      image={image}
      onRemove={() => onChange(undefined)}
    />
  ) : (
    <AssetUploader
      workspaceId={workspaceId}
      accept={accept}
      label={label}
      onUploaded={(assets) => onChange(assets[0])}
    />
  );
}

function PdfAssetField({
  workspaceId,
  file,
  thumbnail,
  onChange,
}: {
  workspaceId: string;
  file?: UploadedAsset;
  thumbnail?: UploadedAsset;
  onChange: (file: UploadedAsset | undefined, thumbnail: UploadedAsset | undefined) => void;
}) {
  const locale = useOptionalLocale();
  const tx = (value: string) => dashboardText(locale, value);
  const inputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function upload(files: FileList | null) {
    const selectedFile = files?.[0];
    if (!selectedFile) return;
    setLoading(true);
    setError("");
    setNotice("");

    if (selectedFile.type !== "application/pdf" && !/\.pdf$/i.test(selectedFile.name)) {
      setError(tx("Chỉ chấp nhận tệp PDF."));
      setLoading(false);
      return;
    }

    let thumbnailFile: File | undefined;
    try {
      thumbnailFile = await createPdfThumbnail(selectedFile);
    } catch {
      setNotice(tx("Không thể tạo thumbnail trang đầu; hệ thống sẽ dùng ảnh PDF mặc định."));
    }

    try {
      const pdfAsset = await uploadWorkspaceAsset(workspaceId, selectedFile);
      let thumbnailAsset: UploadedAsset | undefined;
      if (thumbnailFile) {
        try {
          thumbnailAsset = await uploadWorkspaceAsset(workspaceId, thumbnailFile);
        } catch {
          setNotice(tx("Không tải được thumbnail; hệ thống sẽ dùng ảnh PDF mặc định."));
        }
      }
      onChange(pdfAsset, thumbnailAsset);
    } catch (uploadError) {
      setError(
        uploadError instanceof Error && uploadError.message.includes("10MB")
          ? tx("Tệp vượt quá giới hạn 10 MB.")
          : tx("Không thể tải tệp PDF lên. Vui lòng thử lại."),
      );
    } finally {
      setLoading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  if (!workspaceId && !file) return <GuestFileGate label="Tải tệp PDF" />;
  if (file) {
    return (
      <div className="grid gap-2">
        <AssetPreview asset={file} onRemove={() => onChange(undefined, undefined)} />
        {thumbnail && (
          <p className="text-xs text-muted-foreground">{tx("Đã tạo thumbnail trang đầu của PDF.")}</p>
        )}
        {notice && <p className="text-xs text-muted-foreground">{notice}</p>}
      </div>
    );
  }

  return (
    <div className="grid gap-2">
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="sr-only"
        onChange={(event) => void upload(event.target.files)}
      />
      <Button
        type="button"
        variant="outline"
        className="h-11 justify-center border-dashed"
        onClick={() => inputRef.current?.click()}
        disabled={loading}
      >
        {loading ? <Loader2 className="animate-spin" /> : <UploadCloud />}
        {loading ? tx("Đang xử lý PDF...") : tx("Tải tệp PDF")}
      </Button>
      {notice && <p className="text-xs text-muted-foreground">{notice}</p>}
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

function moveItem<T>(items: T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction;
  if (target < 0 || target >= items.length) return items;
  const next = [...items];
  [next[index], next[target]] = [next[target]!, next[index]!];
  return next;
}

function ImageCollection({
  workspaceId,
  images,
  onChange,
  max = 10,
  label = "Tải hình ảnh",
}: {
  workspaceId: string;
  images: UploadedAsset[];
  onChange: (images: UploadedAsset[]) => void;
  max?: number;
  label?: string;
}) {
  const locale = useOptionalLocale();
  const tx = (value: string) => dashboardText(locale, value);
  if (!workspaceId) return <GuestFileGate label={label} />;
  return (
    <div className="grid gap-3">
      {images.length < max && (
        <AssetUploader
          workspaceId={workspaceId}
          accept="image/*"
          multiple
          maxFiles={max - images.length}
          label={images.length ? `${tx("Thêm ảnh")} (${images.length}/${max})` : label}
          onUploaded={(assets) =>
            onChange([...images, ...assets].slice(0, max))
          }
        />
      )}
      <div className="grid gap-2 sm:grid-cols-2">
        {images.map((image, index) => (
          <div
            key={image.id}
            className="flex items-center gap-2 rounded-lg border bg-secondary/30 p-2"
          >
            <Image
              src={image.url}
              alt=""
              width={56}
              height={56}
              unoptimized
              className="size-14 rounded-md object-cover"
            />
            <span className="min-w-0 flex-1 truncate text-xs font-medium">
              {image.name}
            </span>
            <div className="grid gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label={`${tx("Đưa ảnh lên")} ${image.name}`}
                disabled={index === 0}
                onClick={() => onChange(moveItem(images, index, -1))}
              >
                <ArrowUp />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label={`${tx("Đưa ảnh xuống")} ${image.name}`}
                disabled={index === images.length - 1}
                onClick={() => onChange(moveItem(images, index, 1))}
              >
                <ArrowDown />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label={`${tx("Xoá ảnh")} ${image.name}`}
                onClick={() =>
                  onChange(images.filter((item) => item.id !== image.id))
                }
              >
                <Trash2 />
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const SOCIAL_PLATFORMS = [
  "Facebook",
  "Instagram",
  "TikTok",
  "YouTube",
  "LinkedIn",
  "Zalo",
  "X",
  "WhatsApp",
  "Telegram",
  "Website",
];

function SocialList({
  items,
  onChange,
  platforms = SOCIAL_PLATFORMS,
  initialUrl = "https://",
}: {
  items: SocialItem[];
  onChange: (items: SocialItem[]) => void;
  platforms?: readonly string[];
  initialUrl?: string;
}) {
  const locale = useOptionalLocale();
  const tx = (value: string) => dashboardText(locale, value);
  return (
    <div className="grid gap-2">
      {items.map((item, index) => (
        <div
          key={item.id}
          className="grid gap-2 rounded-lg border p-3 sm:grid-cols-[140px_1fr_auto] sm:items-center"
        >
          <select
            className={selectClass}
            aria-label={`${tx("Nền tảng social")} ${index + 1}`}
            value={item.platform}
            onChange={(event) =>
              onChange(
                items.map((row) =>
                  row.id === item.id
                    ? { ...row, platform: event.target.value }
                    : row,
                ),
              )
            }
          >
            {platforms.map((platform) => (
              <option key={platform}>{platform}</option>
            ))}
          </select>
          <Input
            aria-label={`${tx("URL social")} ${index + 1}`}
            type="url"
            placeholder="https://..."
            value={item.url}
            onChange={(event) =>
              onChange(
                items.map((row) =>
                  row.id === item.id
                    ? { ...row, url: event.target.value }
                    : row,
                ),
              )
            }
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`${tx("Xoá social")} ${index + 1}`}
            onClick={() => onChange(items.filter((row) => row.id !== item.id))}
          >
            <Trash2 />
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        className="justify-center"
        onClick={() =>
          onChange([
            ...items,
            { id: newItemId("social"), platform: "Facebook", url: initialUrl },
          ])
        }
      >
        <Plus /> {tx("Thêm mạng xã hội")}
      </Button>
    </div>
  );
}

function LinkList({
  items,
  onChange,
  required = true,
}: {
  items: LinkItem[];
  onChange: (items: LinkItem[]) => void;
  required?: boolean;
}) {
  const locale = useOptionalLocale();
  const tx = (value: string, vars?: Record<string, string | number>) => dashboardText(locale, value, vars);
  return (
    <div className="grid gap-2">
      {items.map((item, index) => (
        <div
          key={item.id}
          className="grid gap-3 rounded-lg border bg-secondary/20 p-3 sm:grid-cols-[1fr_1.5fr_auto] sm:items-end"
        >
          <Field label={tx("Tên liên kết {index}", { index: index + 1 })} required={required} className="min-w-0 gap-1.5">
            <Input
              aria-label={tx("Tên liên kết {index}", { index: index + 1 })}
              placeholder={tx("Ví dụ: Trang chủ")}
              value={item.label}
              onChange={(event) =>
                onChange(
                  items.map((row) =>
                    row.id === item.id
                      ? { ...row, label: event.target.value }
                      : row,
                  ),
                )
              }
            />
          </Field>
          <Field label={tx("URL liên kết {index}", { index: index + 1 })} required={required} className="min-w-0 gap-1.5">
            <Input
              aria-label={tx("URL liên kết {index}", { index: index + 1 })}
              type="url"
              placeholder={DEFAULT_URL}
              value={item.url}
              onChange={(event) =>
                onChange(
                  items.map((row) =>
                    row.id === item.id
                      ? { ...row, url: event.target.value }
                      : row,
                  ),
                )
              }
            />
          </Field>
          <div className="flex gap-1 sm:pb-0.5">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={tx("Đưa liên kết {index} lên", { index: index + 1 })}
              disabled={index === 0}
              onClick={() => onChange(moveItem(items, index, -1))}
            >
              <ArrowUp />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={tx("Đưa liên kết {index} xuống", { index: index + 1 })}
              disabled={index === items.length - 1}
              onClick={() => onChange(moveItem(items, index, 1))}
            >
              <ArrowDown />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={tx("Xoá liên kết {index}", { index: index + 1 })}
              onClick={() =>
                onChange(items.filter((row) => row.id !== item.id))
              }
            >
              <Trash2 />
            </Button>
          </div>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        className="justify-center"
        onClick={() =>
          onChange([
            ...items,
            { id: newItemId("link"), label: "", url: DEFAULT_URL },
          ])
        }
      >
        <Plus /> {tx("Thêm liên kết")}
      </Button>
    </div>
  );
}

function ContactList({
  items,
  type,
  onChange,
}: {
  items: ContactItem[];
  type: "tel" | "email" | "url" | "text";
  onChange: (items: ContactItem[]) => void;
}) {
  const locale = useOptionalLocale();
  const tx = (value: string) => dashboardText(locale, value);
  const titleKey =
    type === "tel"
      ? "điện thoại"
      : type === "email"
        ? "email"
        : type === "url"
          ? "website"
          : "thông tin";
  const title = tx(titleKey);
  return (
    <div className="grid gap-2">
      {items.map((item, index) => (
        <div
          key={item.id}
          className="grid gap-2 sm:grid-cols-[140px_1fr_auto] sm:items-center"
        >
          <Input
            aria-label={`${tx("Nhãn")} ${title} ${index + 1}`}
            placeholder={tx("Nhãn")}
            value={item.label}
            onChange={(event) =>
              onChange(
                items.map((row) =>
                  row.id === item.id
                    ? { ...row, label: event.target.value }
                    : row,
                ),
              )
            }
          />
          <Input
            aria-label={`${title} ${index + 1}`}
            type={type}
            placeholder={type === "url" ? "https://..." : type === "text" ? tx("Giá trị") : ""}
            value={item.value}
            onChange={(event) =>
              onChange(
                items.map((row) =>
                  row.id === item.id
                    ? { ...row, value: event.target.value }
                    : row,
                ),
              )
            }
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`${tx("Xoá")} ${title} ${index + 1}`}
            onClick={() => onChange(items.filter((row) => row.id !== item.id))}
          >
            <Trash2 />
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="w-fit"
        onClick={() =>
          onChange([
            ...items,
            {
              id: newItemId(titleKey),
              label: "",
              value: type === "url" ? DEFAULT_URL : "",
            },
          ])
        }
      >
        <Plus /> {tx("Thêm")} {title}
      </Button>
    </div>
  );
}

function updateContents<K extends keyof WizardContents>(
  contents: WizardContents,
  type: K,
  patch: Partial<WizardContents[K]>,
): WizardContents {
  return { ...contents, [type]: { ...contents[type], ...patch } };
}

type LandingWidgetType = LandingWidget["type"];

const LANDING_WIDGET_LABELS: Record<LandingWidgetType, string> = {
  hero: "Hero",
  text: "Text",
  image: "Image",
  button: "CTA",
  links: "Link list",
  social: "Social",
  gallery: "Gallery",
  video: "Video",
  divider: "Divider",
  spacer: "Spacer",
  form: "Form",
  map: "Map",
};

function createLandingWidget(type: LandingWidgetType): LandingWidget {
  const id = newItemId(`landing-${type}`);
  switch (type) {
    case "hero":
      return { id, type, title: "Tiêu đề mới", subtitle: "Mô tả ngắn", background: "#2563eb", textColor: "#ffffff" };
    case "text":
      return { id, type, content: "Nội dung của bạn", align: "left" };
    case "image":
      return { id, type, image: undefined, src: "https://", alt: "Mô tả ảnh" };
    case "button":
      return { id, type, text: "Xem thêm", url: DEFAULT_URL, style: "solid", color: "#2563eb" };
    case "links":
      return { id, type, title: "Liên kết hữu ích", links: [{ id: newItemId("landing-link"), label: "Trang chủ", url: DEFAULT_URL }] };
    case "social":
      return { id, type, links: [{ id: newItemId("landing-social"), platform: "Instagram", url: "https://" }] };
    case "gallery":
      return { id, type, title: "Bộ sưu tập", images: [] };
    case "video":
      return { id, type, provider: "youtube", url: "https://youtu.be/", title: "Video giới thiệu" };
    case "divider":
      return { id, type, style: "solid" };
    case "spacer":
      return { id, type, size: "medium" };
    case "form":
      return { id, type, provider: "typeform", url: "https://form.typeform.com/to/", title: "Đăng ký nhận tin" };
    case "map":
      return { id, type, provider: "google", url: "https://www.google.com/maps/embed?pb=", title: "Vị trí cửa hàng" };
  }
}

function LandingWidgetFields({
  widget,
  workspaceId,
  brandColors,
  onSaveBrandColors,
  tx,
  patch,
}: {
  widget: LandingWidget;
  workspaceId: string;
  brandColors: string[];
  onSaveBrandColors: (colors: string[]) => void;
  tx: (value: string) => string;
  patch: (value: Record<string, unknown>) => void;
}) {
  switch (widget.type) {
    case "hero":
      return (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Tiêu đề" required><Input value={widget.title} onChange={(e) => patch({ title: e.target.value })} /></Field>
          <Field label="Mô tả"><Input value={widget.subtitle} onChange={(e) => patch({ subtitle: e.target.value })} /></Field>
          <LandingColorField label="Màu nền" value={widget.background} colors={LANDING_BACKGROUND_COLORS} brandColors={brandColors} onSaveBrandColors={onSaveBrandColors} onChange={(background) => patch({ background })} />
          <LandingColorField label="Màu chữ" value={widget.textColor} colors={LANDING_TEXT_COLORS} brandColors={brandColors} onSaveBrandColors={onSaveBrandColors} onChange={(textColor) => patch({ textColor })} />
        </div>
      );
    case "text":
      return <div className="grid gap-3 sm:grid-cols-[1fr_140px]"><Field label="Nội dung" required><textarea className={textareaClass} value={widget.content} onChange={(e) => patch({ content: e.target.value })} /></Field><Field label="Căn lề"><select className={selectClass} value={widget.align} onChange={(e) => patch({ align: e.target.value })}><option value="left">{tx("Trái")}</option><option value="center">{tx("Giữa")}</option><option value="right">{tx("Phải")}</option></select></Field></div>;
    case "image":
      return <div className="grid gap-3"><SingleAssetField workspaceId={workspaceId} value={widget.image} accept="image/*" label="Tải ảnh lên" image onChange={(image) => patch({ image })} /><div className="grid gap-3 sm:grid-cols-2"><Field label="URL ảnh ngoài"><Input type="url" value={widget.src} placeholder="https://..." onChange={(e) => patch({ src: e.target.value })} /></Field><Field label="Mô tả ảnh" required><Input value={widget.alt} onChange={(e) => patch({ alt: e.target.value })} /></Field></div></div>;
    case "button":
      return <div className="grid gap-3 sm:grid-cols-2"><Field label="Nhãn CTA" required><Input value={widget.text} onChange={(e) => patch({ text: e.target.value })} /></Field><Field label="URL" required><Input type="url" value={widget.url} placeholder={DEFAULT_URL} onChange={(e) => patch({ url: e.target.value })} /></Field><Field label="Kiểu nút"><select className={selectClass} value={widget.style} onChange={(e) => patch({ style: e.target.value })}><option value="solid">Solid</option><option value="outline">Outline</option><option value="ghost">Ghost</option></select></Field><Field label="Màu nút"><Input value={widget.color} onChange={(e) => patch({ color: e.target.value })} /></Field></div>;
    case "links":
      return <div className="grid gap-3"><Field label="Tiêu đề"><Input value={widget.title} onChange={(e) => patch({ title: e.target.value })} /></Field><LinkList items={widget.links} onChange={(links) => patch({ links })} /></div>;
    case "social":
      return <SocialList items={widget.links} onChange={(links) => patch({ links })} />;
    case "gallery":
      return <div className="grid gap-3"><Field label="Tiêu đề"><Input value={widget.title} onChange={(e) => patch({ title: e.target.value })} /></Field><ImageCollection workspaceId={workspaceId} images={widget.images} onChange={(images) => patch({ images })} /></div>;
    case "video":
      return <div className="grid gap-3 sm:grid-cols-2"><Field label="Nhà cung cấp"><select className={selectClass} value={widget.provider} onChange={(e) => patch({ provider: e.target.value })}><option value="youtube">YouTube</option><option value="vimeo">Vimeo</option></select></Field><Field label="Tiêu đề" required><Input value={widget.title} onChange={(e) => patch({ title: e.target.value })} /></Field><Field label="URL video" required hint="Chỉ YouTube hoặc Vimeo."><Input type="url" value={widget.url} placeholder="https://youtube.com/watch?v=..." onChange={(e) => patch({ url: e.target.value })} /></Field></div>;
    case "divider":
      return <Field label="Kiểu đường kẻ"><select className={selectClass} value={widget.style} onChange={(e) => patch({ style: e.target.value })}><option value="solid">{tx("Liền")}</option><option value="dashed">{tx("Đứt")}</option><option value="dotted">{tx("Chấm")}</option></select></Field>;
    case "spacer":
      return <Field label="Chiều cao"><select className={selectClass} value={widget.size} onChange={(e) => patch({ size: e.target.value })}><option value="small">{tx("Nhỏ")}</option><option value="medium">{tx("Vừa")}</option><option value="large">{tx("Lớn")}</option></select></Field>;
    case "form":
      return <div className="grid gap-3 sm:grid-cols-2"><Field label="Nhà cung cấp"><select className={selectClass} value={widget.provider} onChange={(e) => patch({ provider: e.target.value })}><option value="typeform">Typeform</option><option value="google-forms">Google Forms</option></select></Field><Field label="Tiêu đề" required><Input value={widget.title} onChange={(e) => patch({ title: e.target.value })} /></Field><Field label="URL form" required hint="Form chạy bằng embed ngoài; dữ liệu do nhà cung cấp xử lý."><Input type="url" value={widget.url} placeholder="https://form.typeform.com/to/..." onChange={(e) => patch({ url: e.target.value })} /></Field></div>;
    case "map":
      return <div className="grid gap-3 sm:grid-cols-2"><Field label="Tiêu đề" required><Input value={widget.title} onChange={(e) => patch({ title: e.target.value })} /></Field><Field label="Google Maps Embed URL" required hint="Dán URL dạng /maps/embed từ Google Maps."><Input type="url" value={widget.url} placeholder="https://www.google.com/maps/embed?pb=..." onChange={(e) => patch({ url: e.target.value })} /></Field></div>;
  }
}

function LandingEditor({
  workspaceId,
  value,
  onChange,
}: {
  workspaceId: string;
  value: WizardContents["landing"];
  onChange: (value: WizardContents["landing"]) => void;
}) {
  const locale = useOptionalLocale();
  const tx = (value: string, vars?: Record<string, string | number>) => dashboardText(locale, value, vars);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const { brandColors, saveBrandColors } = useBrandColors(workspaceId);
  const patchBlocks = (blocks: LandingWidget[]) => onChange({ ...value, blocks });
  const patchWidget = (id: string, patch: Record<string, unknown>) => patchBlocks(value.blocks.map((block) => block.id === id ? ({ ...block, ...patch } as LandingWidget) : block));
  const moveWidget = (id: string, direction: -1 | 1) => {
    const index = value.blocks.findIndex((block) => block.id === id);
    if (index < 0) return;
    const target = index + direction;
    if (target < 0 || target >= value.blocks.length) return;
    const blocks = [...value.blocks];
    [blocks[index], blocks[target]] = [blocks[target]!, blocks[index]!];
    patchBlocks(blocks);
  };
  const dropWidget = (event: DragEvent<HTMLDivElement>, targetId: string) => {
    event.preventDefault();
    if (!draggedId || draggedId === targetId) return;
    const from = value.blocks.findIndex((block) => block.id === draggedId);
    const to = value.blocks.findIndex((block) => block.id === targetId);
    if (from < 0 || to < 0) return;
    const blocks = [...value.blocks];
    const [moved] = blocks.splice(from, 1);
    if (moved) blocks.splice(to, 0, moved);
    patchBlocks(blocks);
    setDraggedId(null);
  };

  return (
    <div className="grid gap-4" data-testid="content-form-landing">
      <FormSection title="Trang landing" description="Các widget xếp theo chiều dọc, kéo thả trên máy tính hoặc dùng nút mũi tên trên mọi thiết bị.">
        <Field label="Tiêu đề trang" required><Input value={value.title} onChange={(e) => onChange({ ...value, title: e.target.value })} /></Field>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Font"><select className={selectClass} value={value.theme.fontFamily} onChange={(e) => onChange({ ...value, theme: { ...value.theme, fontFamily: e.target.value } })}><option>Inter</option><option>Arial</option><option>Georgia</option><option>system-ui</option></select></Field>
          <LandingColorField label="Màu nền" value={value.theme.bgColor} colors={LANDING_BACKGROUND_COLORS} brandColors={brandColors} onSaveBrandColors={saveBrandColors} onChange={(bgColor) => onChange({ ...value, theme: { ...value.theme, bgColor } })} />
          <LandingColorField label="Màu chữ" value={value.theme.textColor} colors={LANDING_TEXT_COLORS} brandColors={brandColors} onSaveBrandColors={saveBrandColors} onChange={(textColor) => onChange({ ...value, theme: { ...value.theme, textColor } })} />
        </div>
      </FormSection>
      <FormSection title="Thêm widget" description="Widget nhúng chỉ nhận các nhà cung cấp đã cho phép để đảm bảo an toàn.">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {(Object.keys(LANDING_WIDGET_LABELS) as LandingWidgetType[]).map((type) => <Button key={type} type="button" variant="outline" className="justify-center" onClick={() => patchBlocks([...value.blocks, createLandingWidget(type)])}><Plus />{tx(LANDING_WIDGET_LABELS[type])}</Button>)}
        </div>
      </FormSection>
      <div className="grid gap-3" aria-label={tx("Danh sách widget landing")}>
        {value.blocks.map((widget, index) => (
          <div key={widget.id} draggable onDragStart={(event) => { event.dataTransfer.effectAllowed = "move"; setDraggedId(widget.id); }} onDragEnd={() => setDraggedId(null)} onDragOver={(event) => { event.preventDefault(); event.dataTransfer.dropEffect = "move"; }} onDrop={(event) => dropWidget(event, widget.id)} className={cn("rounded-xl border bg-card p-4", draggedId === widget.id && "border-primary opacity-60")}>
            <div className="mb-4 flex items-center gap-2">
              <GripVertical className="size-4 shrink-0 cursor-grab text-muted-foreground" aria-hidden="true" />
              <h3 className="min-w-0 flex-1 text-sm font-semibold">{tx(LANDING_WIDGET_LABELS[widget.type])}</h3>
              <Button type="button" variant="ghost" size="icon-sm" aria-label={tx("Đưa widget {index} lên", { index: index + 1 })} disabled={index === 0} onClick={() => moveWidget(widget.id, -1)}><ArrowUp /></Button>
              <Button type="button" variant="ghost" size="icon-sm" aria-label={tx("Đưa widget {index} xuống", { index: index + 1 })} disabled={index === value.blocks.length - 1} onClick={() => moveWidget(widget.id, 1)}><ArrowDown /></Button>
              <Button type="button" variant="ghost" size="icon-sm" aria-label={tx("Xoá widget {index}", { index: index + 1 })} onClick={() => patchBlocks(value.blocks.filter((block) => block.id !== widget.id))}><Trash2 /></Button>
            </div>
            <LandingWidgetFields widget={widget} workspaceId={workspaceId} brandColors={brandColors} onSaveBrandColors={saveBrandColors} tx={tx} patch={(patch) => patchWidget(widget.id, patch)} />
          </div>
        ))}
        {value.blocks.length === 0 && <p className="rounded-lg border border-dashed p-5 text-center text-sm text-muted-foreground">{tx("Chưa có widget. Chọn một loại ở phía trên để bắt đầu.")}</p>}
      </div>
    </div>
  );
}

export function UtmBuilder({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const locale = useOptionalLocale();
  const tx = (text: string) => dashboardText(locale, text);
  const url = parseUtmUrl(value);
  const [open, setOpen] = useState(() =>
    TRACKING_FIELDS.some(([key]) => url?.searchParams.has(key)),
  );

  return (
    <details
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
      className="min-w-0 rounded-lg border p-3 sm:p-4"
      data-testid="utm-builder"
    >
      <summary className="cursor-pointer text-sm font-semibold focus-visible:outline-ring">
        {tx("Trình tạo UTM")}
      </summary>
      <UtmFields value={value} onChange={onChange} />
    </details>
  );
}

export function UtmFields({ value, onChange, modal = false }: {
  value: string;
  onChange: (value: string) => void;
  modal?: boolean;
}) {
  const locale = useOptionalLocale();
  const tx = (text: string) => dashboardText(locale, text);
  const id = useId();
  const url = parseUtmUrl(value);
  return (
    <div className="mt-4 grid min-w-0 gap-4">
      {!modal && <p id={`${id}-hint`} className="text-xs text-muted-foreground">
        {url
          ? tx("UTM tự cập nhật vào URL phía trên. Thu gọn không xóa thông số.")
          : tx("Nhập URL HTTP/HTTPS hợp lệ phía trên để thêm UTM.")}
      </p>}
      <fieldset
        disabled={!url}
        aria-describedby={modal ? undefined : `${id}-hint`}
        className="grid min-w-0 gap-4 sm:grid-cols-2 disabled:opacity-60"
      >
        {TRACKING_FIELDS.map(([key, label, example]) => (
          <div key={key} className="grid min-w-0 gap-2">
            <Label htmlFor={`${id}-${key}`}>
              {key === "ref" && locale !== "vi" ? "Referral" : tx(label)} ({key})
            </Label>
            <Input
              id={`${id}-${key}`}
              name={key}
              maxLength={512}
              value={url?.searchParams.get(key) ?? ""}
              placeholder={example}
              onChange={(event) =>
                onChange(updateUtmParameter(value, key, event.target.value))
              }
            />
          </div>
        ))}
      </fieldset>
      <div className="grid min-w-0 gap-2">
        <Label htmlFor={`${id}-result`}>{tx("URL kết quả")}</Label>
        <textarea
          id={`${id}-result`}
          readOnly
          value={url ? value : ""}
          className={cn(textareaClass, "min-w-0 break-all")}
        />
      </div>
    </div>
  );
}

export function ContentForm({
  type,
  contents,
  workspaceId,
  publicMode = false,
  urlError,
  urlPlaceholder,
  onChange,
}: {
  type: QrContentType;
  contents: WizardContents;
  workspaceId: string;
  publicMode?: boolean;
  urlError?: string;
  urlPlaceholder?: string;
  onChange: (contents: WizardContents) => void;
}) {
  const id = useId();
  const locale = useOptionalLocale();
  const tx = (value: string, vars?: Record<string, string | number>) => dashboardText(locale, value, vars);
  const patch = <K extends keyof WizardContents>(
    key: K,
    value: Partial<WizardContents[K]>,
  ) => onChange(updateContents(contents, key, value));

  if (type === "url")
    return (
      <div data-testid="content-form-url">
        <FormSection
          title="Địa chỉ website"
          description="Khách quét mã sẽ được chuyển đến URL này."
        >
          <Field label="URL" required>
            <Input
              id={`${id}-url`}
              type="url"
              autoFocus
              aria-label="URL"
              aria-invalid={Boolean(urlError)}
              aria-describedby={urlError ? `${id}-url-error` : undefined}
              placeholder={urlPlaceholder ?? DEFAULT_URL}
              value={contents.url.url}
              onChange={(event) => patch("url", { url: event.target.value })}
            />
          </Field>
          {urlError && <p id={`${id}-url-error`} className="mt-1 text-xs text-destructive">{urlError}</p>}
          {!publicMode && (
            <UtmBuilder
              value={contents.url.url}
              onChange={(url) => patch("url", { url })}
            />
          )}
        </FormSection>
      </div>
    );

  if (type === "pdf")
    return (
      <div className="grid gap-4" data-testid="content-form-pdf">
        <FormSection title="Thông tin PDF">
          <Field label="Tiêu đề PDF" required>
            <Input
              autoFocus
              value={contents.pdf.title}
              onChange={(e) => patch("pdf", { title: e.target.value })}
            />
          </Field>
          <Field label="Mô tả ngắn">
            <Input
              value={contents.pdf.shortDescription}
              onChange={(e) => patch("pdf", { shortDescription: e.target.value })}
            />
          </Field>
          <Field label="Mô tả dài">
            <textarea
              className={textareaClass}
              value={contents.pdf.description}
              onChange={(e) => patch("pdf", { description: e.target.value })}
            />
          </Field>
        </FormSection>
        <FormSection title="Màu theme">
          <div className="grid gap-4 sm:grid-cols-2">
            <PdfThemeColorField
              label="Màu nền"
              value={contents.pdf.backgroundColor}
              onChange={(backgroundColor) => patch("pdf", { backgroundColor })}
            />
            <PdfThemeColorField
              label="Màu nút"
              value={contents.pdf.buttonColor}
              onChange={(buttonColor) => patch("pdf", { buttonColor })}
            />
          </div>
        </FormSection>
        <FormSection title="Tệp PDF">
          {publicMode ? <GuestFileGate label="Tải tệp PDF" /> : <PdfAssetField
            workspaceId={workspaceId}
            file={contents.pdf.file}
            thumbnail={contents.pdf.thumbnail}
            onChange={(file, thumbnail) => patch("pdf", { file, thumbnail })}
          />}
        </FormSection>
      </div>
    );

  if (type === "gallery")
    return (
      <div className="grid gap-4" data-testid="content-form-gallery">
        <FormSection title="Nội dung bộ sưu tập">
          <Field label="Tiêu đề" required>
            <Input
              value={contents.gallery.title}
              onChange={(e) => patch("gallery", { title: e.target.value })}
            />
          </Field>
          <Field label="Mô tả">
            <textarea
              className={textareaClass}
              value={contents.gallery.description}
              onChange={(e) =>
                patch("gallery", { description: e.target.value })
              }
            />
          </Field>
          <Field label="Website">
            <Input
              type="url"
              placeholder={DEFAULT_URL}
              value={contents.gallery.websiteUrl}
              onChange={(e) => patch("gallery", { websiteUrl: e.target.value })}
            />
          </Field>
        </FormSection>
        <FormSection
          title="Hình ảnh"
          description="Tối đa 10 ảnh. Dùng nút mũi tên để thay đổi thứ tự."
        >
          {publicMode ? <GuestFileGate label="Tải hình ảnh" /> : <ImageCollection
              workspaceId={workspaceId}
              images={contents.gallery.images}
              onChange={(images) => patch("gallery", { images })}
            />}
        </FormSection>
      </div>
    );

  if (type === "links")
    return (
      <div className="grid gap-4" data-testid="content-form-links">
        <FormSection title="Thông tin trang">
          <SingleAssetField
            workspaceId={workspaceId}
            value={contents.links.avatar}
            accept="image/*"
            label="Ảnh đại diện"
            image
            onChange={(avatar) => patch("links", { avatar })}
          />
          <Field label="Tiêu đề trang" required>
            <Input
              value={contents.links.title}
              onChange={(e) => patch("links", { title: e.target.value })}
            />
          </Field>
          <Field label="Mô tả trang">
            <textarea
              className={textareaClass}
              value={contents.links.description}
              onChange={(e) => patch("links", { description: e.target.value })}
            />
          </Field>
          <Field
            label="Màu nền header"
            hint="Màu sẽ cập nhật ngay trong bản xem trước."
          >
            <ColorPicker
              label="Màu nền header"
              value={contents.links.headerColor}
              recentColors={LINKS_HEADER_COLORS}
              onChange={(headerColor) => patch("links", { headerColor })}
            />
          </Field>
        </FormSection>
        <FormSection
          title="Danh sách liên kết"
          description="Nhập tên hiển thị và URL đích cho từng nút. Các nút xuất hiện đúng theo thứ tự bên dưới."
        >
          <LinkList
            items={contents.links.links}
            onChange={(links) => patch("links", { links })}
          />
        </FormSection>
        <FormSection title="Tài khoản social">
          <SocialList
            items={contents.links.socials}
            onChange={(socials) => patch("links", { socials })}
          />
        </FormSection>
      </div>
    );

  if (type === "bio") {
    const bioExamples = [
      { title: "Creator cá nhân", description: "Chia sẻ công việc, cảm hứng và những điều đang học.", links: [{ label: "Portfolio", url: `${DEFAULT_URL}/portfolio` }, { label: "Đặt lịch", url: `${DEFAULT_URL}/booking` }] },
      { title: "Thương hiệu nhỏ", description: "Sản phẩm mới, câu chuyện thương hiệu và kênh hỗ trợ.", links: [{ label: "Cửa hàng", url: `${DEFAULT_URL}/shop` }, { label: "Chăm sóc khách hàng", url: `${DEFAULT_URL}/support` }] },
      { title: "Chuyên gia", description: "Tài nguyên, bài viết và cách kết nối cùng tôi.", links: [{ label: "Bài viết mới", url: `${DEFAULT_URL}/articles` }, { label: "Liên hệ", url: `${DEFAULT_URL}/contact` }] },
    ];
    return (
      <div className="grid gap-4" data-testid="content-form-bio">
        <FormSection title="Hồ sơ BIO & VCard" description="Chia sẻ thông tin cá nhân. Nếu không tải ảnh, preview sẽ dùng avatar-default.png và cover-default.png.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Avatar">
              <SingleAssetField
                workspaceId={workspaceId}
                value={contents.bio.avatar}
                accept="image/*"
                label="Tải avatar"
                image
                onChange={(avatar) => patch("bio", { avatar })}
              />
            </Field>
            <Field label="Cover / banner">
              <SingleAssetField
                workspaceId={workspaceId}
                value={contents.bio.cover}
                accept="image/*"
                label="Tải cover"
                image
                onChange={(cover) => patch("bio", { cover })}
              />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Tên" required>
              <Input
                placeholder={tx("Xuân Anh")}
                value={contents.bio.title}
                onChange={(e) => patch("bio", { title: e.target.value })}
              />
            </Field>
            <Field label="Nghề nghiệp">
              <Input
                placeholder={tx("Nhà sáng tạo nội dung.")}
                value={contents.bio.profession}
                onChange={(e) => patch("bio", { profession: e.target.value })}
              />
            </Field>
          </div>
          <Field label="Mô tả">
            <textarea
              className={textareaClass}
              placeholder="Lorem ipsum dolor sit amet..."
              value={contents.bio.description}
              onChange={(e) => patch("bio", { description: e.target.value })}
            />
          </Field>
        </FormSection>
        <FormSection title="Thông tin liên hệ" description="Các nút liên hệ và danh sách bên dưới chỉ xuất hiện khi có dữ liệu hợp lệ.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Số điện thoại">
              <Input
                type="tel"
                placeholder="+84 96 8888 1996"
                value={contents.bio.phone}
                onChange={(e) => patch("bio", { phone: e.target.value })}
              />
            </Field>
            <Field label="Email">
              <Input
                type="email"
                placeholder="contact@qrstudio.com"
                value={contents.bio.email}
                onChange={(e) => patch("bio", { email: e.target.value })}
              />
            </Field>
            <Field label="Địa chỉ">
              <Input
                placeholder={tx("L7-22 Đại Kim, Hoàng Mai, Hà Nội")}
                value={contents.bio.address}
                onChange={(e) => patch("bio", { address: e.target.value })}
              />
            </Field>
            <Field label="Website">
              <Input
                type="url"
                placeholder={DEFAULT_URL}
                value={contents.bio.website}
                onChange={(e) => patch("bio", { website: e.target.value })}
              />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Màu nền nút liên hệ" hint="Màu nền của nhóm icon liên hệ trong preview.">
              <ColorPicker
                label="Màu nền nút liên hệ"
                value={contents.bio.contactButtonColor}
                recentColors={BIO_CONTACT_BUTTON_COLORS}
                onChange={(contactButtonColor) => patch("bio", { contactButtonColor })}
              />
            </Field>
            <Field label="Màu icon liên hệ" hint="Màu icon bên trong nhóm nút liên hệ.">
              <ColorPicker
                label="Màu icon liên hệ"
                value={contents.bio.contactIconColor}
                recentColors={BIO_CONTACT_ICON_COLORS}
                onChange={(contactIconColor) => patch("bio", { contactIconColor })}
              />
            </Field>
          </div>
          <Field label="Thông tin bổ sung" hint="Tự đặt nhãn và giá trị; mỗi dòng hoàn chỉnh sẽ hiển thị bên dưới thông tin liên hệ.">
            <ContactList
              type="text"
              items={contents.bio.contactFields}
              onChange={(contactFields) => patch("bio", { contactFields })}
            />
          </Field>
        </FormSection>
        <FormSection title="Tham khảo BIO" description="Chọn một cấu trúc để điền nhanh, sau đó chỉnh lại theo nội dung của bạn.">
          <div className="grid gap-2 sm:grid-cols-3">
            {bioExamples.map((example) => <button key={example.title} type="button" className="rounded-lg border p-3 text-left transition hover:border-primary/60" onClick={() => patch("bio", { title: example.title, description: example.description, links: example.links.map((link, index) => ({ ...link, id: `bio-example-${index}` })) })}><span className="block text-sm font-semibold">{example.title}</span><span className="mt-1 block text-xs leading-relaxed text-muted-foreground">{example.description}</span><span className="mt-2 block text-xs font-semibold text-primary">{tx("Dùng cấu trúc này")}</span></button>)}
          </div>
        </FormSection>
        <FormSection title="Liên kết khác" description="Không bắt buộc. Nhập đủ nhãn và URL để thêm từng dòng vào preview.">
          <LinkList required={false} items={contents.bio.links} onChange={(links) => patch("bio", { links })} />
        </FormSection>
        <FormSection title="Mạng xã hội" description="Bốn social đầu tiên hiển thị sẵn theo thiết kế; URL để trống nếu chưa muốn hiển thị.">
          <SocialList
            items={contents.bio.socials}
            platforms={BIO_SOCIAL_PLATFORMS}
            initialUrl=""
            onChange={(socials) => patch("bio", { socials })}
          />
        </FormSection>
      </div>
    );
  }

  if (type === "landing") {
    return <LandingEditor workspaceId={workspaceId} value={contents.landing} onChange={(landing) => patch("landing", landing)} />;
  }

  if (type === "vcard")
    return (
      <div className="grid gap-4" data-testid="content-form-vcard">
        <FormSection title="Thông tin cá nhân">
          <SingleAssetField
            workspaceId={workspaceId}
            value={contents.vcard.avatar}
            accept="image/*"
            label="Tải ảnh chân dung"
            image
            onChange={(avatar) => patch("vcard", { avatar })}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Tên" required>
              <Input
                value={contents.vcard.firstName}
                onChange={(e) => patch("vcard", { firstName: e.target.value })}
              />
            </Field>
            <Field label="Họ">
              <Input
                value={contents.vcard.lastName}
                onChange={(e) => patch("vcard", { lastName: e.target.value })}
              />
            </Field>
            <Field label="Công ty">
              <Input
                value={contents.vcard.company}
                onChange={(e) => patch("vcard", { company: e.target.value })}
              />
            </Field>
            <Field label="Chức danh">
              <Input
                value={contents.vcard.jobTitle}
                onChange={(e) => patch("vcard", { jobTitle: e.target.value })}
              />
            </Field>
          </div>
          <Field label="Giới thiệu">
            <textarea
              className={textareaClass}
              value={contents.vcard.summary}
              onChange={(e) => patch("vcard", { summary: e.target.value })}
            />
          </Field>
          <Field label="Địa chỉ">
            <Input
              value={contents.vcard.address}
              onChange={(e) => patch("vcard", { address: e.target.value })}
            />
          </Field>
        </FormSection>
        <FormSection title="Điện thoại">
          <ContactList
            type="tel"
            items={contents.vcard.phones}
            onChange={(phones) => patch("vcard", { phones })}
          />
        </FormSection>
        <FormSection title="Email">
          <ContactList
            type="email"
            items={contents.vcard.emails}
            onChange={(emails) => patch("vcard", { emails })}
          />
        </FormSection>
        <FormSection title="Website">
          <ContactList
            type="url"
            items={contents.vcard.websites}
            onChange={(websites) => patch("vcard", { websites })}
          />
        </FormSection>
        <FormSection title="Tài khoản social">
          <SocialList
            items={contents.vcard.socials}
            onChange={(socials) => patch("vcard", { socials })}
          />
        </FormSection>
      </div>
    );

  if (type === "app")
    return (
      <div className="grid gap-4" data-testid="content-form-app">
        <FormSection title="Ứng dụng">
          <SingleAssetField
            workspaceId={workspaceId}
            value={contents.app.logo}
            accept="image/*"
            label="Tải logo ứng dụng"
            image
            onChange={(logo) => patch("app", { logo })}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Tên ứng dụng" required>
              <Input
                value={contents.app.appName}
                onChange={(e) => patch("app", { appName: e.target.value })}
              />
            </Field>
            <Field label="Nhà phát triển">
              <Input
                value={contents.app.developer}
                onChange={(e) => patch("app", { developer: e.target.value })}
              />
            </Field>
          </div>
          <Field label="Mô tả">
            <textarea
              className={textareaClass}
              value={contents.app.description}
              onChange={(e) => patch("app", { description: e.target.value })}
            />
          </Field>
          <Field label="Website">
            <Input
              type="url"
              placeholder={DEFAULT_URL}
              value={contents.app.websiteUrl}
              onChange={(e) => patch("app", { websiteUrl: e.target.value })}
            />
          </Field>
        </FormSection>
        <FormSection
          title="Link tải ứng dụng"
          description="Thêm link tải ứng dụng App Store hoặc Google Play vào trường bên dưới"
        >
          <Field label="Apple App Store">
            <Input
              type="url"
              placeholder="https://apps.apple.com/..."
              value={contents.app.appleUrl}
              onChange={(e) => patch("app", { appleUrl: e.target.value })}
            />
          </Field>
          <Field label="Google Play">
            <Input
              type="url"
              placeholder="https://play.google.com/..."
              value={contents.app.googleUrl}
              onChange={(e) => patch("app", { googleUrl: e.target.value })}
            />
          </Field>
        </FormSection>
      </div>
    );

  if (type === "coupon")
    return (
      <div className="grid gap-4" data-testid="content-form-coupon">
        <FormSection title="Ưu đãi">
          <SingleAssetField
            workspaceId={workspaceId}
            value={contents.coupon.image}
            accept="image/*"
            label="Tải ảnh ưu đãi"
            image
            onChange={(image) => patch("coupon", { image })}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Công ty">
              <Input
                value={contents.coupon.company}
                onChange={(e) => patch("coupon", { company: e.target.value })}
              />
            </Field>
            <Field label="Huy hiệu">
              <Input
                placeholder={tx("GIẢM 20%")}
                value={contents.coupon.badge}
                onChange={(e) => patch("coupon", { badge: e.target.value })}
              />
            </Field>
          </div>
          <Field label="Tiêu đề" required>
            <Input
              value={contents.coupon.title}
              onChange={(e) => patch("coupon", { title: e.target.value })}
            />
          </Field>
          <Field label="Mô tả">
            <textarea
              className={textareaClass}
              value={contents.coupon.description}
              onChange={(e) => patch("coupon", { description: e.target.value })}
            />
          </Field>
        </FormSection>
        <FormSection title="Mã ưu đãi">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nhãn hiển thị">
              <Input
                value={contents.coupon.revealLabel}
                onChange={(e) =>
                  patch("coupon", { revealLabel: e.target.value })
                }
              />
            </Field>
            <Field label="Mã giảm giá">
              <Input
                value={contents.coupon.code}
                onChange={(e) => patch("coupon", { code: e.target.value })}
              />
            </Field>
          </div>
          <p className="text-center text-xs text-muted-foreground">{tx("hoặc")}</p>
          <SingleAssetField
            workspaceId={workspaceId}
            value={contents.coupon.barcode}
            accept="image/*"
            label="Tải ảnh mã vạch"
            image
            onChange={(barcode) => patch("coupon", { barcode })}
          />
          <Field label="Hạn dùng">
            <Input
              type="date"
              value={contents.coupon.validUntil}
              onChange={(e) => patch("coupon", { validUntil: e.target.value })}
            />
          </Field>
          <Field label="Điều kiện">
            <textarea
              className={textareaClass}
              value={contents.coupon.terms}
              onChange={(e) => patch("coupon", { terms: e.target.value })}
            />
          </Field>
        </FormSection>
        <FormSection title="Kêu gọi hành động">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nhãn CTA">
              <Input
                value={contents.coupon.ctaLabel}
                onChange={(e) => patch("coupon", { ctaLabel: e.target.value })}
              />
            </Field>
            <Field label="URL CTA">
              <Input
                type="url"
                placeholder={DEFAULT_URL}
                value={contents.coupon.ctaUrl}
                onChange={(e) => patch("coupon", { ctaUrl: e.target.value })}
              />
            </Field>
          </div>
          <Field label="Địa chỉ">
            <Input
              value={contents.coupon.address}
              onChange={(e) => patch("coupon", { address: e.target.value })}
            />
          </Field>
        </FormSection>
      </div>
    );

  if (type === "wifi")
    return (
      <div data-testid="content-form-wifi">
        <FormSection
          title="Mạng Wi‑Fi"
          description="Wi‑Fi là QR tĩnh: thông tin được mã hoá trực tiếp trong mã."
        >
          <Field label="Tên mạng (SSID)" required>
            <Input
              value={contents.wifi.ssid}
              onChange={(e) => patch("wifi", { ssid: e.target.value })}
            />
          </Field>
          <Field label="Bảo mật">
            <select
              className={selectClass}
              value={contents.wifi.auth}
              onChange={(e) =>
                patch("wifi", {
                  auth: e.target.value as WizardContents["wifi"]["auth"],
                })
              }
            >
              <option value="WPA">WPA/WPA2</option>
              <option value="WEP">WEP</option>
              <option value="WPA-EAP">WPA‑EAP (Enterprise)</option>
              <option value="nopass">{tx("Không mật khẩu")}</option>
            </select>
          </Field>
          {contents.wifi.auth !== "nopass" && (
            <Field label="Mật khẩu" required={contents.wifi.auth !== "WPA-EAP"}>
              <Input
                type="password"
                value={contents.wifi.password}
                onChange={(e) => patch("wifi", { password: e.target.value })}
              />
            </Field>
          )}
          {contents.wifi.auth === "WPA-EAP" && (
            <div className="grid gap-4 rounded-lg border p-4 sm:grid-cols-2">
              <Field label="EAP method">
                <select
                  className={selectClass}
                  value={contents.wifi.eapMethod}
                  onChange={(e) => patch("wifi", { eapMethod: e.target.value })}
                >
                  <option>PEAP</option>
                  <option>TTLS</option>
                  <option>TLS</option>
                  <option>PWD</option>
                </select>
              </Field>
              <Field label="Phase 2">
                <select
                  className={selectClass}
                  value={contents.wifi.phase2Method}
                  onChange={(e) =>
                    patch("wifi", { phase2Method: e.target.value })
                  }
                >
                  <option>MSCHAPV2</option>
                  <option>GTC</option>
                  <option>PAP</option>
                  <option>CHAP</option>
                </select>
              </Field>
              <Field label="Danh tính" required>
                <Input
                  value={contents.wifi.identity}
                  onChange={(e) => patch("wifi", { identity: e.target.value })}
                />
              </Field>
              <Field label="Danh tính ẩn danh">
                <Input
                  value={contents.wifi.anonymousIdentity}
                  onChange={(e) =>
                    patch("wifi", { anonymousIdentity: e.target.value })
                  }
                />
              </Field>
            </div>
          )}
          <Switch
            checked={contents.wifi.hidden}
            onChange={(hidden) => patch("wifi", { hidden })}
            label={tx("Mạng ẩn")}
            description={tx("Bật khi SSID không được phát công khai.")}
          />
        </FormSection>
      </div>
    );

  if (type === "social")
    return (
      <div className="grid gap-4" data-testid="content-form-social">
        <FormSection title="Trang social">
          <Field label="Tiêu đề" required>
            <Input
              value={contents.social.title}
              onChange={(e) => patch("social", { title: e.target.value })}
            />
          </Field>
          <Field label="Mô tả">
            <textarea
              className={textareaClass}
              value={contents.social.description}
              onChange={(e) => patch("social", { description: e.target.value })}
            />
          </Field>
        </FormSection>
        <FormSection
          title="Bộ ảnh"
          description="Có thể thêm tối đa 10 ảnh và thay đổi thứ tự."
        >
          <ImageCollection
            workspaceId={workspaceId}
            images={contents.social.images}
            onChange={(images) => patch("social", { images })}
          />
        </FormSection>
        <FormSection title="Mạng xã hội">
          <SocialList
            items={contents.social.socials}
            onChange={(socials) => patch("social", { socials })}
          />
        </FormSection>
      </div>
    );

  const menu = contents.menu;
  const updateSections = (sections: MenuSection[]) =>
    patch("menu", { sections });
  const updateSection = (sectionId: string, value: Partial<MenuSection>) =>
    updateSections(
      menu.sections.map((section) =>
        section.id === sectionId ? { ...section, ...value } : section,
      ),
    );
  const updateMenuItem = (
    sectionId: string,
    itemId: string,
    value: Partial<MenuItem>,
  ) =>
    updateSections(
      menu.sections.map((section) =>
        section.id === sectionId
          ? {
              ...section,
              items: section.items.map((item) =>
                item.id === itemId ? { ...item, ...value } : item,
              ),
            }
          : section,
      ),
    );

  return (
    <div className="grid gap-4" data-testid="content-form-menu">
      <FormSection title="Nhà hàng">
        <SingleAssetField
          workspaceId={workspaceId}
          value={menu.logo}
          accept="image/*"
          label="Tải logo nhà hàng"
          image
          onChange={(logo) => patch("menu", { logo })}
        />
        <Field label="Tên nhà hàng" required>
          <Input
            value={menu.restaurantName}
            onChange={(e) => patch("menu", { restaurantName: e.target.value })}
          />
        </Field>
        <Field label="Giới thiệu">
          <textarea
            className={textareaClass}
            value={menu.description}
            onChange={(e) => patch("menu", { description: e.target.value })}
          />
        </Field>
      </FormSection>
      <FormSection
        title="Nhóm món và món ăn"
        description="Dùng mũi tên để sắp xếp nhóm; mỗi nhóm có thể chứa nhiều món."
      >
        {menu.sections.map((section, sectionIndex) => (
          <article
            key={section.id}
            className="grid gap-3 rounded-xl border bg-secondary/20 p-3 sm:p-4"
          >
            <div className="flex items-center gap-2">
              <span className="grid size-8 place-items-center rounded-lg bg-background text-xs font-bold">
                {sectionIndex + 1}
              </span>
              <Input
                aria-label={tx("Tên nhóm món {index}", { index: sectionIndex + 1 })}
                className="font-semibold"
                value={section.name}
                onChange={(e) =>
                  updateSection(section.id, { name: e.target.value })
                }
              />
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={tx("Đưa nhóm {index} lên", { index: sectionIndex + 1 })}
                disabled={sectionIndex === 0}
                onClick={() =>
                  updateSections(moveItem(menu.sections, sectionIndex, -1))
                }
              >
                <ArrowUp />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={tx("Đưa nhóm {index} xuống", { index: sectionIndex + 1 })}
                disabled={sectionIndex === menu.sections.length - 1}
                onClick={() =>
                  updateSections(moveItem(menu.sections, sectionIndex, 1))
                }
              >
                <ArrowDown />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={tx("Xoá nhóm {index}", { index: sectionIndex + 1 })}
                onClick={() =>
                  updateSections(
                    menu.sections.filter((item) => item.id !== section.id),
                  )
                }
              >
                <Trash2 />
              </Button>
            </div>
            <Input
              aria-label={tx("Mô tả nhóm món {index}", { index: sectionIndex + 1 })}
              placeholder={tx("Mô tả nhóm món")}
              value={section.description}
              onChange={(e) =>
                updateSection(section.id, { description: e.target.value })
              }
            />
            <div className="grid gap-3">
              {section.items.map((item, itemIndex) => (
                <div
                  key={item.id}
                  className="grid gap-3 rounded-lg border bg-background p-3"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      {tx("Món {index}", { index: itemIndex + 1 })}
                    </p>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={tx("Xoá món {index}", { index: itemIndex + 1 })}
                      onClick={() =>
                        updateSection(section.id, {
                          items: section.items.filter(
                            (dish) => dish.id !== item.id,
                          ),
                        })
                      }
                    >
                      <Trash2 />
                    </Button>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Tên món" required>
                      <Input
                        value={item.name}
                        onChange={(e) =>
                          updateMenuItem(section.id, item.id, {
                            name: e.target.value,
                          })
                        }
                      />
                    </Field>
                    <Field label="Tên dịch">
                      <Input
                        value={item.translatedName}
                        onChange={(e) =>
                          updateMenuItem(section.id, item.id, {
                            translatedName: e.target.value,
                          })
                        }
                      />
                    </Field>
                    <Field label="Giá">
                      <Input
                        placeholder={tx("75.000 đ")}
                        value={item.price}
                        onChange={(e) =>
                          updateMenuItem(section.id, item.id, {
                            price: e.target.value,
                          })
                        }
                      />
                    </Field>
                    <Field
                      label="Chất gây dị ứng"
                      hint="Phân cách bằng dấu phẩy"
                    >
                      <Input
                        placeholder={tx("gluten, sữa")}
                        value={item.allergens}
                        onChange={(e) =>
                          updateMenuItem(section.id, item.id, {
                            allergens: e.target.value,
                          })
                        }
                      />
                    </Field>
                  </div>
                  <Field label="Mô tả">
                    <textarea
                      className={textareaClass}
                      value={item.description}
                      onChange={(e) =>
                        updateMenuItem(section.id, item.id, {
                          description: e.target.value,
                        })
                      }
                    />
                  </Field>
                  <SingleAssetField
                    workspaceId={workspaceId}
                    value={item.image}
                    accept="image/*"
                    label="Tải ảnh món ăn"
                    image
                    onChange={(image) =>
                      updateMenuItem(section.id, item.id, { image })
                    }
                  />
                </div>
              ))}
            </div>
            <Button
              type="button"
              variant="outline"
              className="justify-center"
              onClick={() =>
                updateSection(section.id, {
                  items: [
                    ...section.items,
                    {
                      id: newItemId("dish"),
                      name: "",
                      translatedName: "",
                      description: "",
                      price: "",
                      allergens: "",
                    },
                  ],
                })
              }
            >
              <Plus /> {tx("Thêm món")}
            </Button>
          </article>
        ))}
        <Button
          type="button"
          variant="outline"
          className="justify-center"
          onClick={() =>
            updateSections([
              ...menu.sections,
              {
                id: newItemId("section"),
                name: "Nhóm món mới",
                description: "",
                items: [
                  {
                    id: newItemId("dish"),
                    name: "",
                    translatedName: "",
                    description: "",
                    price: "",
                    allergens: "",
                  },
                ],
              },
            ])
          }
        >
          <Plus /> {tx("Thêm nhóm món")}
        </Button>
      </FormSection>
      <FormSection title="Giờ mở cửa">
        <div className="grid gap-2">
          {menu.openingHours.map((hours, index) => (
            <div
              key={hours.day}
              className="grid grid-cols-[100px_1fr] items-center gap-3 rounded-lg border p-2.5 sm:grid-cols-[120px_1fr_1fr_auto]"
            >
              <span className="text-sm font-medium">
                {tx(["Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy", "Chủ Nhật"][index] ?? "")}
              </span>
              <Input
                type="time"
                disabled={hours.closed}
                value={hours.from}
                onChange={(e) =>
                  patch("menu", {
                    openingHours: menu.openingHours.map((row) =>
                      row.day === hours.day
                        ? { ...row, from: e.target.value }
                        : row,
                    ),
                  })
                }
              />
              <Input
                type="time"
                disabled={hours.closed}
                value={hours.to}
                onChange={(e) =>
                  patch("menu", {
                    openingHours: menu.openingHours.map((row) =>
                      row.day === hours.day
                        ? { ...row, to: e.target.value }
                        : row,
                    ),
                  })
                }
              />
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  className="size-4 accent-primary cursor-pointer"
                  checked={hours.closed}
                  onChange={(e) =>
                    patch("menu", {
                      openingHours: menu.openingHours.map((row) =>
                        row.day === hours.day
                          ? { ...row, closed: e.target.checked }
                          : row,
                      ),
                    })
                  }
                />{" "}
                {tx("Đóng cửa")}
              </label>
            </div>
          ))}
        </div>
      </FormSection>
      <FormSection title="Liên hệ">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Điện thoại">
            <Input
              type="tel"
              value={menu.phone}
              onChange={(e) => patch("menu", { phone: e.target.value })}
            />
          </Field>
          <Field label="Email">
            <Input
              type="email"
              value={menu.email}
              onChange={(e) => patch("menu", { email: e.target.value })}
            />
          </Field>
        </div>
        <Field label="Website">
          <Input
            type="url"
            placeholder={DEFAULT_URL}
            value={menu.website}
            onChange={(e) => patch("menu", { website: e.target.value })}
          />
        </Field>
        <SocialList
          items={menu.socials}
          onChange={(socials) => patch("menu", { socials })}
        />
      </FormSection>
    </div>
  );
}
