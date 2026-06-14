import { getDb } from "@qr/db";
import {
  getMembership,
  checkPermission,
  type MemberRole,
  type Action,
} from "@qr/workspace";

export class MembershipError extends Error {
  // 403 cho cả non-member lẫn thiếu quyền — không lộ workspace tồn tại hay không (IDOR-safe).
  constructor(public reason: "not_member" | "forbidden") {
    super(reason);
    this.name = "MembershipError";
  }
}

// Authorization gate: user phải là member CỦA workspace + có quyền action.
// KHÔNG tin workspaceId/role từ client — luôn tra membership từ DB.
export async function requireMembership(
  userId: string,
  workspaceId: string,
  action: Action,
): Promise<MemberRole> {
  const role = await getMembership(getDb(), workspaceId, userId);
  if (!role) throw new MembershipError("not_member");
  if (!checkPermission(role, action)) throw new MembershipError("forbidden");
  return role;
}

// Map lỗi guard → HTTP status (dùng trong route handler).
export function membershipStatus(e: unknown): number {
  if (e instanceof MembershipError) return 403;
  return 500;
}
