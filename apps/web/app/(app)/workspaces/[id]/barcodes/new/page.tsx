import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getDb } from "@qr/db";
import { getBarcode } from "@qr/qr-core";
import { DEFAULT_BARCODE_STYLE } from "@/lib/barcode-data";
import { isUuid, MAX_BARCODE_NAME, savedBarcodeDesign } from "@/lib/barcode-record";
import { requireBarcodeAccess } from "../access";
import BarcodeForm from "../barcode-form";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function NewBarcodePage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ from?: string | string[] }>;
}) {
  const { id } = await params;
  const { canWrite } = await requireBarcodeAccess(id);
  if (!canWrite) redirect(`/workspaces/${id}/barcodes`);
  const { from } = await searchParams;
  const source = typeof from === "string" && isUuid(from) ? await getBarcode(getDb(), id, from) : undefined;
  const t = await getTranslations("Barcode");
  return (
    <BarcodeForm
      key={source?.id ?? "new"}
      workspaceId={id}
      canWrite
      initialName={source ? t("form.copyOf", { name: source.name }).slice(0, MAX_BARCODE_NAME) : ""}
      initialDesign={source ? savedBarcodeDesign(source) : { format: "ean-13", value: "", ...DEFAULT_BARCODE_STYLE }}
    />
  );
}
