"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { QrCode, Eye, EyeOff } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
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
  const [showPassword, setShowPassword] = useState(false);
  const [challenge, setChallenge] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [attemptsRemaining, setAttemptsRemaining] = useState<number | null>(null);
  const [retryAfterSec, setRetryAfterSec] = useState(0);
  const [ssoProviders, setSsoProviders] = useState<{ id: string; label: string }[]>([]);
  const [ssoChecking, setSsoChecking] = useState(false);
  const [ssoNotFound, setSsoNotFound] = useState(false);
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
    setAttemptsRemaining(null);
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (data.status === "ok") return (window.location.href = "/dashboard");
    if (data.status === "needs_2fa") return setChallenge(data.challenge);
    if (data.status === "rate_limited") {
      const secs = Math.ceil((data.retryAfterMs ?? 60000) / 1000);
      setRetryAfterSec(secs);
      setAttemptsRemaining(0);
      setError("rate_limited");
      return;
    }
    // invalid — show remaining attempts warning when low
    const remaining = data.attemptsRemaining ?? null;
    setAttemptsRemaining(remaining);
    setError("Email hoặc mật khẩu không đúng.");
  }

  async function findSso() {
    setSsoNotFound(false);
    if (!email.includes("@")) {
      setError("Nhập email công ty để tìm cấu hình SSO.");
      return;
    }
    setError("");
    setSsoChecking(true);
    try {
      const res = await fetch("/api/auth/sso/lookup", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json().catch(() => ({}))) as { providers?: { id: string; label: string }[] };
      const found = data.providers ?? [];
      setSsoProviders(found);
      if (found.length === 0) setSsoNotFound(true);
      const only = found.length === 1 ? found[0] : undefined;
      if (only) window.location.href = `/api/auth/sso/${only.id}`;
    } finally {
      setSsoChecking(false);
    }
  }

  async function submit2fa(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/auth/login/2fa", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ challenge, code }),
    });
    const data = await res.json();
    if (data.status === "ok") return (window.location.href = "/dashboard");
    setError("Mã 2FA không đúng.");
  }

  return (
    <main id="content" className="grid min-h-dvh place-items-center bg-muted/30 p-6">
      <div className="w-full max-w-sm">
      <Card>
        <CardHeader className="items-center text-center">
          <span className="mb-1 grid size-10 place-items-center rounded-lg bg-primary text-primary-foreground">
            <QrCode className="size-5" />
          </span>
          <CardTitle className="text-xl">{challenge ? "Xác thực 2 lớp" : "Đăng nhập QRStudio"}</CardTitle>
        </CardHeader>
        <CardContent>
          {error && (
            <div
              role="alert"
              className="mb-4 rounded-md bg-destructive/10 border border-destructive/30 px-3 py-2.5 text-sm text-destructive"
            >
              {error === "rate_limited" ? (
                retryAfterSec > 0
                  ? `Tài khoản tạm khoá. Thử lại sau ${fmtCountdown(retryAfterSec)}.`
                  : "Tài khoản đã mở khoá. Bạn có thể thử lại."
              ) : (
                <>
                  {error}
                  {attemptsRemaining !== null && attemptsRemaining <= 2 && attemptsRemaining > 0 && (
                    <span className="block mt-0.5 text-[12px] font-medium">
                      Còn {attemptsRemaining} lần thử trước khi bị khoá 15 phút.
                    </span>
                  )}
                </>
              )}
            </div>
          )}
          {!challenge ? (
            <form onSubmit={submit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between gap-3">
                  <Label htmlFor="pw">Mật khẩu</Label>
                  <Link
                    href="/reset"
                    className="text-[12.5px] text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
                  >
                    Quên mật khẩu?
                  </Link>
                </div>
                <div className="relative">
                  <Input
                    id="pw"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pr-10"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground"
                    tabIndex={-1}
                    aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  >
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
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
          {!challenge && (
            <>
              <div className="my-5 flex items-center gap-3">
                <span className="h-px flex-1 bg-border" />
                <span className="text-[11.5px] text-muted-foreground">hoặc</span>
                <span className="h-px flex-1 bg-border" />
              </div>
              <a
                href="/api/auth/oauth/google"
                className={cn(buttonVariants({ variant: "outline", size: "lg" }), "w-full")}
              >
                Đăng nhập với Google
              </a>
            </>
          )}

          <div className="mt-4 pt-4 border-t">
            {ssoProviders.length > 1 && (
              <div className="mb-3 flex flex-col gap-1.5">
                {ssoProviders.map((p) => (
                  <a
                    key={p.id}
                    href={`/api/auth/sso/${p.id}`}
                    className={cn(buttonVariants({ variant: "outline", size: "lg" }), "w-full")}
                  >
                    Đăng nhập với {p.label}
                  </a>
                ))}
              </div>
            )}
            {ssoNotFound && (
              <p className="mb-2 text-center text-[12px] text-muted-foreground">
                Không tìm thấy cấu hình SSO cho domain email này.
              </p>
            )}
            <p className="text-center text-[12px] text-muted-foreground">
              Doanh nghiệp?{" "}
              <button
                type="button"
                onClick={findSso}
                disabled={ssoChecking}
                className="text-primary font-medium hover:underline disabled:opacity-60"
              >
                {ssoChecking ? "Đang tìm SSO…" : "Đăng nhập SSO"}
              </button>
            </p>
          </div>
        </CardContent>
      </Card>

      <p className="mt-5 text-center text-[13px] text-muted-foreground">
        Chưa có tài khoản?{" "}
        <Link href="/register" className="font-medium text-foreground underline-offset-4 hover:underline">
          Tạo tài khoản
        </Link>
        <span className="mx-2 text-border">·</span>
        <Link href="/" className="underline-offset-4 hover:text-foreground hover:underline">
          Về trang chủ
        </Link>
      </p>
      </div>
    </main>
  );
}
