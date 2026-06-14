"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, XCircle, Loader2 } from "lucide-react";
import { Card, CardContent, CardTitle } from "@/components/ui/card";

export default function VerifyPage() {
  const [status, setStatus] = useState<"loading" | "verified" | "error">("loading");

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("token");
    if (!token) return setStatus("error");
    fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then((r) => r.json())
      .then((d) => setStatus(d.status === "verified" ? "verified" : "error"));
  }, []);

  return (
    <main className="grid min-h-screen place-items-center bg-muted/30 p-6">
      <Card className="w-full max-w-sm">
        <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
          {status === "loading" && (
            <>
              <Loader2 className="size-7 animate-spin text-muted-foreground" />
              <p className="text-sm text-muted-foreground">Đang xác minh…</p>
            </>
          )}
          {status === "verified" && (
            <>
              <CheckCircle2 className="size-9 text-success" />
              <CardTitle className="text-xl">Email đã xác minh</CardTitle>
              <Link className="text-sm text-primary" href="/login">Đăng nhập</Link>
            </>
          )}
          {status === "error" && (
            <>
              <XCircle className="size-9 text-destructive" />
              <CardTitle className="text-xl">Liên kết không hợp lệ</CardTitle>
              <p className="text-sm text-muted-foreground">Token sai hoặc đã hết hạn.</p>
            </>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
