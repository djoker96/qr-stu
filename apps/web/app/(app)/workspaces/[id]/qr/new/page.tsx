import dynamic from "next/dynamic";

const QrWizard = dynamic(() => import("./wizard"), {
  loading: () => <div className="p-8 text-center text-muted-foreground">Đang tải...</div>,
});

export default function NewQrPage({ params }: { params: { id: string } }) {
  return <QrWizard workspaceId={params.id} />;
}
