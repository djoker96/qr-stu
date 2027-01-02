import { notFound } from "next/navigation";
import { getDb } from "@qr/db";
import { getBarcode } from "@qr/qr-core";
import { isUuid, savedBarcodeDesign } from "@/lib/barcode-record";
import { requireBarcodeAccess } from "../access";
import BarcodeForm from "../barcode-form";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function BarcodePage({ params, searchParams }: {
  params: Promise<{ id: string; barcodeId: string }>;
  searchParams: Promise<{ saved?: string | string[] }>;
}) {
  const { id, barcodeId } = await params;
  const { canWrite } = await requireBarcodeAccess(id);
  const barcode = isUuid(barcodeId) ? await getBarcode(getDb(), id, barcodeId) : undefined;
  if (!barcode) notFound();
  return (
    <BarcodeForm
      key={barcode.id}
      workspaceId={id}
      barcodeId={barcode.id}
      canWrite={canWrite}
      initialName={barcode.name}
      initialDesign={savedBarcodeDesign(barcode)}
      justSaved={(await searchParams).saved === "1"}
    />
  );
}
