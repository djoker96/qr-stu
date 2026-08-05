"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import { AuthShell } from "@/components/auth-shell";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { safeReturnTo } from "@/lib/auth/return-to";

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
  const [next, setNext] = useState("/dashboard");
  const [magicLoading, setMagicLoading] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    setNext(safeReturnTo(new URLSearchParams(window.location.search).get("next")));
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get("token");
    if (!token) return;
    setMagicLoading(true);
    void fetch("/api/auth/magic-link/consume", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then((response) => response.json().catch(() => ({})))
      .then((data) => {
        if (data.status === "ok") {
          window.location.href = safeReturnTo(params.get("next"));
        } else {
          setError("Liên kết đăng nhập không còn hiệu lực.");
        }
      })
      .catch(() => setError("Không thể xác thực liên kết đăng nhập."))
      .finally(() => setMagicLoading(false));
  }, []);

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
    if (data.status === "ok") return (window.location.href = next);
    if (data.status === "needs_2fa") return setChallenge(data.challenge);
    if (data.status === "rate_limited") {
      const secs = Math.ceil((data.retryAfterMs ?? 60000) / 1000);
      setRetryAfterSec(secs);
      setAttemptsRemaining(0);
      setError("rate_limited");
      return;
    }
    setAttemptsRemaining(data.attemptsRemaining ?? null);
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
    if (data.status === "ok") return (window.location.href = next);
    setError("Mã 2FA không đúng.");
  }

  return (
    <AuthShell
      footer={
        <>
          Chưa có tài khoản?{" "}
          <Link href={`/register?next=${encodeURIComponent(next)}`} className="font-medium text-foreground underline-offset-4 hover:underline">
            Tạo tài khoản
          </Link>
          <span className="mx-2 text-border">·</span>
          <Link href="/" className="underline-offset-4 hover:text-foreground hover:underline">
            Về trang chủ
          </Link>
        </>
      }
    >
      <header className="mb-7">
        <h1 className="text-4xl font-semibold tracking-tight">
          {challenge ? "Xác thực 2 lớp" : "Đăng nhập"}
        </h1>
        <p className="mt-2 text-[15px] text-muted-foreground">
          {magicLoading ? "Đang xác thực liên kết đăng nhập…" : challenge ? "Nhập mã từ ứng dụng xác thực của bạn." : "Nhập email và mật khẩu để truy cập QRStudio."}
        </p>
      </header>

      {error && (
        <div
          role="alert"
          className="mb-5 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
        >
          {error === "rate_limited" ? (
            retryAfterSec > 0
              ? `Tài khoản tạm khoá. Thử lại sau ${fmtCountdown(retryAfterSec)}.`
              : "Tài khoản đã mở khoá. Bạn có thể thử lại."
          ) : (
            <>
              {error}
              {attemptsRemaining !== null && attemptsRemaining <= 2 && attemptsRemaining > 0 && (
                <span className="mt-0.5 block text-[12px] font-medium">
                  Còn {attemptsRemaining} lần thử trước khi bị khoá 15 phút.
                </span>
              )}
            </>
          )}
        </div>
      )}

      {!challenge ? (
        <form onSubmit={submit} className="flex flex-col gap-3">
          <div>
            <Label htmlFor="email" className="sr-only">Email</Label>
            <div className="relative">
              <Mail aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="Địa chỉ email ..."
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-12 pl-10 text-[15px]"
                required
              />
            </div>
          </div>
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-3">
              <Label htmlFor="pw" className="sr-only">Mật khẩu</Label>
              <span aria-hidden="true" />
              <Link
                href="/reset"
                className="text-[12.5px] text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              >
                Quên mật khẩu?
              </Link>
            </div>
            <div className="relative">
              <LockKeyhole aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="pw"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Mật khẩu ..."
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-12 px-10 text-[15px]"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </div>
          <Button type="submit" className="mt-1 h-12 w-full" disabled={retryAfterSec > 0}>
            {retryAfterSec > 0 ? `Thử lại sau ${fmtCountdown(retryAfterSec)}` : "Đăng nhập"}
          </Button>
        </form>
      ) : (
        <form onSubmit={submit2fa} className="flex flex-col gap-3">
          <Label htmlFor="two-factor-code" className="sr-only">Mã xác thực 2 lớp</Label>
          <Input
            id="two-factor-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="Mã 6 số"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="h-12 text-[15px]"
            required
          />
          <Button type="submit" className="h-12 w-full">Xác nhận</Button>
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
            href={`/api/auth/oauth/google?next=${encodeURIComponent(next)}`}
            className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-12 w-full")}
          >
            Đăng nhập với Google
          </a>
        </>
      )}

      {!challenge && (
        <div className="mt-4 border-t pt-4">
          {ssoProviders.length > 1 && (
            <div className="mb-3 flex flex-col gap-2">
              {ssoProviders.map((provider) => (
                <a
                  key={provider.id}
                  href={`/api/auth/sso/${provider.id}?next=${encodeURIComponent(next)}`}
                  className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-12 w-full")}
                >
                  Đăng nhập với {provider.label}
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
              className="font-medium text-primary hover:underline disabled:opacity-60"
            >
              {ssoChecking ? "Đang tìm SSO…" : "Đăng nhập SSO"}
            </button>
          </p>
        </div>
      )}
    </AuthShell>
  );
}
