"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { QrCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

function fmtCountdown(s: number): string {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return m > 0 ? `${m}:${String(sec).padStart(2, "0")}` : `${sec}s`;
}

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [userId, setUserId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [retryAfterSec, setRetryAfterSec] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (retryAfterSec <= 0) return;
    timerRef.current = setInterval(() => {
      setRetryAfterSec((s) => {
        if (s <= 1) {
          clearInterval(timerRef.current!);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(timerRef.current!);
  }, [retryAfterSec > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (data.status === "ok") return (window.location.href = "/dashboard");
    if (data.status === "needs_2fa") return setUserId(data.userId);
    if (data.status === "rate_limited") {
      const secs = Math.ceil((data.retryAfterMs ?? 60000) / 1000);
      setRetryAfterSec(secs);
      setError("rate_limited");
      return;
    }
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
    if (data.status === "ok") return (window.location.href = "/dashboard");
    setError("Mã 2FA không đúng.");
  }

  return (
    <main className="grid min-h-screen place-items-center bg-muted/30 p-6">
      <Card className="w-full max-w-sm">
        <CardHeader className="items-center text-center">
          <span className="mb-1 grid size-10 place-items-center rounded-lg bg-primary text-primary-foreground">
            <QrCode className="size-5" />
          </span>
          <CardTitle className="text-xl">{userId ? "Xác thực 2 lớp" : "Đăng nhập QRStudio"}</CardTitle>
        </CardHeader>
        <CardContent>
          {error && (
            <p className="mb-4 text-sm text-destructive">
              {error === "rate_limited"
                ? retryAfterSec > 0
                  ? `Quá nhiều lần thử. Thử lại sau ${fmtCountdown(retryAfterSec)}.`
                  : "Quá nhiều lần thử. Bạn có thể thử lại."
                : error}
            </p>
          )}
          {!userId ? (
            <form onSubmit={submit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="pw">Mật khẩu</Label>
                <Input id="pw" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
              </div>
              <Button type="submit" className="w-full" disabled={retryAfterSec > 0}>
                {retryAfterSec > 0 ? `Thử lại sau ${fmtCountdown(retryAfterSec)}` : "Đăng nhập"}
              </Button>
            </form>
          ) : (
            <form onSubmit={submit2fa} className="flex flex-col gap-4">
              <p className="text-sm text-muted-foreground">Nhập mã 2FA từ ứng dụng xác thực.</p>
              <Input inputMode="numeric" placeholder="Mã 6 số" value={code} onChange={(e) => setCode(e.target.value)} required />
              <Button type="submit" className="w-full">Xác nhận</Button>
            </form>
          )}
          <div className="mt-5 flex flex-col gap-1.5 text-sm">
            <Link className="text-primary" href="/register">Tạo tài khoản</Link>
            <Link className="text-primary" href="/reset">Quên mật khẩu?</Link>
            <Link className="text-primary" href="/api/auth/oauth/google">Đăng nhập với Google</Link>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
