"use client";

import { useState } from "react";

interface Ws {
  id: string;
  name: string;
  role: string;
}

export default function WorkspaceList({ initial }: { initial: Ws[] }) {
  const [list, setList] = useState(initial);
  const [name, setName] = useState("");

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/workspaces", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const ws = await res.json();
    if (ws.id) {
      setList([...list, { id: ws.id, name: ws.name, role: "owner" }]);
      setName("");
    }
  }

  return (
    <div className="space-y-4">
      <ul className="space-y-1 text-sm">
        {list.map((w) => (
          <li key={w.id} className="flex justify-between rounded border p-2">
            <a className="text-blue-600" href={`/workspaces/${w.id}`}>{w.name}</a>
            <span className="text-gray-500">{w.role}</span>
          </li>
        ))}
      </ul>
      <form onSubmit={create} className="flex gap-2">
        <input className="flex-1 rounded border p-2" placeholder="Tên workspace mới" value={name} onChange={(e) => setName(e.target.value)} required />
        <button className="rounded bg-black px-4 text-white" type="submit">Tạo</button>
      </form>
    </div>
  );
}
