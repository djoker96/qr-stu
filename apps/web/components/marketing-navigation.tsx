"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, Menu, X } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { ContentLocale } from "@/lib/marketing-content";
import { localizeMarketingHref } from "@/lib/marketing-content";

const COPY = {
  vi: {
    products: "Sản phẩm",
    pricing: "Bảng giá",
    guides: "Hướng dẫn",
    about: "Giới thiệu",
    open: "Mở menu",
    close: "Đóng menu",
    items: [
      ["QR động", "/dynamic-qr-code"],
      ["QR PDF", "/pdf-qr-code"],
      ["QR Menu", "/qr-code-menu"],
      ["QR Analytics", "/qr-code-analytics"],
    ],
  },
  en: {
    products: "Products",
    pricing: "Pricing",
    guides: "Guides",
    about: "About",
    open: "Open menu",
    close: "Close menu",
    items: [
      ["Dynamic QR", "/dynamic-qr-code"],
      ["PDF QR", "/pdf-qr-code"],
      ["QR Menu", "/qr-code-menu"],
      ["QR Analytics", "/qr-code-analytics"],
    ],
  },
} as const;

export function MarketingNavigation({ locale, label }: { locale: ContentLocale; label: string }) {
  const copy = COPY[locale];
  const [open, setOpen] = useState(false);
  const commonLinks = [
    [copy.pricing, "/pricing"],
    [copy.guides, "/guides"],
    ["Blog", "/blog"],
    [copy.about, "/about"],
  ] as const;

  return (
    <>
      <nav aria-label={label} className="hidden items-center gap-6 text-sm lg:flex">
        <DropdownMenu>
          <DropdownMenuTrigger className="inline-flex items-center gap-1 text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
            {copy.products}<ChevronDown className="size-3.5" aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent sideOffset={10}>
            {copy.items.map(([text, href]) => (
              <DropdownMenuItem key={href} onClick={() => window.location.assign(localizeMarketingHref(locale, href))} className="px-3 py-2">
                {text}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        {commonLinks.map(([text, href]) => (
          <Link key={href} href={localizeMarketingHref(locale, href)} className="text-muted-foreground transition-colors hover:text-foreground">{text}</Link>
        ))}
      </nav>

      <div className="lg:hidden">
        <button type="button" aria-expanded={open} aria-label={open ? copy.close : copy.open} onClick={() => setOpen((value) => !value)} className="grid size-9 place-items-center rounded-md border bg-background">
          {open ? <X className="size-4" aria-hidden="true" /> : <Menu className="size-4" aria-hidden="true" />}
        </button>
        {open && (
          <nav aria-label={label} className="absolute inset-x-0 top-16 border-b bg-background px-4 py-4 shadow-lg">
            <p className="px-2 pb-2 text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">{copy.products}</p>
            <div className="grid">
              {copy.items.map(([text, href]) => <Link key={href} href={localizeMarketingHref(locale, href)} onClick={() => setOpen(false)} className="rounded-md px-2 py-2.5 text-sm font-medium hover:bg-muted">{text}</Link>)}
              {commonLinks.map(([text, href]) => <Link key={href} href={localizeMarketingHref(locale, href)} onClick={() => setOpen(false)} className="rounded-md px-2 py-2.5 text-sm font-medium hover:bg-muted">{text}</Link>)}
            </div>
          </nav>
        )}
      </div>
    </>
  );
}
