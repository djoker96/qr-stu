"use client";

import { useState } from "react";

interface Member {
  userId: string;
  role: string;
  email: string;
}

const ROLES = ["admin", "editor", "analyst", "billing"];

export default function MembersPanel({
  workspaceId,
  myRole,
  members,
}: {
  workspaceId: string;
  myRole: string;
  members: Member[];
}) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("editor");
  const [msg, setMsg] = useState("");
  const canManage = myRole === "owner" || myRole === "admin";

  async function invite(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch(`/api/workspaces/${workspaceId}/members`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, role }),
    });
    const data = await res.json();
    setMsg(res.ok ? "Đã gửi lời mời." : `Lỗi: ${data.error}`);
  }

  async function changeRole(userId: string, newRole: string) {
    const res = await fetch(`/api/workspaces/${workspaceId}/members/${userId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ role: newRole }),
    });
    setMsg(res.ok ? "Đã đổi vai trò." : "Không đủ quyền.");
  }

  async function remove(userId: string) {
    const res = await fetch(`/api/workspaces/${workspaceId}/members`, {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ userId }),
    });
    setMsg(res.ok ? "Đã xóa thành viên." : "Không thể xóa.");
  }

  return (
    <div className="space-y-4">
      {msg && <p className="text-sm text-gray-700">{msg}</p>}
      <ul className="space-y-1 text-sm">
        {members.map((m) => (
          <li key={m.userId} className="flex items-center justify-between rounded border p-2">
            <span>{m.email}</span>
            <span className="flex items-center gap-2">
              {canManage ? (
                <select
                  defaultValue={m.role}
                  onChange={(e) => changeRole(m.userId, e.target.value)}
                  className="rounded border p-1"
                >
                  <option value={m.role}>{m.role}</option>
                  {ROLES.filter((r) => r !== m.role).map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              ) : (
                <span className="text-gray-500">{m.role}</span>
              )}
              {canManage && (
                <button onClick={() => remove(m.userId)} className="text-red-600">Xóa</button>
              )}
            </span>
          </li>
        ))}
      </ul>

      {canManage && (
        <form onSubmit={invite} className="flex gap-2">
          <input className="flex-1 rounded border p-2" type="email" placeholder="Email mời" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <select value={role} onChange={(e) => setRole(e.target.value)} className="rounded border p-1">
            {ROLES.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
          <button className="rounded bg-black px-4 text-white" type="submit">Mời</button>
        </form>
      )}
    </div>
  );
}
