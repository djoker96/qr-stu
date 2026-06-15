import { redirect } from "next/navigation";
import Link from "next/link";
import { Plus, QrCode } from "lucide-react";
import { getDb } from "@qr/db";
import { getMembership } from "@qr/workspace";
import { listQr } from "@qr/qr-core";
import { requireUser } from "@/lib/auth-guard.ts";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const statusBadge = (s: string) =>
  s === "active"
    ? "border-success/40 bg-success/10 text-success"
    : s === "paused" || s === "expired"
      ? "border-destructive/40 bg-destructive/8 text-destructive"
      : "bg-secondary text-secondary-foreground border-transparent";

export default async function QrListPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const role = await getMembership(getDb(), id, user.id);
  if (!role) redirect("/workspaces");
  const { items } = await listQr(getDb(), id, { pageSize: 50 });
  const canWrite = role === "owner" || role === "admin" || role === "editor";

  return (
    <div className="flex w-full max-w-[1100px] flex-col gap-5 p-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-[23px] font-semibold tracking-tight">Mã QR</h1>
          <p className="text-sm text-muted-foreground">Tạo & quản lý QR tĩnh / động.</p>
        </div>
        {canWrite && (
          <Link
            href={`/workspaces/${id}/qr/new`}
            className={cn(buttonVariants({ size: "sm" }))}
          >
            <Plus className="h-4 w-4" />
            Tạo QR mới
          </Link>
        )}
      </div>

      <Card>
        <CardContent className="px-0 py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-[18px]">Tên</TableHead>
                <TableHead>Loại</TableHead>
                <TableHead>Trạng thái</TableHead>
                <TableHead className="pr-[18px] text-right">Short link</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((q) => (
                <TableRow key={q.id}>
                  <TableCell className="pl-[18px]">
                    <Link href={`/workspaces/${id}/qr/${q.id}`} className="flex items-center gap-2.5 hover:underline">
                      <span className="grid size-8 shrink-0 place-items-center rounded-md border bg-card">
                        <QrCode className="size-4" />
                      </span>
                      <span className="font-medium">{q.name}</span>
                    </Link>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{q.type}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className={cn("font-medium", statusBadge(q.status))}>
                      {q.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="mono pr-[18px] text-right text-muted-foreground">
                    {q.slug ? `/${q.slug}` : "—"}
                  </TableCell>
                </TableRow>
              ))}
              {items.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                    Chưa có QR nào.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
