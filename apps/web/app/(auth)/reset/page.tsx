"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import Image from "next/image";
import { isPasswordValid } from "@qr/auth/password-policy";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function ResetPage() {
  const t = useTranslations("Auth");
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
    setMsg(t("resetRequestSent"));
  }

  async function confirmReset(e: React.FormEvent) {
    e.preventDefault();
    if (!passwordValid) {
      setMsgKind("error");
      setMsg(t("weakPassword"));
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
        ? t("resetSuccess")
        : data.status === "weak_password"
          ? t("weakPassword")
        : t("resetInvalid"),
    );
  }

  return (
    <main id="content" className="grid min-h-dvh place-items-center bg-muted/30 p-6">
      <div className="w-full max-w-sm">
      <Card>
        <CardHeader className="items-center text-center">
          <span className="mb-1 inline-flex rounded-md bg-white p-1">
            <Image src="/QR-STU-LOGO.svg" alt="QR-Stu" width={132} height={28} className="h-6 w-auto" priority />
          </span>
          <CardTitle className="text-xl">{t("resetPassword")}</CardTitle>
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
                <Label htmlFor="email">{t("emailAddress")}</Label>
                <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </div>
              <Button type="submit" className="w-full">{t("sendLink")}</Button>
            </form>
          ) : (
            <form onSubmit={confirmReset} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="pw">{t("newPassword")}</Label>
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
                  {t("passwordHint")}
                </p>
              </div>
              <Button type="submit" className="w-full" disabled={!passwordValid}>{t("changePassword")}</Button>
            </form>
          )}
        </CardContent>
      </Card>

      <p className="mt-5 text-center text-[13px] text-muted-foreground">
        <Link href="/login" className="font-medium text-foreground underline-offset-4 hover:underline">
          {t("backToLogin")}
        </Link>
      </p>
      </div>
    </main>
  );
}
