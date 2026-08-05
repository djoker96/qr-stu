"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { QrCode } from "lucide-react";
import { isPasswordValid } from "@qr/auth/password-policy";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function ResetPage() {
  const [token, setToken] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [msgKind, setMsgKind] = useState<"info" | "error">("info");
  const passwordValid = isPasswordValid(password);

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
    setMsgKind("info");
    setMsg("Nếu email tồn tại, liên kết đặt lại đã được gửi. Liên kết có hiệu lực trong 1 giờ.");
  }

  async function confirmReset(e: React.FormEvent) {
    e.preventDefault();
    if (!passwordValid) {
      setMsgKind("error");
      setMsg("Mật khẩu cần tối thiểu 8 ký tự, có chữ viết hoa, số và ký tự đặc biệt.");
      return;
    }
    const res = await fetch("/api/auth/reset/confirm", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token, password }),
    });
    const data = await res.json();
    const ok = data.status === "ok";
    setMsgKind(ok ? "info" : "error");
    setMsg(
      ok
        ? "Đã đổi mật khẩu. Hãy đăng nhập lại bằng mật khẩu mới."
        : data.status === "weak_password"
          ? "Mật khẩu cần tối thiểu 8 ký tự, có chữ viết hoa, số và ký tự đặc biệt."
        : "Liên kết không còn hiệu lực. Yêu cầu gửi lại liên kết mới.",
    );
  }

  return (
    <main id="content" className="grid min-h-dvh place-items-center bg-muted/30 p-6">
      <div className="w-full max-w-sm">
      <Card>
        <CardHeader className="items-center text-center">
          <span className="mb-1 grid size-10 place-items-center rounded-lg bg-primary text-primary-foreground">
            <QrCode className="size-5" />
          </span>
          <CardTitle className="text-xl">Đặt lại mật khẩu</CardTitle>
        </CardHeader>
        <CardContent>
          {msg && (
            <p
              role="status"
              className={cn(
                "mb-4 rounded-md border px-3 py-2.5 text-sm",
                msgKind === "error"
                  ? "border-destructive/30 bg-destructive/10 text-destructive"
                  : "border-border bg-secondary text-muted-foreground",
              )}
            >
              {msg}
            </p>
          )}
          {!token ? (
            <form onSubmit={requestReset} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </div>
              <Button type="submit" className="w-full">Gửi liên kết</Button>
            </form>
          ) : (
            <form onSubmit={confirmReset} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="pw">Mật khẩu mới</Label>
                <Input
                  id="pw"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  aria-describedby="pw-hint"
                  required
                />
                <p id="pw-hint" className="text-[12px] text-muted-foreground">
                  Tối thiểu 8 ký tự, có chữ viết hoa, số và ký tự đặc biệt.
                </p>
              </div>
              <Button type="submit" className="w-full" disabled={!passwordValid}>Đổi mật khẩu</Button>
            </form>
          )}
        </CardContent>
      </Card>

      <p className="mt-5 text-center text-[13px] text-muted-foreground">
        <Link href="/login" className="font-medium text-foreground underline-offset-4 hover:underline">
          Về trang đăng nhập
        </Link>
      </p>
      </div>
    </main>
  );
}
