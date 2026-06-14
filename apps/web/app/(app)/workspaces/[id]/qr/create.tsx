"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";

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

  const Tab = ({ v, label }: { v: "dynamic" | "static"; label: string }) => (
    <button
      type="button"
      onClick={() => setMode(v)}
      className={cn(
        "rounded-md px-3 py-1 text-[12.5px] font-medium text-muted-foreground transition-colors",
        mode === v && "bg-card font-semibold text-foreground shadow-sm",
      )}
    >
      {label}
    </button>
  );

  return (
    <Card>
      <CardContent className="flex flex-col gap-3 p-4">
        {msg && <p className="text-sm text-muted-foreground">{msg}</p>}
        <div className="inline-flex w-fit gap-0.5 rounded-lg bg-secondary p-0.5">
          <Tab v="dynamic" label="Dynamic" />
          <Tab v="static" label="Static (text)" />
        </div>
        <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <Input placeholder="Tên QR" value={name} onChange={(e) => setName(e.target.value)} required className="sm:flex-1" />
          {mode === "dynamic" ? (
            <Input type="url" placeholder="https://link-đích.vn" value={destination} onChange={(e) => setDestination(e.target.value)} required className="sm:flex-1" />
          ) : (
            <Input placeholder="Nội dung text" value={text} onChange={(e) => setText(e.target.value)} required className="sm:flex-1" />
          )}
          <Button type="submit">
            <Plus />
            <span>Tạo QR</span>
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
