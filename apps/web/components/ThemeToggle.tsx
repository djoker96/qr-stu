"use client";

import { useEffect, useState } from "react";
import { Moon, Sun, MonitorCog, Check } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useOptionalTranslations } from "@/lib/intl-client";

type Choice = "light" | "dark" | "system";

const OPTIONS: { value: Choice; labelKey: "themeLight" | "themeDark" | "themeSystem"; icon: typeof Sun }[] = [
  { value: "light", labelKey: "themeLight", icon: Sun },
  { value: "dark", labelKey: "themeDark", icon: Moon },
  { value: "system", labelKey: "themeSystem", icon: MonitorCog },
];

export default function ThemeToggle({ showCurrentAppearance = false }: { showCurrentAppearance?: boolean } = {}) {
  const t = useOptionalTranslations("App");
  const [choice, setChoice] = useState<Choice | null>(null);

  useEffect(() => {
    try {
      const stored = localStorage.getItem("theme");
      setChoice(stored === "light" || stored === "dark" ? stored : "system");
    } catch {
      setChoice("system");
    }
  }, []);

  // "Theo hệ thống" phải bám OS ngay cả khi người dùng đổi trong lúc tab đang mở.
  useEffect(() => {
    if (choice !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const sync = () => document.documentElement.classList.toggle("dark", mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, [choice]);

  function pick(next: Choice) {
    setChoice(next);
    const dark =
      next === "dark" ||
      (next === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.classList.toggle("dark", dark);
    try {
      localStorage.setItem("theme", next);
    } catch {}
  }

  const Active = choice === "light" ? Sun : choice === "dark" ? Moon : MonitorCog;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={buttonVariants({
          variant: "outline",
          size: "icon",
          className: "cursor-pointer outline-none",
        })}
        aria-label={t("themeChoose")}
        disabled={choice === null}
      >
        {showCurrentAppearance ? <><Sun className="dark:hidden" /><Moon className="hidden dark:block" /></> : <Active />}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8}>
        {OPTIONS.map((o) => (
          <DropdownMenuItem key={o.value} onClick={() => pick(o.value)}>
            <o.icon className="size-4" />
            {t(o.labelKey)}
            <Check className={cn("ml-auto size-3.5 text-primary", choice !== o.value && "invisible")} />
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
