"use client";

import { Button } from "@/components/ui/button";

export default function QrDetailError({ reset }: { reset: () => void }) {
  return (
    <div className="grid min-h-80 place-items-center p-6 text-center" role="alert">
      <div><h2 className="font-semibold">Không thể tải dữ liệu mã QR</h2><p className="mt-1 text-sm text-muted-foreground">Vui lòng thử lại.</p><Button className="mt-4" onClick={reset}>Thử lại</Button></div>
    </div>
  );
}
