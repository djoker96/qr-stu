import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { House, QrCode } from "lucide-react";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { localizedPath, type Locale } from "@/i18n/config.ts";

export default async function NotFound() {
  const t = await getTranslations("Errors");
  const locale = (await getLocale()) as Locale;
  return (
    <main
      id="content"
      className="grain relative grid min-h-dvh place-items-center overflow-hidden px-6 py-16"
    >
      <div className="absolute left-1/2 top-1/4 -z-10 size-[520px] -translate-x-1/2 rounded-full bg-primary/12 blur-3xl" />

      <div className="w-full max-w-md text-center">
        <span className="mx-auto grid size-11 place-items-center rounded-xl bg-primary text-primary-foreground">
          <QrCode className="size-5" />
        </span>

        <p className="mono mt-8 text-[13px] font-medium tracking-wide text-muted-foreground">404</p>
        <h1 className="mt-2 text-[32px] font-semibold leading-tight tracking-[-0.03em]">
          {t("notFoundTitle")}
        </h1>
        <p className="measure mx-auto mt-3 text-[15px] leading-relaxed text-muted-foreground">
          {t("notFoundBody")}
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-x-5 gap-y-3">
          {/* Most people land here from an old link or an expired QR code, not from the app. */}
          <Link href={localizedPath(locale, "/")} className={cn(buttonVariants({ size: "lg" }), "h-11 px-4")}>
            <House className="size-4" />
            {t("home")}
          </Link>
          <Link
            href="/dashboard"
            className="inline-flex min-h-11 items-center text-sm font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
          >
            {t("overview")}
          </Link>
        </div>
      </div>
    </main>
  );
}
