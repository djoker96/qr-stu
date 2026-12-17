"use client";

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Menu as MenuPrimitive } from "@base-ui/react/menu";
import Link from "next/link";
import Image from "next/image";
import { AppWindow, BookOpen, ChevronDown, ChevronRight, FileText, Globe2, ImageIcon, LayoutTemplate, Link2, PanelRight, Share2, TicketPercent, UserRound, UtensilsCrossed, X } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import styles from "./marketing-navigation.module.css";

type NavigationLink = { label: string; href: string; image?: string };
type NavigationCategory = { label: string; icon: string; links: NavigationLink[] };
type NavigationGroup = {
  label: string;
  links: NavigationLink[];
  categories?: NavigationCategory[];
  presentation?: "features" | "templates";
  cards?: NavigationLink[];
  aside?: NavigationLink & { body: string };
  moreLink?: NavigationLink;
};

const CATEGORY_ICONS = { link: Link2, social: Share2, google: Globe2, profile: UserRound, menu: UtensilsCrossed, files: FileText, gallery: ImageIcon, apps: AppWindow, coupon: TicketPercent, templates: LayoutTemplate, guides: BookOpen };

function NavigationDropdown({ group }: { group: NavigationGroup }) {
  const [active, setActive] = useState(0);
  const category = group.categories?.[active];
  const rich = Boolean(category || group.cards);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={desktopLink} openOnHover delay={120} closeDelay={150}>{group.label}<ChevronDown className="size-4" aria-hidden="true" /></DropdownMenuTrigger>
      <DropdownMenuContent sideOffset={8} alignOffset={rich ? group.presentation === "templates" ? -520 : group.presentation === "features" ? -400 : -280 : 0} className={rich ? styles.megaMenu : "p-1.5"} data-presentation={group.presentation}>
        {category && <div className={styles.categories}>
          {group.categories!.map((item, index) => {
            const Icon = CATEGORY_ICONS[item.icon as keyof typeof CATEGORY_ICONS] ?? Link2;
            return <MenuPrimitive.Item key={item.label} closeOnClick={false} className={styles.category} data-active={active === index || undefined} onMouseEnter={() => setActive(index)} onFocus={() => setActive(index)} onClick={() => setActive(index)}>
              <Icon aria-hidden="true" /><span>{item.label}</span><ChevronRight aria-hidden="true" />
            </MenuPrimitive.Item>;
          })}
        </div>}
        <div className={rich ? styles.categoryLinks : undefined}>
          {group.cards && <div className={styles.menuCards}>
            {group.cards.map((link) => <MenuPrimitive.LinkItem key={link.label} href={link.href} closeOnClick className={styles.menuCard}>
              {link.image && <Image src={link.image} alt="" fill sizes={group.presentation === "templates" ? "312px" : "208px"} />}
              <span>{link.label}</span>
            </MenuPrimitive.LinkItem>)}
          </div>}
          {(category?.links ?? (group.cards ? [] : group.links)).map((link) => (
            <MenuPrimitive.LinkItem key={link.label} href={link.href} closeOnClick className={category ? styles.illustratedLink : "flex min-h-10 items-center rounded-md px-3 py-2 text-sm outline-none data-highlighted:bg-accent data-highlighted:text-accent-foreground"}>
              <span>{link.label}</span>
              {link.image && <Image src={link.image} alt="" width={64} height={64} />}
            </MenuPrimitive.LinkItem>
          ))}
          {group.moreLink && <MenuPrimitive.LinkItem href={group.moreLink.href} closeOnClick className={styles.moreLink}>↳ {group.moreLink.label}</MenuPrimitive.LinkItem>}
        </div>
        {group.aside && <MenuPrimitive.LinkItem href={group.aside.href} closeOnClick className={styles.aside}>
          {group.aside.image ? <Image src={group.aside.image} alt="" width={196} height={120} /> : <div className={styles.apiCover} aria-hidden="true" />}
          <div><strong>{group.aside.label}</strong><p>{group.aside.body}</p></div>
        </MenuPrimitive.LinkItem>}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const desktopLink = "inline-flex min-h-10 items-center gap-2 rounded-full px-3 text-[14px] font-semibold text-foreground/80 hover:bg-background/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const mobileLink = "flex min-h-11 items-center rounded-md px-3 text-sm hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

export function MarketingNavigation({
  label,
  openLabel,
  closeLabel,
  groups,
  links,
  mobileLinks = [],
  controls,
}: {
  label: string;
  openLabel: string;
  closeLabel: string;
  groups: NavigationGroup[];
  links: NavigationLink[];
  mobileLinks?: NavigationLink[];
  controls: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  function closeOnEscape(event: KeyboardEvent<HTMLElement>) {
    if (open && event.key === "Escape" && event.currentTarget.contains(event.target as Node)) {
      event.preventDefault();
      setOpen(false);
      trigger.current?.focus();
    }
  }

  return (
    <>
      <nav aria-label={label} className="col-start-2 row-start-1 hidden items-center gap-1 xl:flex">
        {[...groups, ...links].map((item) => "links" in item ? (
          <NavigationDropdown key={item.label} group={item} />
        ) : (
          <Link key={item.href} href={item.href} className={desktopLink}>{item.label}</Link>
        ))}
      </nav>

      <button
        ref={trigger}
        type="button"
        aria-controls={menuId}
        aria-expanded={open}
        aria-label={open ? closeLabel : openLabel}
        onClick={() => setOpen(!open)}
        onKeyDown={closeOnEscape}
        className="col-start-3 row-start-1 grid size-11 place-items-center rounded-md hover:bg-background/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring xl:hidden"
      >
        {open ? <X className="size-5" aria-hidden="true" /> : <PanelRight className="size-5" aria-hidden="true" />}
      </button>
      <div
        id={menuId}
        onKeyDown={closeOnEscape}
        className={cn(
          "xl:hidden",
          "max-xl:absolute max-xl:inset-x-0 max-xl:top-full max-xl:max-h-[calc(100dvh-4rem)] max-xl:overflow-y-auto max-xl:overscroll-contain max-xl:border-y max-xl:bg-background max-xl:px-4 max-xl:py-4 max-xl:shadow-lg sm:max-xl:px-8",
          !open && "max-xl:hidden",
        )}
      >
        {open && (
          <nav aria-label={label} className="grid gap-2 sm:grid-cols-2 xl:hidden">
            {groups.map((group) => (
              <div key={group.label}>
                <p className="px-3 pb-1 text-xs font-semibold text-muted-foreground">{group.label}</p>
                <ul>
                  {group.links.map((link) => (
                    <li key={link.href}>
                      <Link href={link.href} className={mobileLink} onClick={() => setOpen(false)}>{link.label}</Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            {[...links, ...mobileLinks].map((link) => <Link key={link.href} href={link.href} className={mobileLink} onClick={() => setOpen(false)}>{link.label}</Link>)}
          </nav>
        )}
        <div className="flex flex-wrap items-center gap-2 max-xl:mt-3 max-xl:border-t max-xl:pt-4 xl:flex-nowrap">
          {controls}
        </div>
      </div>
    </>
  );
}
