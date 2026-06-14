"use client";

import { useEffect, useState } from "react";

export default function InviteAcceptPage() {
  const [status, setStatus] = useState<string>("loading");

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("token");
    if (!token) return setStatus("invalid");
    fetch("/api/workspaces/invites/accept", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (r) => {
        const d = await r.json();
        if (d.status === "ok") {
          window.location.href = `/workspaces/${d.workspaceId}`;
        } else if (r.status === 401) {
          // chưa đăng nhập → tới login rồi quay lại
          window.location.href = `/login?next=${encodeURIComponent(window.location.href)}`;
        } else {
          setStatus(d.status ?? "error");
        }
      })
      .catch(() => setStatus("error"));
  }, []);

  return (
    <main className="mx-auto max-w-sm p-8 text-center">
      {status === "loading" && <p>Đang xử lý lời mời…</p>}
      {status !== "loading" && (
        <>
          <h1 className="mb-2 text-2xl font-bold">Lời mời không hợp lệ</h1>
          <p className="text-sm text-gray-600">Trạng thái: {status}</p>
        </>
      )}
    </main>
  );
}
