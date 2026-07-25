"use client";

import { useState } from "react";
import Link from "next/link";
import { QrCode, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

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
      body: JSON.stringify({ email, password, captchaToken: "dev" }),
    });
    const data = await res.json();
    if (data.ok) return setDone(true);
    if (data.error === "weak_password") return setError("Mật khẩu tối thiểu 8 ký tự.");
    setError("Đăng ký thất bại. Thử lại.");
  }

  return (
    <main id="content" className="grid min-h-dvh place-items-center bg-muted/30 p-6">
      <div className="w-full max-w-sm">
        <Card>
          {done ? (
            <CardContent className="flex flex-col items-center gap-3 py-8 text-center">
              <span className="grid size-10 place-items-center rounded-lg bg-success/15 text-success">
                <MailCheck className="size-5" />
              </span>
              <CardTitle className="text-xl">Kiểm tra email</CardTitle>
              <p className="measure text-sm text-muted-foreground">
                Đã gửi liên kết xác minh tới {email}. Liên kết có hiệu lực trong 24 giờ.
              </p>
              <Link
                className="text-sm font-medium text-foreground underline-offset-4 hover:underline"
                href="/login"
              >
                Về trang đăng nhập
              </Link>
            </CardContent>
          ) : (
            <>
              <CardHeader className="items-center text-center">
                <span className="mb-1 grid size-10 place-items-center rounded-lg bg-primary text-primary-foreground">
                  <QrCode className="size-5" />
                </span>
                <CardTitle className="text-xl">Tạo tài khoản</CardTitle>
              </CardHeader>
              <CardContent>
                {error && (
                  <p
                    role="alert"
                    className="mb-4 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
                  >
                    {error}
                  </p>
                )}
                <form onSubmit={submit} className="flex flex-col gap-4">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="email">Email</Label>
                    <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="pw">Mật khẩu</Label>
                    <Input
                      id="pw"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      minLength={8}
                      aria-describedby="pw-hint"
                      required
                    />
                    <p id="pw-hint" className="text-[12px] text-muted-foreground">
                      Tối thiểu 8 ký tự.
                    </p>
                  </div>
                  <Button type="submit" className="w-full">Đăng ký</Button>
                </form>
                <p className="mt-4 text-[12px] leading-relaxed text-muted-foreground">
                  Khi tạo tài khoản, bạn đồng ý với{" "}
                  <Link href="/terms" className="text-foreground underline underline-offset-2">
                    điều khoản dịch vụ
                  </Link>{" "}
                  và{" "}
                  <Link href="/privacy" className="text-foreground underline underline-offset-2">
                    chính sách bảo mật
                  </Link>
                  .
                </p>
              </CardContent>
            </>
          )}
        </Card>

        <p className="mt-5 text-center text-[13px] text-muted-foreground">
          Đã có tài khoản?{" "}
          <Link href="/login" className="font-medium text-foreground underline-offset-4 hover:underline">
            Đăng nhập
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
