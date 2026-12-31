import { redirect } from "next/navigation";
import { getDb } from "@qr/db";
import { checkPermission, getMembership } from "@qr/workspace";
import { requireUser } from "@/lib/auth-guard.ts";

/** Mọi trang mã vạch: phải là thành viên có quyền xem; người chỉ xem thì `canWrite` = false. */
export async function requireBarcodeAccess(workspaceId: string) {
  const user = await requireUser();
  const role = await getMembership(getDb(), workspaceId, user.id);
  if (!role || !checkPermission(role, "qr:read")) redirect("/workspaces");
  return { user, canWrite: checkPermission(role, "qr:write") };
}
