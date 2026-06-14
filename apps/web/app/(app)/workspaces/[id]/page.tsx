import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { getMembership } from "@qr/workspace";
import { requireUser } from "@/lib/auth-guard.ts";
import { Badge } from "@/components/ui/badge";
import MembersPanel from "./members.tsx";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function WorkspaceMembersPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const role = await getMembership(getDb(), id, user.id);
  if (!role) redirect("/workspaces");

  const members = await getDb()
    .select({
      userId: schema.workspaceMembers.userId,
      role: schema.workspaceMembers.role,
      email: schema.users.email,
    })
    .from(schema.workspaceMembers)
    .innerJoin(schema.users, eq(schema.workspaceMembers.userId, schema.users.id))
    .where(eq(schema.workspaceMembers.workspaceId, id));

  return (
    <div className="flex w-full max-w-[900px] flex-col gap-5 p-6">
      <div className="flex items-end gap-3">
        <div>
          <h1 className="text-[23px] font-semibold tracking-tight">Thành viên</h1>
          <p className="text-sm text-muted-foreground">Quản lý nhóm & phân quyền.</p>
        </div>
        <Badge variant="secondary" className="mb-1 ml-auto">Vai trò: {role}</Badge>
      </div>
      <MembersPanel workspaceId={id} myRole={role} members={members} />
    </div>
  );
}
