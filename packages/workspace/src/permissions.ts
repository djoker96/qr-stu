// RBAC tĩnh — nguồn sự thật duy nhất cho authorization. Không DB.

export type MemberRole = "owner" | "admin" | "editor" | "analyst" | "billing";

export type Action =
  | "workspace:rename"
  | "workspace:logo"
  | "workspace:delete"
  | "member:invite"
  | "member:remove"
  | "member:role"
  | "qr:read"
  | "qr:write"
  | "campaign:write"
  | "analytics:read"
  | "billing:read"
  | "billing:write"
  | "apikey:read"
  | "apikey:write";

// owner = toàn quyền ('*'). Các role khác liệt kê tường minh.
export const PERMISSIONS: Record<MemberRole, Action[] | ["*"]> = {
  owner: ["*"],
  admin: [
    "workspace:rename",
    "workspace:logo",
    "member:invite",
    "member:remove",
    "member:role",
    "qr:read",
    "qr:write",
    "campaign:write",
    "analytics:read",
    "billing:read",
    "apikey:read",
    "apikey:write",
  ],
  editor: ["qr:read", "qr:write", "analytics:read"],
  analyst: ["qr:read", "analytics:read"],
  billing: ["billing:read", "billing:write"],
};

export class ForbiddenError extends Error {
  constructor(public role: MemberRole, public action: Action) {
    super(`role '${role}' không có quyền '${action}'`);
    this.name = "ForbiddenError";
  }
}

export function checkPermission(role: MemberRole, action: Action): boolean {
  const perms = PERMISSIONS[role];
  if (perms[0] === "*") return true;
  return (perms as Action[]).includes(action);
}

export function requirePermission(role: MemberRole, action: Action): void {
  if (!checkPermission(role, action)) throw new ForbiddenError(role, action);
}
