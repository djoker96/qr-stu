"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { useOptionalLocale } from "@/lib/intl-client";
import { dashboardText } from "@/lib/dashboard-copy";
import { DEFAULT_URL } from "./new/wizard-model";

export default function QrCreate({ workspaceId }: { workspaceId: string }) {
  const [mode, setMode] = useState<"dynamic" | "static">("dynamic");
  const [name, setName] = useState("");
  const [destination, setDestination] = useState(DEFAULT_URL);
  const [text, setText] = useState("");
  const [msg, setMsg] = useState("");
  const locale = useOptionalLocale();
  const tx = (value: string) => dashboardText(locale, value);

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
      setMsg(tx("Đã tạo QR."));
      setTimeout(() => window.location.reload(), 500);
    } else if (data.error === "QuotaExceededError") {
      setMsg(tx("Vượt giới hạn Dynamic QR của gói — nâng cấp để tạo thêm."));
    } else {
      setMsg(`${tx("Lỗi")}: ${data.error}`);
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
          <Tab v="dynamic" label={tx("Dynamic")} />
          <Tab v="static" label={tx("Static (text)")} />
        </div>
        <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <Input placeholder={tx("Tên QR")} value={name} onChange={(e) => setName(e.target.value)} required className="sm:flex-1" />
          {mode === "dynamic" ? (
          <Input type="url" placeholder={DEFAULT_URL} value={destination} onChange={(e) => setDestination(e.target.value)} required className="sm:flex-1" />
          ) : (
            <Input placeholder={tx("Nội dung text")} value={text} onChange={(e) => setText(e.target.value)} required className="sm:flex-1" />
          )}
          <Button type="submit">
            <Plus />
            <span>{tx("Tạo QR")}</span>
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
