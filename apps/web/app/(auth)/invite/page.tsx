"use client";

import { siteHref } from "@/lib/urls";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Loader2, XCircle } from "lucide-react";
import { Card, CardContent, CardTitle } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Mã trạng thái từ API là thứ máy đọc — người dùng cần biết chuyện gì xảy ra và làm gì tiếp.
const REASON_KEYS = {
  invalid: "inviteReasonInvalid",
  expired: "inviteReasonExpired",
  consumed: "inviteReasonConsumed",
  email_mismatch: "inviteReasonEmailMismatch",
  verification_required: "inviteReasonVerificationRequired",
} as const;

export default function InviteAcceptPage() {
  const t = useTranslations("Auth");
  const [status, setStatus] = useState<string>("loading");

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("token");
    if (!token) return setStatus("invalid");
    fetch("/api/workspaces/invites/accept", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (r) => {
        const d = await r.json();
        if (d.status === "ok") {
          window.location.href = `/workspaces/${d.workspaceId}`;
        } else if (r.status === 401) {
          window.location.href = `/login?next=${encodeURIComponent(window.location.href)}`;
        } else {
          setStatus(d.status ?? "error");
        }
      })
      .catch(() => setStatus("error"));
  }, []);

  return (
    <main id="content" className="grid min-h-dvh place-items-center bg-muted/30 p-6">
      <Card className="w-full max-w-sm">
        <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
          <Image src="/QR-STU-LOGO.svg" alt="QR-Stu" width={132} height={28} className="h-6 w-auto" priority />
          {status === "loading" ? (
            <>
              <Loader2 className="size-7 animate-spin text-muted-foreground" />
              <p className="text-sm text-muted-foreground">{t("invitePending")}</p>
            </>
          ) : (
            <>
              <XCircle className="size-9 text-destructive" />
              <CardTitle className="text-xl">{t("inviteInvalid")}</CardTitle>
              <p className="measure text-sm text-muted-foreground">
                {status in REASON_KEYS ? t(REASON_KEYS[status as keyof typeof REASON_KEYS]) : t("inviteError")}
              </p>
              <div className="mt-1 flex items-center gap-4">
                <Link href="/login" className={cn(buttonVariants({ variant: "outline", size: "lg" }))}>
                  {t("login")}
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
