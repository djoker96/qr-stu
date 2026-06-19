import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { getMembership } from "@qr/workspace";
import { listUserSessions } from "@qr/auth";
import { requireUser } from "@/lib/auth-guard.ts";
import SettingsPanel from "./settings-panel.tsx";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function WorkspaceSettingsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const db = getDb();

  const role = await getMembership(db, id, user.id);
  if (!role) redirect("/workspaces");

  const [ws] = await db
    .select({
      id: schema.workspaces.id,
      name: schema.workspaces.name,
      logoUrl: schema.workspaces.logoUrl,
      ownerId: schema.workspaces.ownerId,
    })
    .from(schema.workspaces)
    .where(eq(schema.workspaces.id, id))
    .limit(1);

  if (!ws) redirect("/workspaces");

  const sessions = await listUserSessions(db, user.id, user.sessionId);

  return (
    <div className="flex w-full max-w-[960px] flex-col gap-5 p-6">
      <div>
        <div className="mb-1 text-[13px] text-muted-foreground">Workspace · {ws.name}</div>
        <h1 className="text-[23px] font-semibold tracking-tight leading-none">Cài đặt</h1>
      </div>

      <SettingsPanel
        workspaceId={id}
        workspaceName={ws.name}
        workspaceLogoUrl={ws.logoUrl}
        isOwner={ws.ownerId === user.id}
        myRole={role}
        user={{
          id: user.id,
          email: user.email,
          name: user.name,
          emailVerifiedAt: user.emailVerifiedAt ? user.emailVerifiedAt.toISOString() : null,
        }}
        sessions={sessions.map((s) => ({
          id: s.id,
          ipAddress: s.ipAddress,
          userAgent: s.userAgent,
          createdAt: s.createdAt.toISOString(),
          expiresAt: s.expiresAt.toISOString(),
          current: s.current,
        }))}
      />
    </div>
  );
}
