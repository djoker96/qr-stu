"use client";

import { useState } from "react";
import Link from "next/link";
import { QrCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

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
    if (data.status === "ok") return (window.location.href = "/dashboard");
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
          {error && <p className="mb-4 text-sm text-destructive">{error}</p>}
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
              <Button type="submit" className="w-full">Đăng nhập</Button>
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
