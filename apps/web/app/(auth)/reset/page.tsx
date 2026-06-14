"use client";

import { useEffect, useState } from "react";

export default function ResetPage() {
  const [token, setToken] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    setToken(new URLSearchParams(window.location.search).get("token"));
  }, []);

  async function requestReset(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/auth/reset/request", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email }),
    });
    setMsg("Nếu email tồn tại, liên kết đặt lại đã được gửi.");
  }

  async function confirmReset(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/auth/reset/confirm", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token, password }),
    });
    const data = await res.json();
    setMsg(data.status === "ok" ? "Đổi mật khẩu thành công. Hãy đăng nhập lại." : "Token không hợp lệ/hết hạn.");
  }

  return (
    <main className="mx-auto max-w-sm p-8">
      <h1 className="mb-6 text-2xl font-bold">Đặt lại mật khẩu</h1>
      {msg && <p className="mb-4 text-sm text-gray-700">{msg}</p>}
      {!token ? (
        <form onSubmit={requestReset} className="space-y-4">
          <input className="w-full rounded border p-2" type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <button className="w-full rounded bg-black p-2 text-white" type="submit">Gửi liên kết</button>
        </form>
      ) : (
        <form onSubmit={confirmReset} className="space-y-4">
          <input className="w-full rounded border p-2" type="password" placeholder="Mật khẩu mới (≥8 ký tự)" value={password} onChange={(e) => setPassword(e.target.value)} required />
          <button className="w-full rounded bg-black p-2 text-white" type="submit">Đổi mật khẩu</button>
        </form>
      )}
    </main>
  );
}
