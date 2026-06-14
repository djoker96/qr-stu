"use client";

import { useEffect, useState } from "react";
import { QrCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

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
    <main className="grid min-h-screen place-items-center bg-muted/30 p-6">
      <Card className="w-full max-w-sm">
        <CardHeader className="items-center text-center">
          <span className="mb-1 grid size-10 place-items-center rounded-lg bg-primary text-primary-foreground">
            <QrCode className="size-5" />
          </span>
          <CardTitle className="text-xl">Đặt lại mật khẩu</CardTitle>
        </CardHeader>
        <CardContent>
          {msg && <p className="mb-4 text-sm text-muted-foreground">{msg}</p>}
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
                <Label htmlFor="pw">Mật khẩu mới (≥8 ký tự)</Label>
                <Input id="pw" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
              </div>
              <Button type="submit" className="w-full">Đổi mật khẩu</Button>
            </form>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
