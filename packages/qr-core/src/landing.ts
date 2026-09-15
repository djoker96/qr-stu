/**
 * Landing page widgets. The block array is the vertical order shown publicly.
 * `html` stays readable for old records but is always escaped and is not exposed
 * by the new editor.
 */

export type BlockType =
  | "hero"
  | "text"
  | "image"
  | "button"
  | "links"
  | "social"
  | "gallery"
  | "video"
  | "divider"
  | "spacer"
  | "form"
  | "map"
  | "html";

export interface HeroBlock {
  type: "hero";
  title: string;
  subtitle: string;
  background: string;
  textColor: string;
}

export interface TextBlock {
  type: "text";
  content: string;
  align: "left" | "center" | "right";
}

export interface ImageBlock {
  type: "image";
  fileId?: string;
  src?: string;
  alt: string;
  width?: number;
  height?: number;
}

export interface ButtonBlock {
  type: "button";
  text: string;
  url: string;
  style: "solid" | "outline" | "ghost";
  color: string;
}

export interface LinkListBlock {
  type: "links";
  title: string;
  links: { label: string; url: string }[];
}

export interface SocialBlock {
  type: "social";
  links: { platform: string; url: string }[];
}

export interface GalleryBlock {
  type: "gallery";
  imageFileIds?: string[];
  images?: string[];
  title?: string;
}

export interface VideoBlock {
  type: "video";
  provider: "youtube" | "vimeo";
  url: string;
  title: string;
}

export interface DividerBlock {
  type: "divider";
  style: "solid" | "dashed" | "dotted";
}

export interface SpacerBlock {
  type: "spacer";
  size: "small" | "medium" | "large";
}

export interface FormBlock {
  type: "form";
  provider: "typeform" | "google-forms";
  url: string;
  title: string;
}

export interface MapBlock {
  type: "map";
  provider: "google";
  url: string;
  title: string;
}

export interface HtmlBlock {
  type: "html";
  html: string;
}

export type LandingBlock =
  | HeroBlock
  | TextBlock
  | ImageBlock
  | ButtonBlock
  | LinkListBlock
  | SocialBlock
  | GalleryBlock
  | VideoBlock
  | DividerBlock
  | SpacerBlock
  | FormBlock
  | MapBlock
  | HtmlBlock;

export interface LandingPage {
  title: string;
  blocks: LandingBlock[];
  theme: {
    fontFamily: string;
    bgColor: string;
    textColor: string;
  };
}

export interface LandingRenderOptions {
  qrId?: string;
  previewMode?: boolean;
  locale?: string;
  resolveAssetUrl?: (fileId: string) => string;
}

type LandingLabels = {
  lang: string;
  social: string;
  gallery: string;
  video: string;
  form: string;
  map: string;
  embedInvalid: string;
  embedPreview: string;
  embedLive: string;
};

const LANDING_LABELS: LandingLabels = {
  lang: "vi",
  social: "Mạng xã hội",
  gallery: "Bộ sưu tập ảnh",
  video: "Video",
  form: "Biểu mẫu",
  map: "Bản đồ",
  embedInvalid: "Liên kết nhúng chưa hợp lệ.",
  embedPreview: "Xem trước",
  embedLive: "Embed sẽ hoạt động trên trang công khai",
};

const LANDING_LOCALE_OVERRIDES: Record<string, Partial<LandingLabels>> = {
  en: { lang: "en", social: "Social media", gallery: "Image gallery", video: "Video", form: "Form", map: "Map", embedInvalid: "The embed link is invalid.", embedPreview: "Preview", embedLive: "The embed will work on the public page" },
  fr: { lang: "fr", social: "Réseaux sociaux", gallery: "Galerie d’images", form: "Formulaire", map: "Carte", embedInvalid: "Le lien intégré est invalide.", embedPreview: "Aperçu", embedLive: "L’intégration fonctionnera sur la page publique" },
  es: { lang: "es", social: "Redes sociales", gallery: "Galería de imágenes", form: "Formulario", map: "Mapa", embedInvalid: "El enlace incrustado no es válido.", embedPreview: "Vista previa", embedLive: "La inserción funcionará en la página pública" },
  de: { lang: "de", social: "Social Media", gallery: "Bildergalerie", form: "Formular", map: "Karte", embedInvalid: "Der eingebettete Link ist ungültig.", embedPreview: "Vorschau", embedLive: "Das Embed funktioniert auf der öffentlichen Seite" },
  ja: { lang: "ja", social: "ソーシャルメディア", gallery: "画像ギャラリー", form: "フォーム", map: "地図", embedInvalid: "埋め込みリンクが無効です。", embedPreview: "プレビュー", embedLive: "公開ページで埋め込みが動作します" },
  ko: { lang: "ko", social: "소셜 미디어", gallery: "이미지 갤러리", form: "양식", map: "지도", embedInvalid: "삽입 링크가 올바르지 않습니다.", embedPreview: "미리보기", embedLive: "공개 페이지에서 삽입이 작동합니다" },
  ru: { lang: "ru", social: "Социальные сети", gallery: "Галерея изображений", form: "Форма", map: "Карта", embedInvalid: "Ссылка для встраивания недействительна.", embedPreview: "Предпросмотр", embedLive: "Встраивание будет работать на публичной странице" },
};

function landingLabels(locale?: string): LandingLabels {
  const key = String(locale ?? "vi").toLowerCase().split("-")[0] ?? "vi";
  return { ...LANDING_LABELS, ...(LANDING_LOCALE_OVERRIDES[key] ?? {}) };
}

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeColor(value: unknown, fallback: string): string {
  return typeof value === "string" && /^#[0-9a-f]{3,8}$/i.test(value)
    ? value
    : fallback;
}

function safeFontFamily(value: unknown): string {
  const allowed = new Set([
    "Arial",
    "Inter",
    "Georgia",
    "system-ui",
    "sans-serif",
    "serif",
    "monospace",
  ]);
  return typeof value === "string" && allowed.has(value)
    ? value
    : "Inter, system-ui, sans-serif";
}

function safeExternalUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}

function assetUrl(
  fileId: unknown,
  options: LandingRenderOptions,
): string | null {
  if (typeof fileId !== "string" || !fileId) return null;
  return (
    options.resolveAssetUrl?.(fileId) ??
    `/api/public/qr/${encodeURIComponent(options.qrId ?? "preview")}/files/${encodeURIComponent(fileId)}`
  );
}

function imageUrl(
  block: ImageBlock,
  options: LandingRenderOptions,
): string | null {
  return assetUrl(block.fileId, options) ?? safeExternalUrl(block.src);
}

function youtubeEmbed(value: string): string | null {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    if (host === "youtu.be") {
      const id = url.pathname.slice(1).split("/")[0];
      return id ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}` : null;
    }
    if (host === "youtube.com" || host === "www.youtube.com" || host === "www.youtube-nocookie.com") {
      const embed = url.pathname.match(/^\/embed\/([\w-]+)/)?.[1];
      const id = embed || url.searchParams.get("v");
      return id ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}` : null;
    }
  } catch {
    return null;
  }
  return null;
}

function vimeoEmbed(value: string): string | null {
  try {
    const url = new URL(value);
    if (!/(^|\.)vimeo\.com$/i.test(url.hostname)) return null;
    const id = url.pathname.match(/\/(\d+)(?:\/|$)/)?.[1];
    return id ? `https://player.vimeo.com/video/${id}` : null;
  } catch {
    return null;
  }
}

function formEmbed(block: FormBlock): string | null {
  const url = safeExternalUrl(block.url);
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (block.provider === "typeform" && /(^|\.)typeform\.com$/i.test(parsed.hostname) && parsed.pathname.startsWith("/to/")) return url;
    if (block.provider === "google-forms" && parsed.hostname === "docs.google.com" && parsed.pathname.startsWith("/forms/")) return url;
  } catch {
    return null;
  }
  return null;
}

function mapEmbed(block: MapBlock): string | null {
  const url = safeExternalUrl(block.url);
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return ["www.google.com", "maps.google.com", "google.com"].includes(parsed.hostname) && parsed.pathname === "/maps/embed"
      ? url
      : null;
  } catch {
    return null;
  }
}

function renderEmbed(
  src: string | null,
  title: string,
  provider: string,
  options: LandingRenderOptions,
  labels: LandingLabels,
): string {
  if (!src) return `<p class="embed-fallback">${labels.embedInvalid}</p>`;
  if (options.previewMode) {
    return `<div class="embed-preview" role="img" aria-label="${labels.embedPreview} ${escapeHtml(title || provider)}"><span>${escapeHtml(provider)}</span><strong>${escapeHtml(title || "Nội dung nhúng")}</strong><small>${labels.embedLive}</small></div>`;
  }
  return `<iframe class="embed-frame" src="${escapeHtml(src)}" title="${escapeHtml(title || provider)}" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" sandbox="allow-forms allow-scripts allow-same-origin"></iframe>`;
}

function renderLinks(block: LinkListBlock, labels: LandingLabels): string {
  return `<section class="landing-links" aria-label="${labels.gallery}">
    ${block.title ? `<h2>${escapeHtml(block.title)}</h2>` : ""}
    ${block.links.map((link) => `<a href="${escapeHtml(safeExternalUrl(link.url) ?? "#")}" rel="noopener noreferrer">${escapeHtml(link.label)}</a>`).join("")}
  </section>`;
}

function renderBlock(
  block: LandingBlock,
  theme: LandingPage["theme"],
  options: LandingRenderOptions,
  labels: LandingLabels,
): string {
  switch (block.type) {
    case "hero":
      return `<section class="landing-hero" style="background:${safeColor(block.background, "#2563eb")};color:${safeColor(block.textColor, "#ffffff")}">
        <h1>${escapeHtml(block.title)}</h1><p>${escapeHtml(block.subtitle)}</p>
      </section>`;
    case "text":
      return `<section class="landing-text" style="text-align:${["left", "center", "right"].includes(block.align) ? block.align : "left"};color:${safeColor(theme.textColor, "#111111")}"><p>${escapeHtml(block.content)}</p></section>`;
    case "image": {
      const src = imageUrl(block, options);
      return `<div class="landing-image">${src ? `<img src="${escapeHtml(src)}" alt="${escapeHtml(block.alt)}" loading="lazy">` : `<span>${escapeHtml(block.alt)}</span>`}</div>`;
    }
    case "button": {
      const buttonColor = safeColor(block.color, "#2563eb");
      const buttonStyle = block.style === "outline"
        ? `border:2px solid ${buttonColor};color:${buttonColor}`
        : block.style === "ghost"
          ? `color:${buttonColor}`
          : `background:${buttonColor};color:#fff`;
      return `<div class="landing-button"><a href="${escapeHtml(safeExternalUrl(block.url) ?? "#")}" class="button-${block.style === "outline" || block.style === "ghost" ? block.style : "solid"}" style="--button-color:${buttonColor};${buttonStyle}">${escapeHtml(block.text)}</a></div>`;
    }
    case "links":
      return renderLinks(block, labels);
    case "social":
      return `<nav class="landing-social" aria-label="${labels.social}">${block.links.map((link) => `<a href="${escapeHtml(safeExternalUrl(link.url) ?? "#")}" target="_blank" rel="noopener noreferrer">${escapeHtml(link.platform)}</a>`).join("")}</nav>`;
    case "gallery": {
      const sources = [
        ...(block.imageFileIds ?? []).map((id) => assetUrl(id, options)),
        ...(block.images ?? []).map((src) => safeExternalUrl(src)),
      ].filter((src): src is string => Boolean(src));
      return `<section class="landing-gallery" aria-label="${labels.gallery}">${block.title ? `<h2>${escapeHtml(block.title)}</h2>` : ""}${sources.map((src, index) => `<img src="${escapeHtml(src)}" alt="${labels.embedPreview} ${index + 1}" loading="lazy">`).join("")}</section>`;
    }
    case "video":
      return `<section class="landing-embed"><h2>${escapeHtml(block.title || labels.video)}</h2>${renderEmbed(block.provider === "youtube" ? youtubeEmbed(block.url) : vimeoEmbed(block.url), block.title, block.provider, options, labels)}</section>`;
    case "divider":
      return `<div class="landing-divider"><hr style="border-top-style:${["solid", "dashed", "dotted"].includes(block.style) ? block.style : "solid"}"></div>`;
    case "spacer":
      return `<div class="landing-spacer landing-spacer-${["small", "medium", "large"].includes(block.size) ? block.size : "medium"}" aria-hidden="true"></div>`;
    case "form":
      return `<section class="landing-embed"><h2>${escapeHtml(block.title || labels.form)}</h2>${renderEmbed(formEmbed(block), block.title, block.provider, options, labels)}</section>`;
    case "map":
      return `<section class="landing-embed"><h2>${escapeHtml(block.title || labels.map)}</h2>${renderEmbed(mapEmbed(block), block.title, "Google Maps", options, labels)}</section>`;
    case "html":
      return `<div class="landing-text"><p>${escapeHtml(block.html)}</p></div>`;
    default:
      return "";
  }
}

export function renderLandingPage(
  page: LandingPage,
  options: LandingRenderOptions = {},
): string {
  const labels = landingLabels(options.locale);
  const theme = page.theme ?? { fontFamily: "Inter", bgColor: "#ffffff", textColor: "#111111" };
  return `<!DOCTYPE html>
<html lang="${labels.lang}">
<head>
  <meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(page.title || "Landing page")}</title>
  <style>
    *{box-sizing:border-box;margin:0;padding:0}
    body{font-family:${safeFontFamily(theme.fontFamily)};background:${safeColor(theme.bgColor, "#fff")};color:${safeColor(theme.textColor, "#111")};min-height:100vh}
    main{width:min(100%,720px);margin:0 auto;padding:0 18px 44px}.landing-hero{margin:0 -18px 18px;padding:58px 22px;text-align:center}.landing-hero h1{font-size:clamp(30px,8vw,54px);line-height:1.05}.landing-hero p{margin-top:12px;line-height:1.6}.landing-text,.landing-image,.landing-button,.landing-links,.landing-social,.landing-gallery,.landing-embed,.landing-divider{padding:14px 2px}.landing-text p{white-space:pre-wrap;line-height:1.7}.landing-image{text-align:center}.landing-image img{max-width:100%;height:auto;border-radius:14px}.landing-button{text-align:center}.landing-button a{display:inline-block;border-radius:10px;padding:13px 26px;font-weight:800;text-decoration:none}.button-solid{background:var(--button-color);color:#fff}.button-outline{border:2px solid var(--button-color);color:var(--button-color)}.button-ghost{color:var(--button-color)}.landing-links{display:grid;gap:10px}.landing-links h2,.landing-gallery h2,.landing-embed h2{margin-bottom:10px;font-size:20px}.landing-links a{display:block;border:1px solid color-mix(in srgb,var(--button-color,#2563eb) 22%,#ddd);border-radius:12px;background:#fff;padding:14px 16px;color:inherit;font-weight:700;text-align:center;text-decoration:none}.landing-social{display:flex;flex-wrap:wrap;justify-content:center;gap:9px}.landing-social a{border-radius:999px;background:${safeColor(theme.textColor, "#111")};padding:9px 14px;color:${safeColor(theme.bgColor, "#fff")};font-size:13px;text-decoration:none}.landing-gallery{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.landing-gallery h2{grid-column:1/-1}.landing-gallery img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:12px}.landing-gallery img:first-of-type{grid-column:1/-1;aspect-ratio:16/9}.landing-embed h2{text-align:center}.embed-frame{display:block;width:100%;min-height:360px;border:0;border-radius:14px;background:#fff}.embed-preview{display:grid;gap:7px;place-items:center;min-height:180px;border:1px dashed #9aa6b2;border-radius:14px;background:linear-gradient(135deg,#f8fafc,#eef2ff);padding:24px;text-align:center;color:#475569}.embed-preview span{font-size:11px;font-weight:800;letter-spacing:.12em;text-transform:uppercase}.embed-preview strong{font-size:18px;color:#17202a}.embed-preview small{font-size:12px}.embed-fallback{padding:18px;border-radius:12px;background:#fff3f2;color:#b42318;text-align:center}.landing-divider{padding-top:24px;padding-bottom:24px}.landing-divider hr{border:0;border-top-width:1px;border-color:#d8dee5}.landing-spacer-small{height:16px}.landing-spacer-medium{height:40px}.landing-spacer-large{height:80px}
    ${options.previewMode ? "a{pointer-events:none}body{font-size:15px}.embed-frame{display:none}" : ""}
  </style>
</head>
<body${options.previewMode ? ' data-preview="true"' : ""}><main>${(page.blocks ?? []).map((block) => renderBlock(block, theme, options, labels)).join("\n")}</main></body>
</html>`;
}
