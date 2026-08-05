import { ImageResponse } from "next/og";

export const alt = "QRStudio — Tạo mã QR miễn phí trực tuyến";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#0f1210",
          padding: 72,
          color: "#fafafa",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: 14,
              background: "#a8e832",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#24310a",
              fontSize: 30,
              fontWeight: 700,
            }}
          >
            Q
          </div>
          <div style={{ fontSize: 30, fontWeight: 600, letterSpacing: -0.5 }}>QRStudio</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          {/* satori: mỗi dòng là một div riêng — thẻ <br/> trong div nhiều con sẽ làm build đổ. */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              fontSize: 76,
              fontWeight: 600,
              letterSpacing: -2.5,
              lineHeight: 1.05,
            }}
          >
            <div>Tạo mã QR miễn phí</div>
            <div>trực tuyến trong vài bước.</div>
          </div>
          <div style={{ fontSize: 30, color: "#a1a1aa", letterSpacing: -0.4 }}>
            Tùy chỉnh, xem trước và quản lý QR theo nhu cầu của bạn.
          </div>
        </div>

        <div style={{ display: "flex", gap: 10 }}>
          {[220, 120, 64, 300].map((w, i) => (
            <div key={i} style={{ width: w, height: 8, borderRadius: 4, background: i === 0 ? "#a8e832" : "#2a2f27" }} />
          ))}
        </div>
      </div>
    ),
    size,
  );
}
