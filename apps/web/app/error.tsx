"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, RotateCw, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main id="content" className="grid min-h-dvh place-items-center px-6 py-16">
      <div className="w-full max-w-md text-center">
        <span className="mx-auto grid size-11 place-items-center rounded-xl bg-destructive/12 text-destructive">
          <TriangleAlert className="size-5" />
        </span>

        <h1 className="mt-8 text-[28px] font-semibold leading-tight tracking-[-0.03em]">
          Trang này không tải được
        </h1>
        <p className="measure mx-auto mt-3 text-[15px] leading-relaxed text-muted-foreground">
          Chúng tôi gặp lỗi khi dựng nội dung. Thử tải lại — nếu vẫn vậy, gửi mã lỗi bên dưới cho bộ
          phận hỗ trợ để tra nhanh hơn.
        </p>

        {error.digest && (
          <p className="mono mt-4 inline-block rounded-md bg-secondary px-2.5 py-1 text-[12px] text-muted-foreground">
            {error.digest}
          </p>
        )}

        <div className="mt-8 flex flex-wrap items-center justify-center gap-x-5 gap-y-3">
          <Button size="lg" className="h-10 px-4" onClick={reset}>
            <RotateCw className="size-4" />
            Thử lại
          </Button>
          <Link
            href="/dashboard"
            className={cn(
              buttonVariants({ variant: "ghost", size: "lg" }),
              "h-10 gap-1.5 px-3 text-muted-foreground",
            )}
          >
            <ArrowLeft className="size-3.5" />
            Về tổng quan
          </Link>
        </div>
      </div>
    </main>
  );
}
