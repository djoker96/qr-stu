"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useOptionalLocale } from "@/lib/intl-client";
import { dashboardText } from "@/lib/dashboard-copy";
import type { workspaceQrType } from "@/lib/qr-entry";

interface Ws {
  id: string;
  name: string;
  role: string;
}

export default function WorkspaceList({ initial, resumeQr = false, createQr }: {
  initial: Ws[];
  resumeQr?: boolean;
  createQr?: ReturnType<typeof workspaceQrType>;
}) {
  const router = useRouter();
  const locale = useOptionalLocale();
  const tx = (value: string) => dashboardText(locale, value);
  const list = initial;
  const [name, setName] = useState("");
  const wizardPath = resumeQr ? "/qr/new?resumeQr=1" : createQr ? `/qr/new?type=${createQr}` : "";

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/workspaces", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const ws = await res.json();
    if (ws.id) {
      router.push(`/workspaces/${ws.id}${wizardPath || "/qr"}`);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {resumeQr && (
        <div className="rounded-xl border border-primary/30 bg-primary/5 p-4" role="status">
          <p className="text-sm font-semibold">{tx("Bản nháp QR đang chờ bạn")}</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{tx("Chọn workspace để khôi phục nội dung đã tạo trên trang chủ. Bản nháp hết hạn sau 7 ngày.")}</p>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {list.map((w) => (
          <Link key={w.id} href={`/workspaces/${w.id}${wizardPath}`}>
            <Card className="transition-all hover:shadow-md hover:ring-primary/40">
              <CardContent className="flex items-center gap-3 p-4">
                <span className="grid size-9 shrink-0 place-items-center rounded-md bg-primary text-sm font-semibold text-primary-foreground">
                  {w.name.charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{w.name}</div>
                  <div className="text-xs text-muted-foreground">{tx("Workspace")}</div>
                </div>
                <Badge variant="secondary">{tx(w.role)}</Badge>
              </CardContent>
            </Card>
          </Link>
        ))}
        {list.length === 0 && (
          <div className="col-span-full flex flex-col items-start gap-2 rounded-xl border border-dashed p-8">
            <span className="grid size-10 place-items-center rounded-xl bg-primary/12 text-primary">
              <Users className="size-5" />
            </span>
            <p className="mt-1 text-[15px] font-medium">{tx("Chưa có workspace nào")}</p>
            <p className="measure text-[13.5px] leading-relaxed text-muted-foreground">
              {tx("Workspace là nơi chứa mã QR, chiến dịch và thành viên. Tách riêng theo từng khách hàng hoặc phòng ban để số liệu không lẫn vào nhau. Tạo cái đầu tiên ngay bên dưới.")}
            </p>
          </div>
        )}
      </div>

      <Card>
        <CardContent className="p-4">
          <form onSubmit={create} className="flex items-end gap-2">
            <div className="flex flex-1 flex-col gap-1.5">
              <span className="flex items-center gap-1.5 text-sm font-medium">
                <Users className="size-4" /> {tx("Tạo workspace mới")}
              </span>
              <Input placeholder={tx("Tên workspace")} value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <Button type="submit">{tx("Tạo")}</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
