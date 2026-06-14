import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "QR Code SaaS",
  description: "Tạo, quản lý và theo dõi QR Code chuyên nghiệp.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
