import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

// Skeleton bám theo hình dạng thật của trang (stat → chart → bảng) để không bị nhảy layout khi data về.
export default function PageSkeleton({
  stats = 4,
  chart = true,
  rows = 6,
  maxWidth = 1400,
}: {
  stats?: number;
  chart?: boolean;
  rows?: number;
  maxWidth?: number;
}) {
  return (
    <div
      className="flex w-full flex-col gap-5 p-6"
      style={{ maxWidth }}
      aria-busy="true"
      aria-label="Đang tải nội dung"
    >
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-7 w-64" />
      </div>

      {stats > 0 && (
        <div className="grid grid-cols-4 gap-4 max-[1080px]:grid-cols-2">
          {Array.from({ length: stats }).map((_, i) => (
            <Card key={i}>
              <CardContent className="flex flex-col gap-3 p-[18px]">
                <div className="flex items-center justify-between">
                  <Skeleton className="h-3.5 w-24" />
                  <Skeleton className="size-8 rounded-lg" />
                </div>
                <Skeleton className="h-7 w-20" />
                <Skeleton className="h-3 w-32" />
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {chart && (
        <Card>
          <CardHeader>
            <Skeleton className="h-4 w-48" />
          </CardHeader>
          <CardContent className="px-[18px] pb-[18px]">
            <div className="flex h-[180px] items-end gap-2">
              {[46, 72, 38, 84, 57, 91, 63, 49, 78, 55, 88, 41, 69, 74].map((h, i) => (
                <Skeleton key={i} className="flex-1 rounded-t-sm" style={{ height: `${h}%` }} />
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {rows > 0 && (
        <Card>
          <CardHeader>
            <Skeleton className="h-4 w-40" />
          </CardHeader>
          <CardContent className="flex flex-col gap-0 px-0 pb-0">
            {Array.from({ length: rows }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 border-b px-[18px] py-3 last:border-b-0">
                <Skeleton className="size-[34px] shrink-0 rounded-md" />
                <div className="flex flex-1 flex-col gap-1.5">
                  <Skeleton className="h-3.5" style={{ width: `${38 + ((i * 13) % 34)}%` }} />
                  <Skeleton className="h-2.5 w-20" />
                </div>
                <Skeleton className="h-5 w-16 rounded-md" />
                <Skeleton className="h-3.5 w-12" />
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
