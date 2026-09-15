import dynamic from "next/dynamic";
import { getDb } from "@qr/db";
import { workspaceAccountTier } from "@qr/billing-core";
import PageSkeleton from "@/components/page-skeleton";

const QrWizard = dynamic(() => import("./wizard"), {
  loading: () => <PageSkeleton stats={0} chart={false} rows={0} />,
});

export default async function NewQrPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const tier = await workspaceAccountTier(getDb(), id);
  return <QrWizard workspaceId={id} tier={tier} />;
}
