"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, ShieldCheck, ShieldOff, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useOptionalLocale } from "@/lib/intl-client";
import { dashboardText } from "@/lib/dashboard-copy";

export default function SettingsActions({
  twoFactorEnabled,
  googleLinked = false,
  emailVerified,
}: {
  twoFactorEnabled: boolean;
  googleLinked?: boolean;
  emailVerified: boolean;
}) {
  const t = useTranslations("Auth");
  const router = useRouter();
  const [linking, setLinking] = useState(false);
  const locale = useOptionalLocale();
  const tx = (value: string) => dashboardText(locale, value);
  const [setup, setSetup] = useState<{ secret: string; otpauthUrl: string; backupCodes: string[] } | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [setupBusy, setSetupBusy] = useState(false);
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("google") === "linked") setMsg(t("googleLinked"));
    const error = params.get("error");
    if (error) setMsg(error === "google_email_mismatch" ? t("googleEmailMismatch") : error === "link_session_expired" || error === "invalid_state" ? t("googleLinkExpired") : t("googleFailed"));
  }, [t]);
  async function linkGoogle() {
    setLinking(true);
    try {
      const response = await fetch("/api/auth/oauth/google/link", { method: "POST" });
      const data = await response.json();
      if (response.ok && data.url) window.location.assign(data.url);
      else setMsg(t("googleUnavailable"));
    } catch { setMsg(t("googleFailed")); }
    finally { setLinking(false); }
  }
  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  }
  async function startSetup() {
    setSetupBusy(true);
    setSetup(null);
    setQrDataUrl("");
    setCode("");
    setMsg("");
    try {
      const res = await fetch("/api/auth/account/2fa", { method: "POST" });
      if (!res.ok) throw new Error("setup_failed");
      const data = await res.json();
      if (typeof data.secret !== "string" || typeof data.otpauthUrl !== "string" ||
        !Array.isArray(data.backupCodes) || !data.backupCodes.every((item: unknown) => typeof item === "string")) {
        throw new Error("invalid_setup_response");
      }
      setSetup(data);
      try {
        const { toDataURL } = await import("qrcode");
        setQrDataUrl(await toDataURL(data.otpauthUrl, { width: 224, margin: 2, errorCorrectionLevel: "M" }));
      } catch { setMsg(tx("Không tạo được mã QR. Hãy nhập khóa thiết lập thủ công bên dưới.")); }
    } catch { setMsg(tx("Không bắt đầu được thiết lập 2FA. Hãy thử lại.")); }
    finally { setSetupBusy(false); }
  }
  async function confirm2fa() {
    try {
      const res = await fetch("/api/auth/account/2fa", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code }),
      });
      setMsg(res.ok ? tx("Đã bật 2FA.") : tx("Mã không đúng."));
      if (res.ok) { setSetup(null); setQrDataUrl(""); router.refresh(); }
    } catch { setMsg(tx("Không thể xác nhận 2FA. Hãy thử lại.")); }
  }
  async function disable2fa() {
    const code = prompt(tx("Nhập mã xác thực hoặc mã dự phòng để tắt 2FA:"))?.trim();
    if (!code) return;
    try {
      const res = await fetch("/api/auth/account/2fa", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code }),
      });
      setMsg(res.ok ? tx("Đã tắt 2FA.") : tx("Không thể tắt 2FA. Hãy thử lại."));
      if (res.ok) router.refresh();
    } catch { setMsg(tx("Không thể tắt 2FA. Hãy thử lại.")); }
  }
  async function deleteAccount() {
    const password = prompt(tx("Nhập mật khẩu để xác nhận xóa tài khoản:"));
    if (!password) return;
    const res = await fetch("/api/auth/account/delete", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password }),
    });
    if (res.ok) window.location.href = "/login";
    else setMsg(tx("Mật khẩu không đúng."));
  }

  return (
    <div className="mt-3 flex flex-col gap-3">
      {msg && <p className="text-sm text-muted-foreground">{msg}</p>}
      {!emailVerified && <p className="text-sm text-warning">{t("verificationRequired")}</p>}
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={linkGoogle} disabled={!emailVerified || googleLinked || linking}>{googleLinked ? t("googleLinked") : t("linkGoogle")}</Button>
        <Button variant="outline" size="sm" onClick={logout}>
          <LogOut /> {tx("Đăng xuất")}
        </Button>
        {twoFactorEnabled ? (
          <Button variant="outline" size="sm" onClick={disable2fa}>
            <ShieldOff /> {tx("Tắt 2FA")}
          </Button>
        ) : (
          <Button variant="outline" size="sm" onClick={startSetup} disabled={!emailVerified || setupBusy}>
            <ShieldCheck /> {tx("Bật 2FA")}
          </Button>
        )}
        <Button variant="destructive" size="sm" onClick={deleteAccount}>
          <Trash2 /> {tx("Xóa tài khoản")}
        </Button>
      </div>

      {setup && (
        <div className="flex flex-col gap-2 rounded-lg border p-3 text-sm">
          <p>{tx("Quét mã QR bằng ứng dụng xác thực:")}</p>
          {qrDataUrl && <div className="w-fit rounded-lg border bg-white p-2">
            {/* Generated locally from the one-time otpauth URL; image optimization is unnecessary. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qrDataUrl} width={224} height={224} alt={tx("Mã QR thiết lập xác thực hai lớp")} />
          </div>}
          {!qrDataUrl && setupBusy && <p role="status">{tx("Đang tạo mã QR…")}</p>}
          <p className="text-xs text-muted-foreground">{tx("Không quét được? Nhập khóa thiết lập thủ công trong app xác thực:")}</p>
          <code id="totp-secret" className="mono w-fit break-all rounded bg-muted px-2 py-1 text-xs">{setup.secret}</code>
          <p className="font-semibold">{tx("Mã backup (lưu lại — chỉ hiện 1 lần):")}</p>
          <ul className="mono grid grid-cols-2 gap-1 text-xs">
            {setup.backupCodes.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
          <div className="flex gap-2">
            <Input placeholder={tx("Mã 6 số")} value={code} onChange={(e) => setCode(e.target.value)}
              inputMode="numeric" autoComplete="one-time-code" maxLength={6} className="max-w-40" />
            <Button size="sm" onClick={confirm2fa} disabled={code.length !== 6}>{tx("Xác nhận")}</Button>
          </div>
        </div>
      )}
    </div>
  );
}
