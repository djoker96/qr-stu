"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

interface Ws {
  id: string;
  name: string;
  role: string;
}

export default function WorkspaceList({ initial }: { initial: Ws[] }) {
  const router = useRouter();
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
      router.push(`/workspaces/${ws.id}/qr`);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {list.map((w) => (
          <Link key={w.id} href={`/workspaces/${w.id}`}>
            <Card className="transition-colors hover:border-primary/40">
              <CardContent className="flex items-center gap-3 p-4">
                <span className="grid size-9 shrink-0 place-items-center rounded-md bg-linear-to-br from-primary to-lime-400 text-sm font-semibold text-primary-foreground">
                  {w.name.charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{w.name}</div>
                  <div className="text-xs text-muted-foreground">Workspace</div>
                </div>
                <Badge variant="secondary">{w.role}</Badge>
              </CardContent>
            </Card>
          </Link>
        ))}
        {list.length === 0 && (
          <p className="text-sm text-muted-foreground">Chưa có workspace nào.</p>
        )}
      </div>

      <Card>
        <CardContent className="p-4">
          <form onSubmit={create} className="flex items-end gap-2">
            <div className="flex flex-1 flex-col gap-1.5">
              <span className="flex items-center gap-1.5 text-sm font-medium">
                <Users className="size-4" /> Tạo workspace mới
              </span>
              <Input placeholder="Tên workspace" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <Button type="submit">Tạo</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
