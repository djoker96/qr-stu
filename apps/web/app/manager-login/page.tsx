"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export default function ManagerLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [challenge, setChallenge] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch(challenge ? "/api/manager/auth/2fa" : "/api/manager/auth/login", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify(challenge ? { challenge, code } : { email, password }),
      });
      const result = await response.json();
      if (result.status === "needs_2fa") setChallenge(result.challenge);
      else if (result.status === "ok") router.replace("/admin");
      else setError(response.status === 429 ? "Thử lại sau ít phút." : "Không thể đăng nhập. Kiểm tra thông tin và quyền quản trị.");
    } catch { setError("Không thể kết nối. Thử lại sau."); }
    finally { setBusy(false); }
  }

  return <main id="content" className="grid min-h-dvh place-items-center p-5">
    <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-xl border bg-card p-6 shadow-sm">
      <h1 className="text-xl font-semibold">Đăng nhập quản trị</h1>
      {challenge ? <label className="block text-sm">Mã xác thực hai lớp
        <input value={code} onChange={(e) => setCode(e.target.value)} autoComplete="one-time-code" inputMode="numeric" required
          className="mt-1 w-full rounded-lg border bg-background px-3 py-2" />
      </label> : <>
        <label className="block text-sm">Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required
            className="mt-1 w-full rounded-lg border bg-background px-3 py-2" />
        </label>
        <label className="block text-sm">Mật khẩu
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required
            className="mt-1 w-full rounded-lg border bg-background px-3 py-2" />
        </label>
      </>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <button disabled={busy} className="w-full rounded-lg bg-primary px-4 py-2 font-medium text-primary-foreground disabled:opacity-50">
        {challenge ? "Xác nhận" : "Tiếp tục"}
      </button>
    </form>
  </main>;
}
