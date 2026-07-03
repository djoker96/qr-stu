"use client";

import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { Search, Plus, Bell, User, Settings, LogOut } from "lucide-react";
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

export default function AppTopbar({
  userInitial,
  createHref,
}: {
  userInitial: string;
  createHref: string;
}) {
  const router = useRouter();
  const path = usePathname();
  const wsId = path.match(/\/workspaces\/([^/]+)/)?.[1] ?? null;

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  return (
    <header className="sticky top-0 z-20 flex h-[60px] items-center gap-3.5 border-b bg-background/80 px-6 backdrop-blur">
      <div className="flex h-9 max-w-[380px] flex-1 items-center gap-2 overflow-hidden rounded-lg border bg-card px-3 text-[13px] text-muted-foreground">
        <Search className="size-[15px] shrink-0" />
        <span className="truncate">Tìm QR, chiến dịch, link…</span>
        <kbd className="mono ml-auto rounded border px-1.5 py-px text-[10.5px]">⌘K</kbd>
      </div>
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
