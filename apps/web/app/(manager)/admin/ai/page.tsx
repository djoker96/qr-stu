import { getDb } from "@qr/db";
import { requireAdmin } from "@/lib/admin-guard";
import { adminConfig, expireJobs } from "@/lib/qr-art/config";
import AiSettings from "./ai-settings";

export const runtime = "nodejs";

export default async function AdminAiPage() {
  await requireAdmin();
  const db = getDb();
  await expireJobs(db, new Date());
  return <div className="mx-auto grid max-w-5xl gap-5 p-4 md:p-7">
    <header>
      <h1 className="text-2xl font-semibold tracking-tight">Cấu hình AI</h1>
      <p className="mt-1 max-w-3xl text-sm leading-6 text-muted-foreground">
        Chọn mô hình cho Mã QR nghệ thuật trên trang chủ. Nhà cung cấp tính phí vào tài khoản của bạn.
        Kiểm tra kết nối chỉ xác thực khóa, không tạo ảnh.
      </p>
    </header>
    <AiSettings initial={await adminConfig(db)} />
  </div>;
}
