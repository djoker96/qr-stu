"use client";

import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Search, Plus, Bell, Settings, LogOut } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import ThemeToggle from "./ThemeToggle.tsx";

export function searchHref(workspaceId: string, query: string) {
  return `/workspaces/${workspaceId}/qr?search=${encodeURIComponent(query)}`;
}

export default function AppTopbar({
  userInitial,
  createHref,
  defaultWorkspaceId,
}: {
  userInitial: string;
  createHref: string;
  defaultWorkspaceId?: string;
}) {
  const router = useRouter();
  const path = usePathname();
  const wsId = path.match(/\/workspaces\/([^/]+)/)?.[1] ?? null;
  // ponytail: tìm kiếm luôn nhắm vào 1 workspace — workspace đang xem, hoặc workspace đầu tiên
  const searchWsId = wsId ?? defaultWorkspaceId ?? null;
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!searchWsId) return;
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchRef.current?.select();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [searchWsId]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  return (
    <header className="sticky top-0 z-20 flex h-[60px] items-center gap-3.5 border-b bg-background/80 px-6 backdrop-blur">
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          const query = searchRef.current?.value.trim();
          if (!query || !searchWsId) return;
          router.push(searchHref(searchWsId, query));
        }}
        className="flex h-9 max-w-[380px] flex-1 items-center gap-2 overflow-hidden rounded-lg border bg-card px-3 text-[13px] focus-within:ring-1 focus-within:ring-ring"
      >
        <Search className="size-[15px] shrink-0 text-muted-foreground" />
        <input
          ref={searchRef}
          type="search"
          name="search"
          disabled={!searchWsId}
          aria-label="Tìm QR, chiến dịch, link"
          placeholder="Tìm QR, chiến dịch, link…"
          className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed"
        />
        <kbd className="mono rounded border px-1.5 py-px text-[10.5px] text-muted-foreground">⌘K</kbd>
      </form>
      <div className="ml-auto flex items-center gap-2.5">
        <Link href={createHref} className={buttonVariants()}>
          <Plus />
          <span>Tạo QR</span>
        </Link>
        <ThemeToggle />
        <DropdownMenu>
          <DropdownMenuTrigger
            className={buttonVariants({
              variant: "outline",
              size: "icon",
              className: "relative cursor-pointer outline-none",
            })}
            aria-label="Thông báo"
          >
            <Bell />
            <span className="absolute right-2 top-2 size-[7px] rounded-full border-[1.5px] border-card bg-destructive" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" sideOffset={8} className="w-72">
            <div className="px-2 py-1.5 text-[13px] font-medium text-muted-foreground">Thông báo</div>
            <DropdownMenuSeparator />
            <div className="flex flex-col items-center gap-2 py-8 text-center text-[13px] text-muted-foreground">
              <Bell className="size-5 opacity-40" />
              <span>Chưa có thông báo</span>
            </div>
          </DropdownMenuContent>
        </DropdownMenu>
        <DropdownMenu>
          <DropdownMenuTrigger className="cursor-pointer outline-none">
            <Avatar className="size-9 border">
              <AvatarFallback className="bg-secondary text-[13px] font-semibold">{userInitial}</AvatarFallback>
            </Avatar>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" sideOffset={8}>
            <DropdownMenuItem onClick={() => router.push(wsId ? `/workspaces/${wsId}/settings` : "/settings")}>
              <Settings className="size-4" />
              Cài đặt tài khoản
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleLogout} className="text-destructive focus:text-destructive">
              <LogOut className="size-4" />
              Đăng xuất
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
