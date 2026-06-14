// Trang brand cho QR hết hạn/paused không có fallback (docs/04_decisions Q4 redirect).
// Task 8 sẽ làm đẹp; bản tối thiểu trả HTML 410.
export function expiredPage(): Response {
  const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>QR hết hiệu lực</title></head>
<body style="font-family:system-ui;text-align:center;padding:48px">
<h1>QR Code không còn hiệu lực</h1>
<p>Mã QR này đã hết hạn hoặc tạm dừng. Liên hệ người tạo để biết thêm.</p>
</body></html>`;
  return new Response(html, {
    status: 410,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}
