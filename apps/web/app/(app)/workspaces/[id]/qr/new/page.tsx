import dynamic from "next/dynamic";
import { getDb } from "@qr/db";
import { workspaceAccountTier } from "@qr/billing-core";
import PageSkeleton from "@/components/page-skeleton";
import { workspaceQrType } from "@/lib/qr-entry";

const QrWizard = dynamic(() => import("./wizard"), {
  loading: () => <PageSkeleton stats={0} chart={false} rows={0} />,
});

export default async function NewQrPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ type?: string | string[]; resumeQr?: string | string[] }>;
}) {
  const { id } = await params;
  const tier = await workspaceAccountTier(getDb(), id);
  const query = await searchParams;
  const type = workspaceQrType(query.type);
  return <QrWizard key={type ?? "all"} workspaceId={id} tier={tier} initialType={type} resumeQr={query.resumeQr === "1"} />;
}
