"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Menu as MenuPrimitive } from "@base-ui/react/menu";
import Link from "next/link";
import Image from "next/image";
import { AppWindow, BookOpen, ChevronDown, ChevronRight, FileText, Globe2, ImageIcon, LayoutTemplate, Link2, PanelRight, Share2, TicketPercent, UserRound, UtensilsCrossed, X } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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

function NavigationPanel({ group }: { group: NavigationGroup }) {
  const [{ active, direction }, setSelection] = useState({ active: 0, direction: 0 });
  const category = group.categories?.[active];
  const rich = Boolean(category || group.cards);
  const linksId = useId();
  const firstLink = useRef<HTMLAnchorElement>(null);
  const selectedRow = useRef<HTMLElement>(null);
  const previousX = useRef<number | null>(null);
  const hoverTimer = useRef<number | undefined>(undefined);

  function cancelHover() {
    window.clearTimeout(hoverTimer.current);
  }

  useEffect(() => cancelHover, []);

  function moveBetweenColumns(event: KeyboardEvent<HTMLElement>) {
    cancelHover();
    if (event.key === "ArrowRight" && event.target === selectedRow.current) {
      event.preventDefault();
      firstLink.current?.focus();
    } else if (event.key === "ArrowLeft" && selectedRow.current) {
      event.preventDefault();
      selectedRow.current.focus();
    }
  }

  return (
    <div className={rich ? styles.megaMenu : "p-1.5"} data-presentation={group.presentation} onKeyDown={moveBetweenColumns}>
      {category && <div className={styles.categories} onMouseLeave={() => { previousX.current = null; }}>
        <span className={styles.highlight} aria-hidden="true" style={{ transform: `translateY(${active * 100}%)` }} />
        {group.categories!.map((item, index) => {
          const Icon = CATEGORY_ICONS[item.icon as keyof typeof CATEGORY_ICONS] ?? Link2;
          function select() {
            if (index !== active) setSelection({ active: index, direction: Math.sign(index - active) });
          }
          return <MenuPrimitive.Item
            key={item.label}
            ref={active === index ? selectedRow : undefined}
            closeOnClick={false}
            className={styles.category}
            aria-controls={linksId}
            aria-current={active === index || undefined}
            onMouseMove={event => {
              cancelHover();
              // Crossing a row on the way to a link should not replace that link.
              const towardsLinks = previousX.current !== null && event.clientX > previousX.current;
              previousX.current = event.clientX;
              if (index !== active && towardsLinks) {
                event.preventBaseUIHandler();
                hoverTimer.current = window.setTimeout(select, 120);
              } else {
                select();
              }
            }}
            onMouseLeave={cancelHover}
            onFocus={select}
            onClick={select}
          >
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
        {category && <div key={category.label} id={linksId} data-direction={direction} role="group" aria-label={category.label} className={styles.results}>
          {category.links.map((link, index) => (
            <MenuPrimitive.LinkItem key={link.label} ref={index === 0 ? firstLink : undefined} href={link.href} closeOnClick className={styles.illustratedLink}>
              <span>{link.label}</span>
              {link.image && <Image src={link.image} alt="" width={64} height={64} />}
            </MenuPrimitive.LinkItem>
          ))}
        </div>}
        {!rich && group.links.map((link) => (
          <MenuPrimitive.LinkItem key={link.label} href={link.href} closeOnClick className="flex min-h-10 items-center rounded-md px-3 py-2 text-sm outline-none data-highlighted:bg-accent data-highlighted:text-accent-foreground">
            {link.label}
          </MenuPrimitive.LinkItem>
        ))}
        {group.moreLink && <MenuPrimitive.LinkItem href={group.moreLink.href} closeOnClick className={styles.moreLink}>↳ {group.moreLink.label}</MenuPrimitive.LinkItem>}
      </div>
      {group.aside && <MenuPrimitive.LinkItem href={group.aside.href} closeOnClick className={styles.aside}>
        {group.aside.image ? <Image src={group.aside.image} alt="" width={196} height={120} /> : <div className={styles.apiCover} aria-hidden="true" />}
        <div><strong>{group.aside.label}</strong><p>{group.aside.body}</p></div>
      </MenuPrimitive.LinkItem>}
    </div>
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
}: {
  label: string;
  openLabel: string;
  closeLabel: string;
  groups: NavigationGroup[];
  links: NavigationLink[];
  mobileLinks?: NavigationLink[];
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const mobileMenu = useRef<HTMLDivElement>(null);
  const desktopNav = useRef<HTMLElement>(null);
  const menuActions = useRef<MenuPrimitive.Root.Actions>(null);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 80rem)");
    function closeOnResize() {
      if (desktop.matches) setOpen(false);
      else menuActions.current?.close();
    }
    desktop.addEventListener("change", closeOnResize);
    return () => desktop.removeEventListener("change", closeOnResize);
  }, []);

  useEffect(() => {
    if (!open) return;
    function dismissOutside(event: Event) {
      const target = event.target as Node;
      if (!trigger.current?.contains(target) && !mobileMenu.current?.contains(target)) setOpen(false);
    }
    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("focusin", dismissOutside);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("focusin", dismissOutside);
    };
  }, [open]);

  function closeOnEscape(event: KeyboardEvent<HTMLElement>) {
    if (open && event.key === "Escape" && event.currentTarget.contains(event.target as Node)) {
      event.preventDefault();
      setOpen(false);
      trigger.current?.focus();
    }
  }

  return (
    <>
      <nav ref={desktopNav} aria-label={label} className={`${styles.desktopNav} col-start-2 row-start-1 hidden items-center gap-1 xl:flex`}>
        <DropdownMenu<NavigationGroup> modal={false} actionsRef={menuActions}>
          {({ payload: group }) => (
            <>
              {groups.map(item => (
                <DropdownMenuTrigger key={item.label} payload={item} className={desktopLink} openOnHover delay={120} closeDelay={150}>
                  {item.label}<ChevronDown className="size-4" aria-hidden="true" />
                </DropdownMenuTrigger>
              ))}
              <DropdownMenuContent
                anchor={desktopNav}
                portalProps={{ role: "navigation", "aria-label": group?.label }}
                align="center"
                sideOffset={8}
                className={styles.popup}
                data-presentation={group?.presentation}
              >
                <MenuPrimitive.Viewport className={styles.viewport}>
                  {group && <NavigationPanel group={group} />}
                </MenuPrimitive.Viewport>
              </DropdownMenuContent>
            </>
          )}
        </DropdownMenu>
        {links.map(item => <Link key={item.href} href={item.href} className={desktopLink}>{item.label}</Link>)}
      </nav>

      <button
        ref={trigger}
        type="button"
        aria-controls={menuId}
        aria-expanded={open}
        aria-label={open ? closeLabel : openLabel}
        onClick={() => {
          if (!open && mobileMenu.current) mobileMenu.current.scrollTop = 0;
          setOpen(!open);
        }}
        onKeyDown={closeOnEscape}
        className={`${styles.toggle} col-start-3 row-start-1 grid size-11 place-items-center rounded-md hover:bg-background/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring xl:hidden`}
      >
        {open ? <X className="size-5" aria-hidden="true" /> : <PanelRight className="size-5" aria-hidden="true" />}
      </button>
      <div
        id={menuId}
        ref={mobileMenu}
        inert={!open}
        onKeyDown={closeOnEscape}
        className={`${styles.mobileMenu} xl:hidden max-xl:absolute max-xl:inset-x-0 max-xl:top-full max-xl:max-h-[calc(100dvh-100%)] max-xl:overflow-y-auto max-xl:overscroll-contain max-xl:border-y max-xl:bg-background max-xl:px-4 max-xl:py-4 max-xl:shadow-lg sm:max-xl:px-8`}
      >
        <nav aria-label={label} className="grid gap-2 sm:grid-cols-2 xl:hidden">
          {groups.map((group) => (
            <div key={group.label}>
              <p className="px-3 pb-1 text-xs font-semibold text-muted-foreground">{group.label}</p>
              <ul>
                {group.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} prefetch={open ? null : false} className={mobileLink} onClick={() => setOpen(false)}>{link.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {[...links, ...mobileLinks].map((link) => <Link key={link.href} href={link.href} prefetch={open ? null : false} className={mobileLink} onClick={() => setOpen(false)}>{link.label}</Link>)}
        </nav>
      </div>
    </>
  );
}
