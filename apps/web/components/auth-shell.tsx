import Link from "next/link";
import { QrCode } from "lucide-react";

export function AuthShell({ children, footer }: { children: React.ReactNode; footer: React.ReactNode }) {
  return (
    <main id="content" className="min-h-dvh bg-background p-3 lg:grid lg:grid-cols-[3fr_2fr] lg:gap-3">
      <aside
        data-testid="auth-visual"
        className="relative hidden overflow-hidden rounded-xl border bg-secondary p-10 lg:flex lg:flex-col"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[repeating-conic-gradient(color-mix(in_oklab,var(--foreground)_7%,transparent)_0%_25%,transparent_0%_50%)] bg-size-[24px_24px]"
        />
        <Link href="/" className="relative flex w-fit items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-lg bg-primary text-primary-foreground">
            <QrCode className="size-5" />
          </span>
          <span className="text-[15px] font-semibold tracking-tight">QRStudio</span>
        </Link>

        <div className="relative my-auto max-w-md">
          <div className="mb-8 grid size-24 place-items-center rounded-xl border bg-background text-primary shadow-sm">
            <QrCode className="size-14" strokeWidth={1.5} />
          </div>
          <p className="text-[13px] font-medium text-muted-foreground">QR động, quản lý đơn giản</p>
          <h2 className="mt-2 text-4xl font-semibold tracking-tight">Mọi mã QR, cùng một nơi.</h2>
          <p className="mt-4 max-w-sm text-[15px] leading-6 text-muted-foreground">
            Tạo, cập nhật và theo dõi hiệu quả của từng mã QR trong không gian làm việc của bạn.
          </p>
        </div>

        <p className="relative text-[12px] text-muted-foreground">© {new Date().getFullYear()} QRStudio</p>
      </aside>

      <section className="flex min-h-[calc(100dvh-1.5rem)] items-center justify-center px-3 py-8 sm:px-8 lg:min-h-0 lg:px-12">
        <div data-testid="auth-form" className="w-full max-w-[460px]">
          <Link href="/" className="mb-12 flex w-fit items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-lg bg-primary text-primary-foreground">
              <QrCode className="size-5" />
            </span>
            <span className="text-[15px] font-semibold tracking-tight">QRStudio</span>
          </Link>
          {children}
          <div className="mt-10 text-center text-[13px] text-muted-foreground">{footer}</div>
        </div>
      </section>
    </main>
  );
}
