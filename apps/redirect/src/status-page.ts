// Trang brand cho QR hết hạn/paused không có fallback (docs/04_decisions Q4 redirect).
type Reason = "scheduled" | "expired" | "paused" | "archived" | "draft" | "taken_down";

const COPY: Record<Reason, { title: string; msg: string }> = {
  scheduled: { title: "Mã QR chưa có hiệu lực", msg: "Chưa đến thời gian bắt đầu. Vui lòng quét lại sau." },
  expired: { title: "QR Code đã hết hạn", msg: "Mã QR này đã hết hiệu lực. Liên hệ người tạo để được cập nhật." },
  paused: { title: "QR Code tạm dừng", msg: "Mã QR này đang tạm dừng. Vui lòng thử lại sau." },
  archived: { title: "QR Code đã lưu trữ", msg: "Mã QR này không còn được sử dụng." },
  draft: { title: "QR Code chưa kích hoạt", msg: "Mã QR này chưa sẵn sàng." },
  taken_down: { title: "QR Code đã bị gỡ", msg: "Mã QR này đã bị gỡ do vi phạm điều khoản sử dụng." },
};

export interface BrandParams {
  brandColor?: string | null;
  brandLogo?: string | null;
  brandName?: string | null;
}

export function expiredPage(reason: Reason = "expired", brand?: BrandParams | null): Response {
  const c = COPY[reason];
  const color = brand?.brandColor && /^#[0-9a-f]{6}$/i.test(brand.brandColor)
    ? brand.brandColor
    : "#2563eb";
  const logoUrl = safeWebUrl(brand?.brandLogo, ["https:"]);
  const logoHtml = logoUrl
    ? `<img src="${escapeHtml(logoUrl)}" alt="Logo" style="max-height:40px;margin-bottom:16px"/>`
    : `<div class="logo">${escapeHtml(brand?.brandName ?? "QR-stu.com")}</div>`;
  const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${c.title}</title>
<style>body{font-family:system-ui,-apple-system,sans-serif;display:flex;min-height:100vh;
align-items:center;justify-content:center;margin:0;background:#f8fafc;color:#0f172a}
.card{max-width:420px;text-align:center;padding:40px 28px;background:#fff;border-radius:16px;
box-shadow:0 1px 3px rgba(0,0,0,.1)}h1{font-size:20px;margin:0 0 12px}p{color:#64748b;margin:0}
.logo{font-weight:700;color:${color};margin-bottom:20px}</style></head>
<body><div class="card">${logoHtml}
<h1>${c.title}</h1><p>${c.msg}</p></div></body></html>`;
  return new Response(html, {
    status: reason === "scheduled" ? 403 : 410,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "content-security-policy": "default-src 'none'; img-src https:; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'",
      "x-content-type-options": "nosniff",
    },
  });
}

export function passwordPage(message = "Nhập mật khẩu để tiếp tục", status = 401, retryAfter?: string): Response {
  const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>QR được bảo vệ</title>
<style>
*{box-sizing:border-box}
body{font:16px/1.5 system-ui,sans-serif;min-height:100vh;min-height:100svh;display:grid;place-items:center;
margin:0;padding:16px;background:#f8fafc;color:#0f172a}
main{width:min(100%,400px);padding:28px;border-radius:20px;background:#fff;box-shadow:0 5px 28px #0f172a12}
h1{font-size:22px;margin:0}p{margin:6px 0 24px;color:#475569}
label{font-size:14px;font-weight:600}
input,button{width:100%;border-radius:10px;padding:11px 14px;font:inherit}
input{margin:6px 0 18px;border:1px solid #64748b}
button{border:0;background:#0f766e;color:#fff;font-weight:600;cursor:pointer}
:focus-visible{outline:3px solid #0f766e;outline-offset:3px}
</style></head><body><main><h1>QR được bảo vệ</h1>
<p id="message">${escapeHtml(message)}</p><form method="post">
<label for="password">Mật khẩu</label>
<input id="password" name="password" type="password" required autocomplete="current-password" aria-describedby="message">
<button type="submit">Tiếp tục</button></form></main></body></html>`;
  return new Response(html, {
    status,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
      "x-content-type-options": "nosniff",
      ...(retryAfter ? { "retry-after": retryAfter } : {}),
    },
  });
}

// A direct cross-origin redirect after POST is blocked by form-action 'self'.
export function passwordRedirectPage(destination: string): Response {
  const target = safeWebUrl(destination, ["https:", "http:"]);
  if (!target) {
    return new Response("Đường dẫn không hợp lệ", { status: 400 });
  }
  const href = escapeHtml(target);
  return new Response(`<!doctype html><html lang="vi"><head><meta charset="utf-8">
<meta http-equiv="refresh" content="0;url=${href}"><title>Đang chuyển hướng</title></head>
<body><a href="${href}" rel="noreferrer">Tiếp tục</a></body></html>`, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "private, no-store",
      "referrer-policy": "no-referrer",
      "content-security-policy": "default-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'",
    },
  });
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeWebUrl(value: string | null | undefined, protocols: string[]): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return protocols.includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}
