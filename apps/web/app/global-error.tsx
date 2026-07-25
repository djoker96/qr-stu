"use client";

// Bắt lỗi xảy ra ở chính root layout — phải tự render <html>/<body>, không dùng được token của app.
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="vi">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "grid",
          placeItems: "center",
          padding: "1.5rem",
          background: "#fafafa",
          color: "#18181b",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <div style={{ maxWidth: "26rem", textAlign: "center" }}>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 600, letterSpacing: "-0.02em", margin: 0 }}>
            Ứng dụng không khởi động được
          </h1>
          <p style={{ marginTop: "0.75rem", lineHeight: 1.6, color: "#52525b" }}>
            Đã xảy ra lỗi ở tầng ngoài cùng. Tải lại trang, nếu vẫn vậy thì thử lại sau ít phút.
          </p>
          {error.digest && (
            <p style={{ marginTop: "1rem", fontFamily: "ui-monospace, monospace", fontSize: "0.75rem", color: "#71717a" }}>
              {error.digest}
            </p>
          )}
          <button
            onClick={reset}
            style={{
              marginTop: "1.75rem",
              cursor: "pointer",
              borderRadius: "0.5rem",
              border: "none",
              background: "#18181b",
              color: "#fafafa",
              padding: "0.625rem 1.125rem",
              fontSize: "0.875rem",
              fontWeight: 500,
            }}
          >
            Tải lại
          </button>
        </div>
      </body>
    </html>
  );
}
