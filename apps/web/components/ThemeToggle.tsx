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

type Choice = "light" | "dark" | "system";

const OPTIONS: { value: Choice; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Sáng", icon: Sun },
  { value: "dark", label: "Tối", icon: Moon },
  { value: "system", label: "Theo hệ thống", icon: MonitorCog },
];

export default function ThemeToggle() {
  const [choice, setChoice] = useState<Choice>("system");

  useEffect(() => {
    try {
      const stored = localStorage.getItem("theme");
      if (stored === "light" || stored === "dark") setChoice(stored);
    } catch {}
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
        aria-label="Chọn giao diện sáng, tối hoặc theo hệ thống"
      >
        <Active />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-44">
        {OPTIONS.map((o) => (
          <DropdownMenuItem key={o.value} onClick={() => pick(o.value)}>
            <o.icon className="size-4" />
            {o.label}
            <Check className={cn("ml-auto size-3.5 text-primary", choice !== o.value && "invisible")} />
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
