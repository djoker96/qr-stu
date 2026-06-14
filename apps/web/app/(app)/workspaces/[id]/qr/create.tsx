"use client";

import { useState } from "react";

export default function QrCreate({ workspaceId }: { workspaceId: string }) {
  const [mode, setMode] = useState<"dynamic" | "static">("dynamic");
  const [name, setName] = useState("");
  const [destination, setDestination] = useState("");
  const [text, setText] = useState("");
  const [msg, setMsg] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    const body =
      mode === "dynamic"
        ? { mode, name, destination }
        : { mode, name, contentType: "text", content: { text } };
    const res = await fetch(`/api/workspaces/${workspaceId}/qr`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (res.ok) {
      setMsg("Đã tạo QR.");
      setTimeout(() => window.location.reload(), 500);
    } else if (data.error === "QuotaExceededError") {
      setMsg("Vượt giới hạn Dynamic QR của gói — nâng cấp để tạo thêm.");
    } else {
      setMsg(`Lỗi: ${data.error}`);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded border p-4">
      {msg && <p className="text-sm text-gray-700">{msg}</p>}
      <div className="flex gap-2 text-sm">
        <label><input type="radio" checked={mode === "dynamic"} onChange={() => setMode("dynamic")} /> Dynamic</label>
        <label><input type="radio" checked={mode === "static"} onChange={() => setMode("static")} /> Static (text)</label>
      </div>
      <input className="w-full rounded border p-2" placeholder="Tên QR" value={name} onChange={(e) => setName(e.target.value)} required />
      {mode === "dynamic" ? (
        <input className="w-full rounded border p-2" type="url" placeholder="https://link-đích.vn" value={destination} onChange={(e) => setDestination(e.target.value)} required />
      ) : (
        <input className="w-full rounded border p-2" placeholder="Nội dung text" value={text} onChange={(e) => setText(e.target.value)} required />
      )}
      <button className="rounded bg-black px-4 py-2 text-white" type="submit">Tạo QR</button>
    </form>
  );
}
