"use client";

import { useEffect, useState } from "react";

export default function VerifyPage() {
  const [status, setStatus] = useState<"loading" | "verified" | "error">("loading");

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("token");
    if (!token) return setStatus("error");
    fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then((r) => r.json())
      .then((d) => setStatus(d.status === "verified" ? "verified" : "error"));
  }, []);

  return (
    <main className="mx-auto max-w-sm p-8 text-center">
      {status === "loading" && <p>Đang xác minh…</p>}
      {status === "verified" && (
        <>
          <h1 className="mb-4 text-2xl font-bold">Email đã xác minh ✓</h1>
          <a className="text-blue-600" href="/login">Đăng nhập</a>
        </>
      )}
      {status === "error" && (
        <>
          <h1 className="mb-4 text-2xl font-bold">Liên kết không hợp lệ</h1>
          <p className="text-sm text-gray-600">Token sai hoặc đã hết hạn.</p>
        </>
      )}
    </main>
  );
}
