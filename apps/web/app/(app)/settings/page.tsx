import { ChevronDown } from "lucide-react";
import { accountTimeZone } from "@/lib/qr-detail-analytics";
import styles from "./account.module.css";
import { eq, and } from "drizzle-orm";
import { schema } from "@qr/db";
import { getDb } from "@qr/db";
import { listUserSessions, getLoginHistory } from "@qr/auth";
import { requireUser } from "@/lib/auth-guard.ts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getLocale, getTranslations } from "next-intl/server";
import SettingsActions from "./actions.tsx";
import { dashboardText } from "@/lib/dashboard-copy";
import { ResendVerification } from "@/components/resend-verification";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await requireUser();
  const locale = await getLocale();
  const t = await getTranslations("Auth");
  const tx = (value: string) => dashboardText(locale, value);
  const formatDate = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium", timeStyle: "short", timeZone: accountTimeZone(user.timezone),
  });
  const db = getDb();
  const sessions = await listUserSessions(db, user.id, user.sessionId);
  const [google] = await db.select({ id: schema.oauthAccounts.id }).from(schema.oauthAccounts).where(and(eq(schema.oauthAccounts.userId, user.id), eq(schema.oauthAccounts.provider, "google"))).limit(1);
  const history = await getLoginHistory(db, user.id, 10);

  return (
    <div className="flex w-full max-w-[800px] flex-col gap-5 p-4 sm:p-6">
      <div>
        <h1 className="text-[23px] font-semibold tracking-tight">{tx("Cài đặt tài khoản")}</h1>
        <p className="break-all text-sm text-muted-foreground">{user.email}</p>
        {!user.emailVerifiedAt && (
          <Badge variant="outline" className="mt-2 border-warning/40 bg-warning/10 text-warning">
            {t("emailNotVerified")}
          </Badge>
        )}
      </div>

      {!user.emailVerifiedAt && (
        <Card id="email-verification">
          <CardHeader>
            <CardTitle className="text-sm">{t("verificationSettingsTitle")}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">{t("verificationSettingsDescription")}</p>
            <ResendVerification email={user.email} />
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">{tx("Bảo mật")}</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="mb-1 text-sm text-muted-foreground">
            2FA: {user.twoFactorEnabled ? tx("Đang bật") : tx("Đang tắt")}
          </p>
          <SettingsActions
            twoFactorEnabled={user.twoFactorEnabled}
            googleLinked={Boolean(google)}
            emailVerified={Boolean(user.emailVerifiedAt)}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">{tx("Phiên đăng nhập")} ({sessions.length})</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-1.5">
          {sessions.map((s) => (
            <details key={s.id} className={`${styles.session} min-w-0 rounded-md border`}>
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-md px-3 text-sm hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring">
                {s.current && <Badge variant="secondary" className="text-[10px]">{tx("hiện tại")}</Badge>}
                <span className="min-w-0 truncate">{s.ipAddress ?? s.userAgent ?? ""}</span>
                <time className="ml-auto shrink-0 text-xs text-muted-foreground" dateTime={s.createdAt.toISOString()}>
                  {formatDate.format(s.createdAt)}
                </time>
                <ChevronDown aria-hidden className="size-4 shrink-0" />
              </summary>
              <div className="space-y-1 border-t px-3 py-3 text-xs text-muted-foreground">
                {s.userAgent && <p className="break-all">{s.userAgent}</p>}
                <p>{tx("Hết hạn")} · {formatDate.format(s.expiresAt)}</p>
              </div>
            </details>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">{tx("Lịch sử đăng nhập")}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-1 text-sm">
          {!history.length && <p className="text-muted-foreground">{tx("Không có dữ liệu")}</p>}
          {history.map((h) => (
            <div key={h.id} className="flex flex-wrap items-center gap-2">
              <span className={h.success ? "text-success" : "text-destructive"}>{h.success ? "✓" : "✗"}</span>
              <span>{h.method}</span>
              <time className="ml-auto text-xs text-muted-foreground" dateTime={h.createdAt.toISOString()}>{formatDate.format(h.createdAt)}</time>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
