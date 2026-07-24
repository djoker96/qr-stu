"use client";

import { useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import {
  ArrowDown,
  ArrowUp,
  FileText,
  Loader2,
  Plus,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import {
  newItemId,
  type ContactItem,
  type LinkItem,
  type MenuItem,
  type MenuSection,
  type QrContentType,
  type SocialItem,
  type UploadedAsset,
  type WizardContents,
} from "./wizard-model";

const textareaClass =
  "min-h-24 w-full resize-y rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none transition focus:border-ring focus:ring-3 focus:ring-ring/30";
const selectClass =
  "h-8 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus:border-ring focus:ring-3 focus:ring-ring/30";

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
  return (
    <div className={cn("grid gap-2", className)}>
      <Label>
        {label}
        {required && <span className="text-destructive">*</span>}
      </Label>
      {children}
      {hint && (
        <p className="text-xs leading-relaxed text-muted-foreground">{hint}</p>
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
  return (
    <section className="rounded-xl border border-border/80 bg-card p-4 sm:p-5">
      <div className="mb-4">
        <h3 className="text-sm font-semibold">{title}</h3>
        {description && (
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      <div className="grid gap-4">{children}</div>
    </section>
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
        const formData = new FormData();
        formData.append("file", file);
        const response = await fetch(`/api/workspaces/${workspaceId}/files`, {
          method: "POST",
          body: formData,
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || !result.file?.id)
          throw new Error(String(result.error || "upload_failed"));
        assets.push({
          id: result.file.id,
          name: result.file.originalName || file.name,
          mimeType: result.file.mimeType || file.type,
          sizeBytes: result.file.sizeBytes || file.size,
          url: result.file.downloadUrl || `/api/files/${result.file.id}`,
        });
      }
      onUploaded(assets);
    } catch (uploadError) {
      setError(
        uploadError instanceof Error && uploadError.message.includes("10MB")
          ? "Tệp vượt quá giới hạn 10 MB."
          : "Không thể tải tệp lên. Vui lòng thử lại.",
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
        {loading ? "Đang tải lên..." : label}
      </Button>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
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
        aria-label={`Bỏ ${asset.name}`}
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
}: {
  workspaceId: string;
  images: UploadedAsset[];
  onChange: (images: UploadedAsset[]) => void;
  max?: number;
}) {
  return (
    <div className="grid gap-3">
      {images.length < max && (
        <AssetUploader
          workspaceId={workspaceId}
          accept="image/*"
          multiple
          maxFiles={max - images.length}
          label={`Thêm ảnh (${images.length}/${max})`}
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
                aria-label={`Đưa ${image.name} lên`}
                disabled={index === 0}
                onClick={() => onChange(moveItem(images, index, -1))}
              >
                <ArrowUp />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label={`Đưa ${image.name} xuống`}
                disabled={index === images.length - 1}
                onClick={() => onChange(moveItem(images, index, 1))}
              >
                <ArrowDown />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label={`Xoá ${image.name}`}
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
}: {
  items: SocialItem[];
  onChange: (items: SocialItem[]) => void;
}) {
  return (
    <div className="grid gap-2">
      {items.map((item, index) => (
        <div
          key={item.id}
          className="grid gap-2 rounded-lg border p-3 sm:grid-cols-[140px_1fr_auto] sm:items-center"
        >
          <select
            className={selectClass}
            aria-label={`Nền tảng social ${index + 1}`}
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
            {SOCIAL_PLATFORMS.map((platform) => (
              <option key={platform}>{platform}</option>
            ))}
          </select>
          <Input
            aria-label={`URL social ${index + 1}`}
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
            aria-label={`Xoá social ${index + 1}`}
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
            { id: newItemId("social"), platform: "Facebook", url: "https://" },
          ])
        }
      >
        <Plus /> Thêm mạng xã hội
      </Button>
    </div>
  );
}

function LinkList({
  items,
  onChange,
}: {
  items: LinkItem[];
  onChange: (items: LinkItem[]) => void;
}) {
  return (
    <div className="grid gap-2">
      {items.map((item, index) => (
        <div
          key={item.id}
          className="grid gap-2 rounded-lg border p-3 sm:grid-cols-[1fr_1.5fr_auto] sm:items-center"
        >
          <Input
            aria-label={`Nhãn liên kết ${index + 1}`}
            placeholder="Nhãn nút"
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
            aria-label={`URL liên kết ${index + 1}`}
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
          <div className="flex gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Đưa liên kết ${index + 1} lên`}
              disabled={index === 0}
              onClick={() => onChange(moveItem(items, index, -1))}
            >
              <ArrowUp />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Đưa liên kết ${index + 1} xuống`}
              disabled={index === items.length - 1}
              onClick={() => onChange(moveItem(items, index, 1))}
            >
              <ArrowDown />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Xoá liên kết ${index + 1}`}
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
            { id: newItemId("link"), label: "", url: "https://" },
          ])
        }
      >
        <Plus /> Thêm liên kết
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
  type: "tel" | "email" | "url";
  onChange: (items: ContactItem[]) => void;
}) {
  const title =
    type === "tel" ? "điện thoại" : type === "email" ? "email" : "website";
  return (
    <div className="grid gap-2">
      {items.map((item, index) => (
        <div
          key={item.id}
          className="grid gap-2 sm:grid-cols-[140px_1fr_auto] sm:items-center"
        >
          <Input
            aria-label={`Nhãn ${title} ${index + 1}`}
            placeholder="Nhãn"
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
            placeholder={type === "url" ? "https://..." : ""}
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
            aria-label={`Xoá ${title} ${index + 1}`}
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
              id: newItemId(title),
              label: "",
              value: type === "url" ? "https://" : "",
            },
          ])
        }
      >
        <Plus /> Thêm {title}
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

export function ContentForm({
  type,
  contents,
  workspaceId,
  onChange,
}: {
  type: QrContentType;
  contents: WizardContents;
  workspaceId: string;
  onChange: (contents: WizardContents) => void;
}) {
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
              type="url"
              autoFocus
              placeholder="https://example.com"
              value={contents.url.url}
              onChange={(event) => patch("url", { url: event.target.value })}
            />
          </Field>
        </FormSection>
      </div>
    );

  if (type === "pdf")
    return (
      <div className="grid gap-4" data-testid="content-form-pdf">
        <FormSection title="Tệp PDF">
          <SingleAssetField
            workspaceId={workspaceId}
            value={contents.pdf.file}
            accept="application/pdf,.pdf"
            label="Tải tệp PDF"
            onChange={(file) => patch("pdf", { file })}
          />
        </FormSection>
        <FormSection title="Trang giới thiệu tài liệu">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Công ty">
              <Input
                value={contents.pdf.company}
                onChange={(e) => patch("pdf", { company: e.target.value })}
              />
            </Field>
            <Field label="Tiêu đề">
              <Input
                value={contents.pdf.title}
                onChange={(e) => patch("pdf", { title: e.target.value })}
              />
            </Field>
          </div>
          <Field label="Mô tả">
            <textarea
              className={textareaClass}
              value={contents.pdf.description}
              onChange={(e) => patch("pdf", { description: e.target.value })}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Website">
              <Input
                type="url"
                placeholder="https://..."
                value={contents.pdf.websiteUrl}
                onChange={(e) => patch("pdf", { websiteUrl: e.target.value })}
              />
            </Field>
            <Field label="Nhãn nút">
              <Input
                value={contents.pdf.buttonLabel}
                onChange={(e) => patch("pdf", { buttonLabel: e.target.value })}
              />
            </Field>
          </div>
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
              placeholder="https://..."
              value={contents.gallery.websiteUrl}
              onChange={(e) => patch("gallery", { websiteUrl: e.target.value })}
            />
          </Field>
        </FormSection>
        <FormSection
          title="Hình ảnh"
          description="Tối đa 10 ảnh. Dùng nút mũi tên để thay đổi thứ tự."
        >
          <ImageCollection
            workspaceId={workspaceId}
            images={contents.gallery.images}
            onChange={(images) => patch("gallery", { images })}
          />
        </FormSection>
      </div>
    );

  if (type === "links")
    return (
      <div className="grid gap-4" data-testid="content-form-links">
        <FormSection title="Hồ sơ">
          <SingleAssetField
            workspaceId={workspaceId}
            value={contents.links.avatar}
            accept="image/*"
            label="Tải ảnh đại diện"
            image
            onChange={(avatar) => patch("links", { avatar })}
          />
          <Field label="Tiêu đề" required>
            <Input
              value={contents.links.title}
              onChange={(e) => patch("links", { title: e.target.value })}
            />
          </Field>
          <Field label="Mô tả">
            <textarea
              className={textareaClass}
              value={contents.links.description}
              onChange={(e) => patch("links", { description: e.target.value })}
            />
          </Field>
        </FormSection>
        <FormSection
          title="Danh sách liên kết"
          description="Các nút xuất hiện theo đúng thứ tự bên dưới."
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
              placeholder="https://..."
              value={contents.app.websiteUrl}
              onChange={(e) => patch("app", { websiteUrl: e.target.value })}
            />
          </Field>
        </FormSection>
        <FormSection
          title="Cửa hàng"
          description="Thêm ít nhất một cửa hàng. Thiết bị phù hợp sẽ được ưu tiên trên trang đích."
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
          <Field label="Amazon Appstore">
            <Input
              type="url"
              placeholder="https://www.amazon.com/..."
              value={contents.app.amazonUrl}
              onChange={(e) => patch("app", { amazonUrl: e.target.value })}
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
                placeholder="GIẢM 20%"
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
          <p className="text-center text-xs text-muted-foreground">hoặc</p>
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
                placeholder="https://..."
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
              <option value="nopass">Không mật khẩu</option>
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
            label="Mạng ẩn"
            description="Bật khi SSID không được phát công khai."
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
                aria-label={`Tên nhóm món ${sectionIndex + 1}`}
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
                aria-label={`Đưa nhóm ${sectionIndex + 1} lên`}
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
                aria-label={`Đưa nhóm ${sectionIndex + 1} xuống`}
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
                aria-label={`Xoá nhóm ${sectionIndex + 1}`}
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
              aria-label={`Mô tả nhóm món ${sectionIndex + 1}`}
              placeholder="Mô tả nhóm món"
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
                      Món {itemIndex + 1}
                    </p>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Xoá món ${itemIndex + 1}`}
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
                        placeholder="75.000 đ"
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
                        placeholder="gluten, sữa"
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
              <Plus /> Thêm món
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
          <Plus /> Thêm nhóm món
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
                {
                  [
                    "Thứ Hai",
                    "Thứ Ba",
                    "Thứ Tư",
                    "Thứ Năm",
                    "Thứ Sáu",
                    "Thứ Bảy",
                    "Chủ Nhật",
                  ][index]
                }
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
                Đóng cửa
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
            placeholder="https://..."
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
