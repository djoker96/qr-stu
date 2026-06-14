"use client";

import { useState } from "react";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [userId, setUserId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (data.status === "ok") return (window.location.href = "/settings");
    if (data.status === "needs_2fa") return setUserId(data.userId);
    if (data.status === "rate_limited") return setError("Quá nhiều lần thử. Thử lại sau.");
    setError("Email hoặc mật khẩu không đúng.");
  }

  async function submit2fa(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/auth/login/2fa", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ userId, code }),
    });
    const data = await res.json();
    if (data.status === "ok") return (window.location.href = "/settings");
    setError("Mã 2FA không đúng.");
  }

  return (
    <main className="mx-auto max-w-sm p-8">
      <h1 className="mb-6 text-2xl font-bold">Đăng nhập</h1>
      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}
      {!userId ? (
        <form onSubmit={submit} className="space-y-4">
          <input className="w-full rounded border p-2" type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <input className="w-full rounded border p-2" type="password" placeholder="Mật khẩu" value={password} onChange={(e) => setPassword(e.target.value)} required />
          <button className="w-full rounded bg-black p-2 text-white" type="submit">Đăng nhập</button>
        </form>
      ) : (
        <form onSubmit={submit2fa} className="space-y-4">
          <p className="text-sm text-gray-600">Nhập mã 2FA từ ứng dụng xác thực.</p>
          <input className="w-full rounded border p-2" inputMode="numeric" placeholder="Mã 6 số" value={code} onChange={(e) => setCode(e.target.value)} required />
          <button className="w-full rounded bg-black p-2 text-white" type="submit">Xác nhận</button>
        </form>
      )}
      <div className="mt-4 space-y-1 text-sm">
        <a className="block text-blue-600" href="/register">Tạo tài khoản</a>
        <a className="block text-blue-600" href="/reset">Quên mật khẩu?</a>
        <a className="block text-blue-600" href="/api/auth/oauth/google">Đăng nhập với Google</a>
      </div>
    </main>
  );
}
