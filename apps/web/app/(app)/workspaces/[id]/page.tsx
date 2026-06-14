import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { getMembership } from "@qr/workspace";
import { requireUser } from "@/lib/auth-guard.ts";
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
  if (!role) redirect("/workspaces"); // không phải member → ẩn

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
    <main className="mx-auto max-w-2xl space-y-6 p-8">
      <h1 className="text-2xl font-bold">Thành viên</h1>
      <p className="text-sm text-gray-600">Vai trò của bạn: {role}</p>
      <MembersPanel workspaceId={id} myRole={role} members={members} />
    </main>
  );
}
