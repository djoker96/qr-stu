"use client";

import { useState } from "react";

export default function RegisterPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      // captchaToken: dev dùng placeholder; prod cần Turnstile widget token thật.
      body: JSON.stringify({ email, password, captchaToken: "dev" }),
    });
    const data = await res.json();
    if (data.ok) return setDone(true);
    if (data.error === "weak_password") return setError("Mật khẩu tối thiểu 8 ký tự.");
    setError("Đăng ký thất bại. Thử lại.");
  }

  if (done) {
    return (
      <main className="mx-auto max-w-sm p-8">
        <h1 className="mb-4 text-2xl font-bold">Kiểm tra email</h1>
        <p className="text-sm text-gray-600">Đã gửi liên kết xác minh tới email của bạn.</p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-sm p-8">
      <h1 className="mb-6 text-2xl font-bold">Tạo tài khoản</h1>
      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}
      <form onSubmit={submit} className="space-y-4">
        <input className="w-full rounded border p-2" type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input className="w-full rounded border p-2" type="password" placeholder="Mật khẩu (≥8 ký tự)" value={password} onChange={(e) => setPassword(e.target.value)} required />
        <button className="w-full rounded bg-black p-2 text-white" type="submit">Đăng ký</button>
      </form>
      <a className="mt-4 block text-sm text-blue-600" href="/login">Đã có tài khoản? Đăng nhập</a>
    </main>
  );
}
