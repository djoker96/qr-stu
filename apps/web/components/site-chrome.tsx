import Link from "next/link";
import { QrCode } from "lucide-react";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";

// Chrome dùng chung cho trang giới thiệu và các trang pháp lý.

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-8 px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground">
            <QrCode className="size-4.5" />
          </span>
          <b className="text-[15px] font-semibold tracking-tight">QRStudio</b>
        </Link>
        <nav aria-label="Điều hướng chính" className="flex items-center gap-6 text-sm max-md:hidden">
          <Link href="/#tinh-nang" className="text-muted-foreground transition-colors hover:text-foreground">
            Tính năng
          </Link>
          <Link href="/#bang-gia" className="text-muted-foreground transition-colors hover:text-foreground">
            Bảng giá
          </Link>
          <Link href="/#cau-hoi" className="text-muted-foreground transition-colors hover:text-foreground">
            Câu hỏi
          </Link>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <Link
            href="/login"
            className={cn(buttonVariants({ variant: "ghost", size: "lg" }), "max-sm:hidden")}
          >
            Đăng nhập
          </Link>
          <Link href="/register" className={cn(buttonVariants({ size: "lg" }))}>
            Tạo tài khoản
          </Link>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t bg-muted/40">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 gap-y-4 px-6 py-10 text-[13px]">
        <div className="flex items-center gap-2.5">
          <span className="grid size-7 place-items-center rounded-md bg-primary text-primary-foreground">
            <QrCode className="size-4" />
          </span>
          <span className="font-medium">QRStudio</span>
        </div>
        <nav aria-label="Liên kết chân trang" className="flex flex-wrap gap-x-6 gap-y-2 text-muted-foreground">
          <Link href="/#tinh-nang" className="transition-colors hover:text-foreground">
            Tính năng
          </Link>
          <Link href="/#bang-gia" className="transition-colors hover:text-foreground">
            Bảng giá
          </Link>
          <Link href="/login" className="transition-colors hover:text-foreground">
            Đăng nhập
          </Link>
          <Link href="/privacy" className="transition-colors hover:text-foreground">
            Chính sách bảo mật
          </Link>
          <Link href="/terms" className="transition-colors hover:text-foreground">
            Điều khoản dịch vụ
          </Link>
        </nav>
        <p className="ml-auto text-muted-foreground max-md:ml-0">
          © {new Date().getFullYear()} QRStudio
        </p>
      </div>
    </footer>
  );
}
