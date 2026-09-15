import { Card, CardContent, CardHeader } from "@/components/ui/card";

export default function LoadingQrDetail() {
  return (
    <div className="flex w-full animate-pulse flex-col gap-5 p-6" aria-label="Đang tải chi tiết mã QR">
      <div className="h-10 w-64 rounded bg-secondary" />
      <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
        <Card className="h-80 bg-secondary/30" />
        <div className="grid gap-4"><Card className="h-36 bg-secondary/30" /><Card className="h-36 bg-secondary/30" /></div>
      </div>
      <Card><CardHeader><div className="h-7 w-48 rounded bg-secondary" /></CardHeader><CardContent><div className="h-64 rounded bg-secondary/40" /></CardContent></Card>
    </div>
  );
}
