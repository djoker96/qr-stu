import Link from "next/link";
import { Plus } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { getDb } from "@qr/db";
import { listBarcodes } from "@qr/qr-core";
import { buttonVariants } from "@/components/ui/button";
import { INTL_LOCALES, type Locale } from "@/i18n/config";
import { isBarcodeFormat } from "@/lib/barcode-data";
import { toSavedBarcode } from "@/lib/barcode-record";
import { accountTimeZone } from "@/lib/qr-detail-analytics";
import { cn } from "@/lib/utils";
import { requireBarcodeAccess } from "./access";
import BarcodeListClient from "./list-client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PAGE_SIZE = 20;

export default async function BarcodeListPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const { user, canWrite } = await requireBarcodeAccess(id);
  const [query, locale, t, app] = await Promise.all([searchParams, getLocale(), getTranslations("Barcode"), getTranslations("App")]);
  const search = typeof query.search === "string" ? query.search : "";
  const format = isBarcodeFormat(query.format) ? query.format : "";
  const page = Math.max(1, Math.trunc(Number(query.page)) || 1);
  const { items, total } = await listBarcodes(getDb(), id, { search, format: format || undefined, page, pageSize: PAGE_SIZE });
  // Ngày được định dạng ở server theo múi giờ tài khoản để không lệch khi trình duyệt dựng lại trang.
  const date = new Intl.DateTimeFormat(INTL_LOCALES[locale as Locale], { day: "2-digit", month: "2-digit", year: "numeric", timeZone: accountTimeZone(user.timezone) });

  return (
    <div className="flex w-full max-w-275 flex-col gap-5 p-6 max-sm:p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[23px] font-semibold tracking-tight">{app("navBarcodes")}</h1>
          <p className="text-sm text-muted-foreground">{t("library.subtitle")}</p>
        </div>
        {canWrite && (
          <Link href={`/workspaces/${id}/barcodes/new`} className={cn(buttonVariants({ size: "sm" }))}>
            <Plus className="size-4" aria-hidden="true" />{t("form.create")}
          </Link>
        )}
      </div>
      <BarcodeListClient
        workspaceId={id}
        items={items.map((row) => ({ ...toSavedBarcode(row), createdLabel: date.format(row.createdAt) }))}
        total={total}
        page={page}
        pages={Math.max(1, Math.ceil(total / PAGE_SIZE))}
        search={search}
        format={format}
        canWrite={canWrite}
      />
    </div>
  );
}
