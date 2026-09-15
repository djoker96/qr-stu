import type { InviteEmailSender } from "@qr/workspace";

// Noop khi chưa có Resend key (dev/test). Prod: ResendInviteEmail (TODO, cần creds).
class NoopInviteEmail implements InviteEmailSender {
  async sendInvite(): Promise<void> {}
}

export function getInviteEmailSender(): InviteEmailSender {
  return new NoopInviteEmail();
}

// Map lỗi domain workspace → HTTP status.
export function workspaceErrorStatus(e: unknown): { status: number; error: string } | null {
  if (!(e instanceof Error)) return null;
  switch (e.name) {
    case "MembershipError":
    case "NotMemberError":
    case "PrivilegeError":
    case "ForbiddenError":
      return { status: 403, error: e.name };
    case "SeatLimitError":
    case "LastOwnerError":
    case "WorkspaceHasActiveSubError":
    case "WorkspaceNameError":
      return { status: 400, error: e.name };
    default:
      return null;
  }
}
