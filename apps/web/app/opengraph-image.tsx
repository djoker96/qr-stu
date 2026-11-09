import { ImageResponse } from "next/og";

export const alt = "QR STUDIO";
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
              background: "#15C654",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#052B13",
              fontSize: 30,
              fontWeight: 700,
            }}
          >
            Q
          </div>
          <div style={{ fontSize: 30, fontWeight: 600, letterSpacing: -0.5 }}>QR STUDIO</div>
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div
            style={{
              width: 300,
              height: 300,
              border: "18px solid #15C654",
              borderRadius: 32,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#15C654",
              fontSize: 96,
              fontWeight: 700,
            }}
          >
            QR
          </div>
        </div>

        <div style={{ display: "flex", gap: 10 }}>
          {[220, 120, 64, 300].map((w, i) => (
            <div key={i} style={{ width: w, height: 8, borderRadius: 4, background: i === 0 ? "#15C654" : "#2a2f27" }} />
          ))}
        </div>
      </div>
    ),
    size,
  );
}
