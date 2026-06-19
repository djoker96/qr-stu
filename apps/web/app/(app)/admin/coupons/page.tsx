import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { redirect } from "next/navigation";
import CouponsClient from "./coupons-client";

export const runtime = "nodejs";

export default async function AdminCouponsPage() {
  const user = await getCurrentUser();
  if (!user?.isAdmin) redirect("/login");

  return (
    <div className="flex flex-col gap-5">
      <div>
        <div className="mb-1 text-[13px] text-muted-foreground">Admin · Quản lý</div>
        <h1 className="text-[23px] font-semibold tracking-tight">Mã giảm giá</h1>
      </div>
      <Suspense fallback={<div className="text-[13px] text-muted-foreground">Đang tải...</div>}>
        <CouponsClient />
      </Suspense>
    </div>
  );
}