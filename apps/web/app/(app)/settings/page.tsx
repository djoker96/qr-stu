import { getDb } from "@qr/db";
import { listUserSessions, getLoginHistory } from "@qr/auth";
import { requireUser } from "@/lib/auth-guard.ts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import SettingsActions from "./actions.tsx";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await requireUser();
  const db = getDb();
  const sessions = await listUserSessions(db, user.id, user.sessionId);
  const history = await getLoginHistory(db, user.id, 10);

  return (
    <div className="flex w-full max-w-[800px] flex-col gap-5 p-6">
      <div>
        <h1 className="text-[23px] font-semibold tracking-tight">Cài đặt tài khoản</h1>
        <p className="text-sm text-muted-foreground">{user.email}</p>
        {!user.emailVerifiedAt && (
          <Badge variant="outline" className="mt-2 border-warning/40 bg-warning/10 text-warning">
            Email chưa xác minh — một số tính năng bị hạn chế
          </Badge>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Bảo mật</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="mb-1 text-sm text-muted-foreground">
            2FA: {user.twoFactorEnabled ? "Đang bật" : "Đang tắt"}
          </p>
          <SettingsActions twoFactorEnabled={user.twoFactorEnabled} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Phiên đăng nhập ({sessions.length})</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-1.5">
          {sessions.map((s) => (
            <div key={s.id} className="flex items-center gap-2 rounded-md border p-2 text-sm">
              {s.current && <Badge variant="secondary" className="text-[10px]">hiện tại</Badge>}
              <span className="text-muted-foreground">{s.ipAddress ?? "?"}</span>
              <span className="truncate text-muted-foreground">· {s.userAgent ?? "?"}</span>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Lịch sử đăng nhập</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-1 text-sm">
          {history.map((h) => (
            <div key={h.id} className="flex items-center gap-2">
              <span className={h.success ? "text-success" : "text-destructive"}>{h.success ? "✓" : "✗"}</span>
              <span>{h.method}</span>
              <span className="mono text-xs text-muted-foreground">{h.createdAt.toISOString()}</span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
