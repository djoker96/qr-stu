import QrWizard from "./wizard";

export const dynamic = "force-dynamic";

export default function NewQrPage({ params }: { params: { id: string } }) {
  return <QrWizard workspaceId={params.id} />;
}
