"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, XCircle } from "lucide-react";
import { Card, CardContent, CardTitle } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Mã trạng thái từ API là thứ máy đọc — người dùng cần biết chuyện gì xảy ra và làm gì tiếp.
const REASONS: Record<string, string> = {
  invalid: "Liên kết lời mời không đúng. Nhờ người mời gửi lại một liên kết mới.",
  expired: "Lời mời đã hết hạn. Nhờ quản trị workspace mời lại.",
  consumed: "Lời mời này đã được sử dụng. Nếu bạn đã tham gia, hãy đăng nhập để vào workspace.",
  email_mismatch:
    "Lời mời được gửi cho một địa chỉ email khác. Đăng nhập bằng đúng email đã nhận lời mời.",
};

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
    <main id="content" className="grid min-h-dvh place-items-center bg-muted/30 p-6">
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
              <CardTitle className="text-xl">Không dùng được lời mời này</CardTitle>
              <p className="measure text-sm text-muted-foreground">
                {REASONS[status] ?? "Đã có lỗi khi xử lý lời mời. Thử lại sau ít phút."}
              </p>
              <div className="mt-1 flex items-center gap-4">
                <Link href="/login" className={cn(buttonVariants({ variant: "outline", size: "lg" }))}>
                  Đăng nhập
                </Link>
                <Link
                  href="/"
                  className="text-[13px] text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
                >
                  Trang chủ
                </Link>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
