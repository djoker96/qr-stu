"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, LogOut, ShieldCheck, ShieldOff, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useOptionalLocale } from "@/lib/intl-client";
import { dashboardText } from "@/lib/dashboard-copy";
import { clearPersonalQrDraft } from "@/lib/qr-draft";
import styles from "./account.module.css";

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
  const [pending, setPending] = useState<"link" | "logout" | "setup" | "verify" | "submit" | null>(null);
  const busy = pending !== null;
  const blocked = busy && pending !== "submit";
  const setupBusy = pending === "setup";
  const dialog = useRef<HTMLDialogElement>(null);
  const enableButton = useRef<HTMLButtonElement>(null);
  const [action, setAction] = useState<"delete" | "disable" | null>(null);
  const [credential, setCredential] = useState("");
  const [error, setError] = useState("");
  const deleting = action === "delete";
  const spinner = <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" />;
  const locale = useOptionalLocale();
  const tx = (value: string) => dashboardText(locale, value);
  const [setup, setSetup] = useState<{ secret: string; otpauthUrl: string; backupCodes: string[] } | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState("");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("google") === "linked") setMsg(t("googleLinked"));
    const error = params.get("error");
    if (error) setMsg(error === "google_email_mismatch" ? t("googleEmailMismatch") : error === "link_session_expired" || error === "invalid_state" ? t("googleLinkExpired") : t("googleFailed"));
  }, [t]);
  useEffect(() => {
    if (action) dialog.current?.showModal();
  }, [action]);

  async function linkGoogle() {
    setPending("link");
    try {
      const response = await fetch("/api/auth/oauth/google/link", { method: "POST" });
      const data = await response.json();
      if (response.ok && data.url) window.location.assign(data.url);
      else setMsg(t("googleUnavailable"));
    } catch { setMsg(t("googleFailed")); }
    finally { setPending(null); }
  }
  async function logout() {
    setPending("logout");
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error();
      clearPersonalQrDraft();
      window.location.replace("/login");
    } catch {
      setMsg(tx("Đã xảy ra lỗi."));
      setPending(null);
    }
  }
  async function startSetup() {
    setPending("setup");
    clearSetup();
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
    finally { setPending(null); }
  }
  function clearSetup() {
    setSetup(null);
    setQrDataUrl("");
    setCode("");
    setCodeError("");
    setMsg("");
  }

  async function confirm2fa() {
    if (busy || code.length !== 6) return;
    setPending("verify");
    try {
      const res = await fetch("/api/auth/account/2fa", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code }),
      });
      if (!res.ok) {
        setCodeError(res.status === 400 ? tx("Mã không đúng.") : tx("Không thể xác nhận 2FA. Hãy thử lại."));
        return;
      }
      clearSetup();
      setMsg(tx("Đã bật 2FA."));
      router.refresh();
    } catch { setCodeError(tx("Không thể xác nhận 2FA. Hãy thử lại.")); }
    finally { setPending(null); }
  }

  async function submitAction() {
    if (busy || !action || !(deleting ? credential : credential.trim())) return;
    setPending("submit");
    setError("");
    try {
      const res = await fetch(deleting ? "/api/auth/account/delete" : "/api/auth/account/2fa", {
        method: deleting ? "POST" : "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(deleting ? { password: credential } : { code: credential.trim() }),
      });
      if (!res.ok) {
        if (res.status === 429) setError(tx("Bạn đã thử quá nhiều lần. Hãy thử lại sau."));
        else if (res.status === 400) setError(deleting ? tx("Mật khẩu không đúng.") : tx("Không thể tắt 2FA. Hãy thử lại."));
        else setError(tx("Đã xảy ra lỗi."));
        return;
      }
      if (deleting) {
        clearPersonalQrDraft();
        window.location.replace("/login");
        return;
      }
      dialog.current?.close();
      setMsg(tx("Đã tắt 2FA."));
      router.refresh();
    } catch { setError(tx("Đã xảy ra lỗi.")); }
    finally { setPending(null); }
  }

  return (
    <div className={`${styles.actions} mt-3 flex flex-col gap-3`}>
      {msg && !setup && <p role="status" className="text-sm text-muted-foreground">{msg}</p>}
      {!emailVerified && <p className="text-sm text-warning">{t("verificationRequired")}</p>}
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={linkGoogle} disabled={!emailVerified || googleLinked || busy}>
          {pending === "link" && spinner}{googleLinked ? t("googleLinked") : t("linkGoogle")}
        </Button>
        <Button variant="outline" size="sm" onClick={logout} disabled={busy}>
          {pending === "logout" ? spinner : <LogOut />} {tx("Đăng xuất")}
        </Button>
        {twoFactorEnabled ? (
          <Button variant="outline" size="sm" aria-haspopup="dialog" disabled={blocked} onClick={() => setAction("disable")}>
            <ShieldOff /> {tx("Tắt 2FA")}
          </Button>
        ) : (
          <Button ref={enableButton} variant="outline" size="sm" onClick={startSetup}
            aria-expanded={!!setup} disabled={!emailVerified || busy || !!setup}>
            {setupBusy ? spinner : <ShieldCheck />} {tx("Bật 2FA")}
          </Button>
        )}
        <Button variant="destructive" size="sm" aria-haspopup="dialog" disabled={blocked} onClick={() => setAction("delete")}>
          <Trash2 /> {tx("Xóa tài khoản")}
        </Button>
      </div>

      {action && (
        <dialog ref={dialog} className={styles.sheet} aria-labelledby="action-title"
          onCancel={event => { if (busy) event.preventDefault(); }}
          onClose={() => { setAction(null); setCredential(""); setError(""); }}>
          <form className="flex flex-col gap-4" onSubmit={event => { event.preventDefault(); void submitAction(); }}>
            <h2 id="action-title" className="flex items-center gap-2 text-lg font-semibold">
              {deleting ? <Trash2 className="size-5 text-destructive" /> : <ShieldOff className="size-5" />}
              {deleting ? tx("Xóa tài khoản") : tx("Tắt 2FA")}
            </h2>
            {deleting && <p className="text-sm text-muted-foreground">{tx("Bạn sẽ mất quyền truy cập tài khoản trên mọi thiết bị.")}</p>}
            <label className="grid gap-2 text-sm">
              {deleting ? tx("Nhập mật khẩu để xác nhận xóa tài khoản:") : tx("Nhập mã xác thực hoặc mã dự phòng để tắt 2FA:")}
              <Input type={deleting ? "password" : "text"} autoComplete={deleting ? "current-password" : "one-time-code"}
                autoCapitalize="none" spellCheck={false} required readOnly={busy}
                aria-invalid={!!error} aria-describedby={error ? "action-error" : undefined}
                value={credential} onChange={event => { setCredential(event.target.value); setError(""); }} />
            </label>
            {error && <p role="alert" id="action-error" className="text-sm text-destructive">{error}</p>}
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="outline" type="button" disabled={busy} onClick={() => dialog.current?.close()}>{tx("Huỷ")}</Button>
              <Button type="submit" variant="destructive" disabled={busy || !(deleting ? credential : credential.trim())}>
                {pending === "submit" && spinner}{deleting ? tx("Xóa tài khoản") : tx("Tắt 2FA")}
              </Button>
            </div>
          </form>
        </dialog>
      )}

      {setup && (
        <form className={`${styles.setup} flex min-w-0 flex-col gap-2 rounded-lg border p-3 text-sm`}
          onSubmit={event => { event.preventDefault(); void confirm2fa(); }}>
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
          {msg && <p role="alert" className="text-sm text-destructive">{msg}</p>}
          {codeError && <p id="code-error" role="alert" className="text-sm text-destructive">{codeError}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <Input aria-label={tx("Mã 6 số")} placeholder={tx("Mã 6 số")} value={code}
              aria-invalid={!!codeError} aria-describedby={codeError ? "code-error" : undefined}
              onChange={event => {
                setCode(event.target.value.replace(/[^0-9]/g, "").slice(0, 6));
                setCodeError("");
              }}
              inputMode="numeric" autoComplete="one-time-code" readOnly={busy} className="max-w-36 tracking-widest" />
            <Button size="sm" type="submit" disabled={busy || code.length !== 6}>
              {pending === "verify" && spinner}{tx("Xác nhận")}
            </Button>
            <Button size="sm" type="button" variant="outline" disabled={busy} onClick={() => {
              clearSetup();
              requestAnimationFrame(() => enableButton.current?.focus());
            }}>{tx("Huỷ")}</Button>
          </div>
        </form>
      )}
    </div>
  );
}
