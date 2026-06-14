import { getDb } from "@qr/db";
import { listUserSessions, getLoginHistory } from "@qr/auth";
import { requireUser } from "@/lib/auth-guard.ts";
import SettingsActions from "./actions.tsx";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await requireUser();
  const db = getDb();
  const sessions = await listUserSessions(db, user.id, user.sessionId);
  const history = await getLoginHistory(db, user.id, 10);

  return (
    <main className="mx-auto max-w-2xl space-y-8 p-8">
      <header>
        <h1 className="text-2xl font-bold">Cài đặt tài khoản</h1>
        <p className="text-sm text-gray-600">{user.email}</p>
        {!user.emailVerifiedAt && (
          <p className="mt-1 text-sm text-amber-600">Email chưa xác minh — một số tính năng bị hạn chế.</p>
        )}
      </header>

      <section>
        <h2 className="mb-2 font-semibold">Bảo mật</h2>
        <p className="text-sm text-gray-600">2FA: {user.twoFactorEnabled ? "Đang bật" : "Đang tắt"}</p>
        <SettingsActions twoFactorEnabled={user.twoFactorEnabled} />
      </section>

      <section>
        <h2 className="mb-2 font-semibold">Phiên đăng nhập ({sessions.length})</h2>
        <ul className="space-y-1 text-sm">
          {sessions.map((s) => (
            <li key={s.id} className="rounded border p-2">
              {s.current ? "● (hiện tại) " : ""}
              {s.ipAddress ?? "?"} — {s.userAgent ?? "?"}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-2 font-semibold">Lịch sử đăng nhập</h2>
        <ul className="space-y-1 text-sm">
          {history.map((h) => (
            <li key={h.id}>
              {h.success ? "✓" : "✗"} {h.method} — {h.createdAt.toISOString()}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
