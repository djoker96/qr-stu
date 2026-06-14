"use client";

import { useState } from "react";

export default function SettingsActions({ twoFactorEnabled }: { twoFactorEnabled: boolean }) {
  const [setup, setSetup] = useState<{ otpauthUrl: string; backupCodes: string[] } | null>(null);
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState("");

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  }

  async function startSetup() {
    const res = await fetch("/api/auth/account/2fa", { method: "POST" });
    setSetup(await res.json());
  }

  async function confirm2fa() {
    const res = await fetch("/api/auth/account/2fa", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code }),
    });
    setMsg(res.ok ? "Đã bật 2FA." : "Mã không đúng.");
    if (res.ok) setSetup(null);
  }

  async function disable2fa() {
    await fetch("/api/auth/account/2fa", { method: "DELETE" });
    setMsg("Đã tắt 2FA.");
  }

  async function deleteAccount() {
    const password = prompt("Nhập mật khẩu để xác nhận xóa tài khoản:");
    if (!password) return;
    const res = await fetch("/api/auth/account/delete", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password }),
    });
    if (res.ok) window.location.href = "/login";
    else setMsg("Mật khẩu không đúng.");
  }

  return (
    <div className="mt-3 space-y-3">
      {msg && <p className="text-sm text-gray-700">{msg}</p>}
      <div className="flex flex-wrap gap-2">
        <button onClick={logout} className="rounded border px-3 py-1 text-sm">Đăng xuất</button>
        {twoFactorEnabled ? (
          <button onClick={disable2fa} className="rounded border px-3 py-1 text-sm">Tắt 2FA</button>
        ) : (
          <button onClick={startSetup} className="rounded border px-3 py-1 text-sm">Bật 2FA</button>
        )}
        <button onClick={deleteAccount} className="rounded border border-red-400 px-3 py-1 text-sm text-red-600">Xóa tài khoản</button>
      </div>

      {setup && (
        <div className="space-y-2 rounded border p-3 text-sm">
          <p>Quét mã trong app xác thực (otpauth URL):</p>
          <code className="block break-all text-xs">{setup.otpauthUrl}</code>
          <p className="font-semibold">Mã backup (lưu lại — chỉ hiện 1 lần):</p>
          <ul className="grid grid-cols-2 gap-1 text-xs">
            {setup.backupCodes.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
          <div className="flex gap-2">
            <input className="rounded border p-1" placeholder="Mã 6 số" value={code} onChange={(e) => setCode(e.target.value)} />
            <button onClick={confirm2fa} className="rounded bg-black px-3 py-1 text-white">Xác nhận</button>
          </div>
        </div>
      )}
    </div>
  );
}
