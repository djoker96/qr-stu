import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import { getDb } from "@qr/db";
import { checkPermission, listForUser } from "@qr/workspace";
import { Button } from "@/components/ui/button.tsx";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { clientName, secretString } from "@/lib/agent-oauth/protocol.ts";
import { getConsentRequest } from "@/lib/agent-oauth/transactions.ts";
import { ConsentForm } from "./consent-form.tsx";

export const metadata: Metadata = { title: "Authorize QR access", robots: { index: false, follow: false } };

export default async function OAuthConsent({ searchParams }: { searchParams: Promise<{ request?: string | string[] }> }) {
  const incoming = secretString.safeParse((await searchParams).request);
  const vi = (await getLocale()) === "vi";
  const user = await getCurrentUser();
  const pending = incoming.success && user ? await getConsentRequest(incoming.data) : null;
  const grant = pending?.data;
  const validSession = user?.emailVerifiedAt && grant?.userId === user.id && grant.sessionId === user.sessionId;
  const client = validSession && grant ? clientName(grant.clientId, grant.redirectUri) : null;
  const workspaces = user && client
    ? (await listForUser(getDb(), user.id)).filter((workspace) => checkPermission(workspace.role, "qr:read"))
    : [];
  const title = vi ? "Cấp quyền đọc danh sách mã QR" : "Allow access to the QR code list";

  return (
    <main id="content" className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center gap-5 px-6 py-10">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      {incoming.success && client && grant ? (
        <>
          <p>
            {vi
              ? `${client} sẽ được đọc danh sách mã QR trong một workspace bạn chọn. Quyền truy cập hết hạn sau 10 phút.`
              : `${client} will be able to read the QR code list in one workspace you choose. Access expires after 10 minutes.`}
          </p>
          <p className="break-all text-sm text-muted-foreground">
            {vi ? "Địa chỉ nhận phản hồi" : "Callback address"} <code>{new URL(grant.redirectUri).origin}</code>
          </p>
          <ConsentForm vi={vi}>
            <input type="hidden" name="request" value={incoming.data} />
            {workspaces.length > 0 ? (
              <div className="flex flex-col gap-2">
                <label htmlFor="oauth-workspace" className="text-sm font-medium">Workspace</label>
                <select id="oauth-workspace" name="workspace_id" required defaultValue="" className="rounded-md border bg-background px-3 py-2">
                  <option value="" disabled>{vi ? "Chọn workspace" : "Choose a workspace"}</option>
                  {workspaces.map((workspace) => <option key={workspace.id} value={workspace.id}>{workspace.name}</option>)}
                </select>
              </div>
            ) : <p>{vi ? "Không có workspace nào bạn có quyền đọc." : "You have no workspaces with QR read access."}</p>}
            <div className="flex gap-3">
              <Button type="submit" name="decision" value="deny" variant="outline" formNoValidate>{vi ? "Từ chối" : "Deny"}</Button>
              {workspaces.length > 0 && (
                <Button type="submit" name="decision" value="allow">{vi ? "Cấp quyền đọc" : "Allow read access"}</Button>
              )}
            </div>
          </ConsentForm>
        </>
      ) : <p>{vi ? "Yêu cầu đã hết hạn. Hãy bắt đầu lại từ ứng dụng agent." : "This request has expired. Start again from your agent."}</p>}
    </main>
  );
}
