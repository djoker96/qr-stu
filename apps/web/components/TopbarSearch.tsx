"use client";

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useRouter } from "next/navigation";
import { ArrowLeft, Search, QrCode, Megaphone, Link2, Loader2 } from "lucide-react";
import styles from "./AppTopbar.module.css";
import { useOptionalTranslations } from "@/lib/intl-client";

export function searchHref(workspaceId: string, query: string) {
  return `/workspaces/${workspaceId}/qr?search=${encodeURIComponent(query)}`;
}

export interface SearchResponse {
  qr: { id: string; name: string; type: string }[];
  campaigns: { id: string; name: string; status: string }[];
  links: { id: string; name: string; slug: string | null; url: string }[];
}

export interface Suggestion {
  key: string;
  kind: "qr" | "campaign" | "link";
  label: string;
  hint: string;
  href: string;
}

const KIND_ICON = { qr: QrCode, campaign: Megaphone, link: Link2 };
const CAMPAIGN_STATUS: Record<string, string> = { draft: "Nháp", active: "Đang chạy", ended: "Đã kết thúc" };

// Gộp 3 nhóm kết quả thành 1 danh sách phẳng để điều hướng bằng bàn phím theo index.
export function toSuggestions(workspaceId: string, data: SearchResponse): Suggestion[] {
  return [
    ...data.qr.map((r) => ({
      key: `qr:${r.id}`,
      kind: "qr" as const,
      label: r.name,
      hint: r.type === "dynamic" ? "Dynamic" : "Static",
      href: `/workspaces/${workspaceId}/qr/${r.id}`,
    })),
    ...data.campaigns.map((r) => ({
      key: `campaign:${r.id}`,
      kind: "campaign" as const,
      label: r.name,
      hint: CAMPAIGN_STATUS[r.status] ?? r.status,
      href: `/workspaces/${workspaceId}/campaigns/${r.id}`,
    })),
    ...data.links.map((r) => ({
      key: `link:${r.id}`,
      kind: "link" as const,
      label: r.slug ? `/${r.slug}` : r.name,
      hint: r.url,
      href: `/workspaces/${workspaceId}/qr/${r.id}`,
    })),
  ];
}

const MIN_CHARS = 2;
const optionId = (index: number) => `topbar-search-${index}`;

// Di chuyển highlight, quay vòng 2 đầu. prev = -1 nghĩa là chưa chọn gì.
export function nextActive(prev: number, step: 1 | -1, count: number) {
  if (count === 0) return -1;
  const next = prev + step;
  if (next < 0) return count - 1;
  if (next >= count) return 0;
  return next;
}

export default function TopbarSearch({ workspaceId }: { workspaceId: string | null }) {
  const t = useOptionalTranslations("App");
  const common = useOptionalTranslations("Common");
  const router = useRouter();
  const trigger = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<Suggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  // Show the mobile field before focusing it, during the same user gesture.
  function activate() {
    flushSync(() => setOpen(true));
    inputRef.current?.focus();
    inputRef.current?.select();
  }

  function closePanel() {
    setActive(-1);
    setOpen(false);
  }

  function dismiss() {
    inputRef.current?.focus();
    flushSync(closePanel);
    trigger.current?.focus();
  }

  useEffect(() => {
    if (!workspaceId) return;
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        activate();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [workspaceId]);

  const term = query.trim();
  const showPanel = open && term.length >= MIN_CHARS;
  // Escape hides the list. Keep the same results for the next arrow key.
  useEffect(() => {
    setItems([]);
    setActive(-1);
    if (!workspaceId || term.length < MIN_CHARS) {
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/workspaces/${workspaceId}/search?q=${encodeURIComponent(term)}`,
          { signal: controller.signal },
        );
        if (!res.ok) throw new Error(`search failed: ${res.status}`);
        const data = (await res.json()) as SearchResponse;
        if (!controller.signal.aborted) setItems(toSuggestions(workspaceId, data));
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        console.error("Topbar search error:", err);
        setItems([]);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [workspaceId, term]);

  function go(href: string) {
    closePanel();
    router.push(href);
  }

  function submit() {
    if (!term || !workspaceId) return;
    go(searchHref(workspaceId, term));
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (term.length < MIN_CHARS) return;
      event.preventDefault();
      if (!open) flushSync(() => setOpen(true));
      if (!items.length) return;
      const step = event.key === "ArrowDown" ? 1 : -1;
      const next = nextActive(active, step, items.length);
      setActive(next);
      document.getElementById(optionId(next))?.scrollIntoView({ block: "nearest", behavior: "instant" });
    }
  }

  return (
    <div
      className={styles.search}
      data-open={open || undefined}
      onKeyDown={event => {
        if (event.key === "Escape" && open && !event.nativeEvent.isComposing) {
          event.preventDefault();
          dismiss();
        }
      }}
      onBlur={(event) => {
        if (!trigger.current?.contains(event.target) && !event.currentTarget.contains(event.relatedTarget as Node | null)) closePanel();
      }}
    >
      <button
        ref={trigger}
        type="button"
        aria-label={t("searchAria")}
        disabled={!workspaceId}
        onClick={activate}
        className="grid size-10 place-items-center rounded-lg border bg-card text-muted-foreground hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 md:hidden"
      >
        <Search className="size-4" />
      </button>
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          if (active >= 0 && items[active]) go(items[active].href);
          else submit();
        }}
        className="flex h-9 w-full items-center gap-2 overflow-hidden rounded-lg border bg-card px-3 text-[13px] focus-within:ring-1 focus-within:ring-ring max-md:h-11 max-md:gap-1 max-md:pl-0"
      >
        <button
          type="button"
          aria-label={common("close")}
          className="grid size-10 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-muted md:hidden"
          onMouseDown={event => event.preventDefault()}
          onClick={dismiss}
        >
          <ArrowLeft className="size-5" />
        </button>
        <Search className="hidden size-[15px] shrink-0 text-muted-foreground md:block" />
        <input
          ref={inputRef}
          type="search"
          name="search"
          role="combobox"
          aria-expanded={showPanel}
          aria-controls={showPanel ? "topbar-search-results" : undefined}
          aria-autocomplete="list"
          aria-activedescendant={showPanel && active >= 0 && items[active] ? optionId(active) : undefined}
          autoComplete="off"
          disabled={!workspaceId}
          aria-label={t("searchAria")}
          placeholder={t("searchPlaceholder")}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onKeyDown={onKeyDown}
          className="min-w-0 flex-1 bg-transparent outline-none max-md:text-base placeholder:text-muted-foreground disabled:cursor-not-allowed"
        />
        {showPanel && loading
          ? <Loader2 className="size-4 shrink-0 text-muted-foreground motion-safe:animate-spin" />
          : <kbd className="mono rounded border px-1.5 py-px text-[10.5px] text-muted-foreground max-md:hidden">⌘K</kbd>}
      </form>

      {showPanel && (
        <div className={styles.results}>
          <div id="topbar-search-results" role="listbox" aria-label={t("searchAria")} aria-busy={loading}>
            {items.map((item, index) => {
              const Icon = KIND_ICON[item.kind];
              const kindLabel = item.kind === "qr" ? t("navQr") : item.kind === "campaign" ? t("navCampaigns") : "Link";
              const hint = item.hint === "Nháp" ? t("draft") : item.hint === "Đang chạy" ? t("active") : item.hint === "Đã kết thúc" ? t("ended") : item.hint;
              return (
                <div key={item.key}>
                  {item.kind !== items[index - 1]?.kind && (
                    <div className="px-2 pb-1 pt-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                      {kindLabel}
                    </div>
                  )}
                  <button
                    type="button"
                    id={optionId(index)}
                    role="option"
                    aria-selected={active === index}
                    tabIndex={-1}
                    onMouseMove={() => setActive(index)}
                    onMouseDown={event => event.preventDefault()}
                    onClick={() => go(item.href)}
                    className={`flex min-h-10 w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] max-md:min-h-11 ${
                      active === index ? "bg-accent" : ""
                    }`}
                  >
                    <Icon className="size-3.5 shrink-0 text-muted-foreground" />
                    <span className="truncate">{item.label}</span>
                    <span className="ml-auto max-w-[42%] shrink-0 truncate pl-2 text-[11px] text-muted-foreground">{hint}</span>
                  </button>
                </div>
              );
            })}
          </div>
          {!items.length && (
            <div role="status" className="px-2 py-5 text-center text-[13px] text-muted-foreground">
              {loading ? common("loading") : t("noResults")}
            </div>
          )}
          <button
            type="button"
            onMouseDown={event => event.preventDefault()}
            onClick={submit}
            className="mt-1 flex min-h-11 w-full items-center gap-2 border-t px-2 py-2 text-left text-xs text-muted-foreground [overflow-wrap:anywhere] hover:text-foreground"
          >
            <Search className="size-3.5 shrink-0" />
            {t("viewAllQr", { term })}
          </button>
        </div>
      )}
    </div>
  );
}
