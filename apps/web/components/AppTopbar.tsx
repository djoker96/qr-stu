"use client";

import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { Plus, Bell, Settings, LogOut, Menu } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuGroup,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { isNavItemActive, navGroups } from "@/lib/nav";
import { cn } from "@/lib/utils";
import ThemeToggle from "./ThemeToggle.tsx";
import TopbarSearch from "./TopbarSearch.tsx";
import styles from "./AppTopbar.module.css";
import LanguageSwitcher from "./LanguageSwitcher";
import { TrialBadge, useTrialFeature } from "./ProTrial";
import { useOptionalTranslations } from "@/lib/intl-client";
import { clearPersonalQrDraft } from "@/lib/qr-draft";

export default function AppTopbar({
  userInitial,
  createHref,
  defaultWorkspaceId,
  isAdmin = false,
}: {
  userInitial: string;
  createHref: string;
  defaultWorkspaceId?: string;
  isAdmin?: boolean;
}) {
  const t = useOptionalTranslations("App");
  const router = useRouter();
  const trial = useTrialFeature();
  const path = usePathname();
  const wsId = path.match(/\/workspaces\/([^/]+)/)?.[1] ?? null;
  // ponytail: tìm kiếm luôn nhắm vào 1 workspace — workspace đang xem, hoặc workspace đầu tiên
  const searchWsId = wsId ?? defaultWorkspaceId ?? null;
  const groups = navGroups(wsId ?? defaultWorkspaceId ?? null, isAdmin);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    clearPersonalQrDraft();
    router.push("/login");
  }

  return (
    <header className={cn(styles.bar, "sticky top-0 z-20 flex h-[60px] items-center gap-3.5 border-b bg-background/80 px-6 backdrop-blur max-md:gap-2 max-sm:px-3")}>
      {/* Sidebar ẩn dưới md — menu này là đường điều hướng duy nhất trên mobile. */}
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger
          className={buttonVariants({
            variant: "outline",
            size: "icon",
            className: "cursor-pointer outline-none md:hidden",
          })}
          aria-label={t("openMenu")}
        >
          <Menu />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" sideOffset={8}>
          {groups.map((g, gi) => (
            <DropdownMenuGroup key={g.title}>
              {gi > 0 && <DropdownMenuSeparator />}
              <DropdownMenuLabel>{t(g.titleKey)}</DropdownMenuLabel>
              {g.items.map((it) => (
                <DropdownMenuItem
                  key={it.label}
                  disabled={it.disabled}
                  onClick={() => it.id === "bulk" && trial
                    ? trial.open(() => router.push(it.href))
                    : router.push(it.href)}
                  className={cn(isNavItemActive(path, it) && "font-semibold text-foreground")}
                >
                  <it.icon className={cn("size-4", isNavItemActive(path, it) && "text-primary")} />
                  {t(it.labelKey)}
                  {it.id === "bulk" && <TrialBadge className="ml-auto" />}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      <TopbarSearch workspaceId={searchWsId} />
      <div className="ml-auto flex items-center gap-2.5 max-[375px]:gap-1.5">
        <Link
          href={createHref}
          className={cn(buttonVariants(), "max-[420px]:px-2")}
          aria-label={t("createQr")}
        >
          <Plus />
          <span className="max-[420px]:hidden">{t("createQr")}</span>
        </Link>
        <div className="flex items-center gap-2.5 md:hidden">
          <ThemeToggle />
          <LanguageSwitcher compact />
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger
            className={buttonVariants({
              variant: "outline",
              size: "icon",
              className: "relative cursor-pointer outline-none",
            })}
            aria-label={t("notifications")}
          >
            <Bell />
            <span className="absolute right-2 top-2 size-[7px] rounded-full border-[1.5px] border-card bg-destructive" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" sideOffset={8} className="w-72">
            <div className="px-2 py-1.5 text-[13px] font-medium text-muted-foreground">{t("notifications")}</div>
            <DropdownMenuSeparator />
            <div className="flex flex-col items-center gap-2 py-8 text-center text-[13px] text-muted-foreground">
              <Bell className="size-5 opacity-40" />
              <span>{t("noNotifications")}</span>
            </div>
          </DropdownMenuContent>
        </DropdownMenu>
        <DropdownMenu>
          <DropdownMenuTrigger className="cursor-pointer outline-none">
            <Avatar className="size-9 border">
              <AvatarFallback className="bg-secondary text-[13px] font-semibold text-foreground">{userInitial}</AvatarFallback>
            </Avatar>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" sideOffset={8}>
            <DropdownMenuItem onClick={() => router.push(wsId ? `/workspaces/${wsId}/settings` : "/settings")}>
              <Settings className="size-4" />
              {t("accountSettings")}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleLogout} className="text-destructive focus:text-destructive">
              <LogOut className="size-4" />
              {t("signOut")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
