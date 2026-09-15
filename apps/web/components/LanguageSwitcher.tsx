"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Image from "next/image";
import { Check, Search } from "lucide-react";
import {
  DEFAULT_LOCALE,
  LOCALES,
  LOCALE_CODES,
  LOCALE_FLAGS,
  LOCALE_LABELS,
  localizedPath,
  stripLocalePrefix,
  type Locale,
} from "@/i18n/config.ts";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useOptionalLocale, useOptionalTranslations } from "@/lib/intl-client";

const PUBLIC_PATHS = new Set(["/", "/login", "/register", "/invite", "/reset", "/verify", "/privacy", "/terms"]);

function publicPathname(pathname: string): string | null {
  const prefixed = stripLocalePrefix(pathname);
  const path = prefixed?.pathname ?? pathname;
  return PUBLIC_PATHS.has(path) ? path : null;
}

export function normalizeLanguageSearch(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase();
}

export default function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const active = useOptionalLocale() as Locale;
  const t = useOptionalTranslations("Common");
  const pathname = usePathname();
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [pending, setPending] = useState(false);
  const [query, setQuery] = useState("");
  const normalizedQuery = normalizeLanguageSearch(query.trim());
  const filteredLocales = LOCALES.filter((locale) =>
    normalizeLanguageSearch(`${LOCALE_LABELS[locale]} ${LOCALE_CODES[locale]}`).includes(normalizedQuery),
  );

  useEffect(() => setMounted(true), []);

  async function pick(locale: Locale) {
    if (locale === active || pending) return;
    setPending(true);
    try {
      const response = await fetch("/api/locale", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ locale }),
      });
      if (!response.ok) return;
      const publicPath = publicPathname(pathname);
      if (publicPath) {
        window.location.assign(`${localizedPath(locale, publicPath)}${window.location.search}`);
      } else {
        router.refresh();
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <DropdownMenu onOpenChange={(open) => !open && setQuery("")}>
      <DropdownMenuTrigger
        className={buttonVariants({
          variant: "outline",
          size: compact ? "icon" : "default",
          className: "cursor-pointer outline-none",
        })}
        aria-label={t("chooseLanguage")}
        disabled={!mounted || pending}
      >
        <Image
          src={`/flag/${LOCALE_FLAGS[active]}.svg`}
          alt=""
          width={20}
          height={15}
          className="h-[15px] w-5 shrink-0 rounded-[2px]"
        />
        {!compact && <span>{LOCALE_LABELS[active] ?? LOCALE_LABELS[DEFAULT_LOCALE]}</span>}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-64 p-0">
        <div className="border-b p-2">
          <label className="flex items-center gap-2 rounded-md border bg-background px-2.5 focus-within:ring-2 focus-within:ring-ring/50">
            <Search className="size-4 shrink-0 text-muted-foreground" />
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => event.key !== "Escape" && event.stopPropagation()}
              placeholder={t("searchLanguage")}
              aria-label={t("searchLanguage")}
              className="h-9 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
          </label>
        </div>
        <div className="max-h-64 overflow-y-auto p-1">
          {filteredLocales.length ? filteredLocales.map((locale) => (
            <DropdownMenuItem
              key={locale}
              closeOnClick={false}
              onClick={() => void pick(locale)}
              className="gap-2 px-2 py-2"
            >
              <Image
                src={`/flag/${LOCALE_FLAGS[locale]}.svg`}
                alt=""
                width={20}
                height={15}
                className="h-[15px] w-5 shrink-0 rounded-[2px]"
              />
              <span className="min-w-0 flex-1">{LOCALE_LABELS[locale]} ({LOCALE_CODES[locale]})</span>
              <Check className={cn("size-3.5 text-primary", active !== locale && "invisible")} />
            </DropdownMenuItem>
          )) : (
            <p className="px-2 py-6 text-center text-sm text-muted-foreground">{t("noLanguagesFound")}</p>
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
