import { renderHostedQrPage } from "@qr/qr-core/hosted-page";
import type { QrDesign } from "@qr/qr-core";

export type ScanPreviewType =
  | "url"
  | "pdf"
  | "links"
  | "vcard"
  | "gallery"
  | "menu"
  | "app"
  | "coupon"
  | "wifi"
  | "social";

interface ScanPreviewOptions {
  type: ScanPreviewType;
  content: Record<string, unknown>;
  assetUrls: Record<string, string>;
  design?: QrDesign | Record<string, unknown>;
}

const HOSTED_TYPES = new Set<ScanPreviewType>([
  "pdf",
  "links",
  "vcard",
  "gallery",
  "menu",
  "app",
  "coupon",
  "social",
]);

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function color(value: unknown, fallback: string): string {
  return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value)
    ? value
    : fallback;
}

function safeWebsiteUrl(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  try {
    const url = new URL(value.trim());
    return url.protocol === "http:" || url.protocol === "https:"
      ? url.toString()
      : undefined;
  } catch {
    return undefined;
  }
}

function websiteRedirectDocument(options: ScanPreviewOptions): string {
  const destination = safeWebsiteUrl(options.content.url);
  const message = destination
    ? "Đang mở trang web…"
    : "Nhập URL hợp lệ để mô phỏng.";

  return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <title>${message}</title>
  <style>
    *{box-sizing:border-box}
    body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:#fff;color:#657078;font-family:"Inter","Noto Sans","Segoe UI",sans-serif;font-size:15px;font-weight:500;text-align:center}
    main{display:grid;gap:12px;max-width:520px}
    h1{margin:0;font-size:24px;font-weight:500;line-height:1.25}
    p{margin:0;overflow-wrap:anywhere;font-size:15px;font-weight:500;line-height:1.5}
  </style>
</head>
<body data-preview="true" data-redirect="direct"><main><h1>${message}</h1>${destination ? `<p>${escapeHtml(destination)}</p>` : ""}</main></body>
</html>`;
}

function outcomeDocument(options: ScanPreviewOptions): string {
  const foreground = color(options.design?.foreground, "#0f766e");
  const background = color(options.design?.background, "#f4f1e8");
  const wifi = options.type === "wifi";
  const title = wifi ? "Kết nối Wi-Fi" : "Sẵn sàng mở liên kết";
  const eyebrow = wifi ? "MẠNG WI-FI" : "TRANG WEB";
  const ssid = escapeHtml(options.content.ssid);
  const auth = escapeHtml(
    options.content.auth === "nopass" ? "Không mật khẩu" : options.content.auth,
  );
  const hidden = options.content.hidden ? "Có" : "Không";
  const url = escapeHtml(options.content.url);
  const detail = wifi
    ? `<section class="network-card">
        <div><small>Tên mạng</small><strong>${ssid}</strong></div>
        <div><small>Bảo mật</small><strong>${auth}</strong></div>
        <div><small>Mạng ẩn</small><strong>${hidden}</strong></div>
      </section>
      ${options.content.auth === "nopass" ? "" : '<p class="secret">Mật khẩu được bảo vệ &bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;</p>'}`
    : `<div class="url">${url}</div><span class="action">Mở trang web</span>`;

  return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <title>${title}</title>
  <style>
    :root{color-scheme:light;--accent:${foreground};--paper:${background};--ink:#17202a;--muted:#657078}
    *{box-sizing:border-box}
    body{margin:0;min-height:100vh;background:linear-gradient(155deg,var(--paper),#fff 72%);color:var(--ink);font-family:"Inter","Noto Sans","Segoe UI",sans-serif;font-size:15px;font-weight:500}
    .outcome{display:grid;min-height:100vh;place-content:center;padding:36px 22px;text-align:center}
    .signal{position:relative;width:112px;height:112px;margin:0 auto 24px;border-radius:32px;background:var(--accent);box-shadow:0 22px 50px color-mix(in srgb,var(--accent) 30%,transparent)}
    .signal:before,.signal:after{content:"";position:absolute;inset:28px;border:8px solid #fff;border-left-color:transparent;border-right-color:transparent;border-bottom-color:transparent;border-radius:50%}
    .signal:after{inset:48px;border-width:7px}
    .eyebrow{margin:0 0 12px;color:var(--accent);font-size:11px;font-weight:900;letter-spacing:.16em}
    h1{max-width:420px;margin:0 auto;font-size:24px;font-weight:500;line-height:1.2;letter-spacing:-.02em}
    .lede{max-width:420px;margin:14px auto 25px;color:var(--muted);font-size:15px;line-height:1.6}
    .url,.network-card{width:min(100%,480px);margin:0 auto 18px;border:1px solid rgba(23,32,42,.09);border-radius:18px;background:rgba(255,255,255,.9);box-shadow:0 16px 38px rgba(23,32,42,.08)}
    .url{padding:17px;overflow-wrap:anywhere;font-size:14px;font-weight:700}
    .network-card{display:grid;text-align:left}
    .network-card div{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:15px 17px}
    .network-card div+div{border-top:1px solid rgba(23,32,42,.08)}
    .network-card small{color:var(--muted);font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.08em}
    .network-card strong{max-width:58%;overflow-wrap:anywhere;text-align:right;font-size:14px}
    .action{display:block;width:min(100%,480px);margin:0 auto;border-radius:15px;background:var(--accent);padding:15px 20px;color:#fff;font-weight:800}
    .secret{color:var(--muted);font-size:12px;font-weight:700}
    body[data-preview="true"] .outcome,body[data-preview="true"] .outcome *{font-size:15px!important;font-weight:500!important}
    body[data-preview="true"] .outcome h1{font-size:24px!important}
  </style>
</head>
<body data-preview="true"><main class="outcome">
  <div class="signal" aria-hidden="true"></div>
  <p class="eyebrow">${eyebrow}</p>
  <h1>${title}</h1>
  <p class="lede">${wifi ? "Thiết bị sẽ đề nghị kết nối với thông tin mạng dưới đây." : "Thiết bị sẽ mở địa chỉ này bằng trình duyệt mặc định."}</p>
  ${detail}
</main></body>
</html>`;
}

export function buildQrScanPreviewDocument(
  options: ScanPreviewOptions,
): string {
  if (options.type === "url") return websiteRedirectDocument(options);
  if (!HOSTED_TYPES.has(options.type)) return outcomeDocument(options);
  return renderHostedQrPage({
    qrId: "preview",
    contentType: options.type,
    content: options.content,
    design: options.design,
    previewMode: true,
    resolveAssetUrl: (fileId) => options.assetUrls[fileId] ?? "#",
  });
}
