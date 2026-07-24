import dynamic from "next/dynamic";

const QrWizard = dynamic(() => import("./wizard"), {
  loading: () => <div className="p-8 text-center text-muted-foreground">Đang tải...</div>,
});

export default async function NewQrPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <QrWizard workspaceId={id} />;
}
