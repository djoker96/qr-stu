"use client";

import { siteHref } from "@/lib/urls";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { CheckCircle2, XCircle, Loader2 } from "lucide-react";
import { Card, CardContent, CardTitle } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ResendVerification } from "@/components/resend-verification";
import { safeReturnTo } from "@/lib/auth/return-to";

export default function VerifyPage() {
  const t = useTranslations("Auth");
  const [status, setStatus] = useState<"loading" | "verified" | "error">("loading");
  const [authenticated, setAuthenticated] = useState(false);
  const [needsSecondFactor, setNeedsSecondFactor] = useState(false);
  const [passwordSetupRequired, setPasswordSetupRequired] = useState(false);
  const [next, setNext] = useState("/dashboard");
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const token = new URLSearchParams(window.location.search).get("token");
    setNext(safeReturnTo(new URLSearchParams(window.location.search).get("next")));
    if (!token) return setStatus("error");
    fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then((r) => r.json())
      .then((d) => {
        setAuthenticated(d.status === "verified" && d.authenticated === true);
        setNeedsSecondFactor(d.needsSecondFactor === true);
        setPasswordSetupRequired(d.passwordSetupRequired === true);
        setStatus(d.status === "verified" ? "verified" : "error");
      })
      .catch(() => setStatus("error"));
  }, []);

  return (
    <main id="content" className="grid min-h-dvh place-items-center bg-muted/30 p-6">
      <Card className="w-full max-w-sm">
        <CardContent className="flex flex-col items-center gap-3 py-10 text-center" aria-live="polite" aria-busy={status === "loading"}>
          <Image src="/QR-STU-LOGO.svg" alt="QR-Stu" width={132} height={28} className="h-6 w-auto" priority />
          {status === "loading" && (
            <>
              <Loader2 className="size-7 animate-spin text-muted-foreground" />
              <p className="text-sm text-muted-foreground">{t("verifyPending")}</p>
            </>
          )}
          {status === "verified" && (
            <>
              <CheckCircle2 className="size-9 text-success" />
              <CardTitle className="text-xl">{t("verifySuccess")}</CardTitle>
              <p className="measure text-sm text-muted-foreground">
                {t("verifyDescription")}
              </p>
              <Link href={authenticated ? next : `/login?${needsSecondFactor ? "twoFactor=1&" : ""}next=${encodeURIComponent(next)}`} className={cn(buttonVariants({ size: "lg" }), "mt-1")}>
                {authenticated ? t("verifyReturnDashboard") : t("login")}
              </Link>
              {passwordSetupRequired && (
                <>
                  <p className="measure text-center text-sm text-muted-foreground">{t("verifyPasswordSetup")}</p>
                  <Link href="/reset" className="text-sm underline underline-offset-4">{t("resetPassword")}</Link>
                </>
              )}
            </>
          )}
          {status === "error" && (
            <>
              <XCircle className="size-9 text-destructive" />
              <CardTitle className="text-xl">{t("verifyInvalid")}</CardTitle>
              <p className="measure text-sm text-muted-foreground">
                {t("verifyErrorDescription")}
              </p>
              <ResendVerification />
              <div className="mt-1 flex items-center gap-4">
                <Link href={`/login?next=${encodeURIComponent(next)}`} className={cn(buttonVariants({ variant: "outline", size: "lg" }))}>
                  {t("verifyBackLogin")}
                </Link>
                <Link
                  href={siteHref("/")}
                  className="text-[13px] text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
                >
                  {t("home")}
                </Link>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
