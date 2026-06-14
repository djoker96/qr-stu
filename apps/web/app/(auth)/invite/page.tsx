"use client";

import { useEffect, useState } from "react";
import { Loader2, XCircle } from "lucide-react";
import { Card, CardContent, CardTitle } from "@/components/ui/card";

export default function InviteAcceptPage() {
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
    <main className="grid min-h-screen place-items-center bg-muted/30 p-6">
      <Card className="w-full max-w-sm">
        <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
          {status === "loading" ? (
            <>
              <Loader2 className="size-7 animate-spin text-muted-foreground" />
              <p className="text-sm text-muted-foreground">Đang xử lý lời mời…</p>
            </>
          ) : (
            <>
              <XCircle className="size-9 text-destructive" />
              <CardTitle className="text-xl">Lời mời không hợp lệ</CardTitle>
              <p className="text-sm text-muted-foreground">Trạng thái: {status}</p>
            </>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
