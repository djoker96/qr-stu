"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, QrCode, Megaphone, Link2, Loader2 } from "lucide-react";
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
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<Suggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  useEffect(() => {
    if (!workspaceId) return;
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        inputRef.current?.select();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [workspaceId]);

  const term = query.trim();
  useEffect(() => {
    if (!workspaceId || term.length < MIN_CHARS) {
      setItems([]);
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
        setItems(toSuggestions(workspaceId, data));
        setActive(-1);
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        console.error("Topbar search error:", err);
        setItems([]);
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [workspaceId, term]);

  function go(href: string) {
    setOpen(false);
    router.push(href);
  }

  function submit() {
    if (!term || !workspaceId) return;
    go(searchHref(workspaceId, term));
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      setOpen(false);
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!items.length) return;
      event.preventDefault();
      setOpen(true);
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((prev) => nextActive(prev, step, items.length));
    }
  }

  const showPanel = open && term.length >= MIN_CHARS;

  return (
    <div
      className="relative flex min-w-0 max-w-[380px] flex-1"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          if (active >= 0 && items[active]) go(items[active].href);
          else submit();
        }}
        className="flex h-9 w-full items-center gap-2 overflow-hidden rounded-lg border bg-card px-3 text-[13px] focus-within:ring-1 focus-within:ring-ring"
      >
        <Search className="size-[15px] shrink-0 text-muted-foreground" />
        <input
          ref={inputRef}
          type="search"
          name="search"
          role="combobox"
          aria-expanded={showPanel}
          aria-controls="topbar-search-results"
          aria-activedescendant={active >= 0 && items[active] ? `topbar-search-${active}` : undefined}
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
          onKeyDown={onKeyDown}
          className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed"
        />
        {loading
          ? <Loader2 className="size-3.5 shrink-0 animate-spin text-muted-foreground" />
          : <kbd className="mono rounded border px-1.5 py-px text-[10.5px] text-muted-foreground">⌘K</kbd>}
      </form>

      {showPanel && (
        <div
          id="topbar-search-results"
          role="listbox"
          className="absolute left-0 right-0 top-full z-30 mt-1 max-h-[380px] overflow-y-auto rounded-lg border bg-card p-1 shadow-lg"
        >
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
                  id={`topbar-search-${index}`}
                  role="option"
                  aria-selected={active === index}
                  onMouseEnter={() => setActive(index)}
                  // mousedown: click sau blur sẽ không bắn vì panel đã đóng
                  onMouseDown={(event) => {
                    event.preventDefault();
                    go(item.href);
                  }}
                  className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] ${
                    active === index ? "bg-accent" : ""
                  }`}
                >
                  <Icon className="size-3.5 shrink-0 text-muted-foreground" />
                  <span className="truncate">{item.label}</span>
                  <span className="ml-auto shrink-0 truncate pl-2 text-[11px] text-muted-foreground">{hint}</span>
                </button>
              </div>
            );
          })}
          {!items.length && !loading && (
            <div className="px-2 py-6 text-center text-[13px] text-muted-foreground">{t("noResults")}</div>
          )}
          <button
            type="button"
            onMouseDown={(event) => {
              event.preventDefault();
              submit();
            }}
            className="mt-1 flex w-full items-center gap-2 border-t px-2 py-2 text-left text-[12px] text-muted-foreground hover:text-foreground"
          >
            <Search className="size-3.5 shrink-0" />
            {t("viewAllQr", { term })}
          </button>
        </div>
      )}
    </div>
  );
}
