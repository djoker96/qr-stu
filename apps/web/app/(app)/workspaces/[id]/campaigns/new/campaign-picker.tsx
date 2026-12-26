import { useEffect, useRef, useState } from "react";
import { Check, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useOptionalLocale } from "@/lib/intl-client";
import { dashboardText } from "@/lib/dashboard-copy";
import styles from "../campaigns.module.css";

export interface Choice { id: string; name: string; campaignId?: string | null }

interface Props {
  workspaceId: string;
  kind: "qr" | "members";
  selected: Choice[];
  onChange: (items: Choice[]) => void;
}

export function CampaignPicker({ workspaceId, kind, selected, onChange }: Props) {
  const locale = useOptionalLocale();
  const tx = (value: string) => dashboardText(locale, value);
  const qr = kind === "qr";
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [items, setItems] = useState<Choice[]>([]);
  const [status, setStatus] = useState<"loading" | "failed" | "ready">("loading");
  const [retry, setRetry] = useState(0);
  const search = qr ? query : "";

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const params = qr ? `?search=${encodeURIComponent(search.trim())}&page=${page}` : "";
        const res = await fetch(`/api/workspaces/${workspaceId}/${kind}${params}`, { signal: controller.signal });
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (controller.signal.aborted) return;
        setItems(qr ? data.items : data.members.map((m: { userId: string; email: string }) => ({
          id: m.userId, name: m.email,
        })));
        setPages(qr ? Math.ceil(data.total / data.pageSize) : 1);
        setStatus("ready");
      } catch {
        if (!controller.signal.aborted) setStatus("failed");
      }
    }, search ? 250 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [open, workspaceId, kind, qr, search, page, retry]);

  function toggle(item: Choice) {
    onChange(selected.some(s => s.id === item.id)
      ? selected.filter(s => s.id !== item.id)
      : [...selected, item]);
  }

  const results = qr ? items : items.filter(m => m.name.toLowerCase().includes(query.trim().toLowerCase()));
  const title = tx(qr ? "Gắn mã QR" : "Phụ trách");
  const placeholder = tx(qr ? "Tìm theo tên mã QR…" : "Email");
  return (
    <section className="flex flex-col gap-3 rounded-xl border bg-card p-5">
      <h2 className="text-[13px] font-semibold uppercase tracking-wider text-muted-foreground">
        {title} · {selected.length}
      </h2>
      {selected.length > 0 && <div className="flex flex-wrap gap-2">
        {selected.map((item, index) => (
          <button key={item.id} type="button" aria-label={tx("Xóa") + " " + item.name}
            className="flex max-w-full items-center gap-2 rounded-full border border-primary/30 bg-primary/5 px-3 py-1.5 text-sm hover:bg-accent"
            onClick={() => { toggle(item); trigger.current?.focus(); }}>
            <span className="truncate">{item.name}</span>
            {!qr && index === 0 && <span className="shrink-0 text-xs text-primary-contrast">{tx("(chính)")}</span>}
            <X className="size-4 shrink-0" />
          </button>
        ))}
      </div>}
      <Button ref={trigger} type="button" variant="outline" className="self-start" aria-haspopup="dialog"
        onClick={() => {
          setQuery(""); setPage(1); setStatus("loading"); setOpen(true);
          dialog.current?.showModal();
        }}>
        <Plus />{tx(qr ? "Thêm QR" : "Thêm thành viên")}
      </Button>
      <dialog ref={dialog} className={styles.dialog} aria-label={title}
        onClose={() => { setOpen(false); trigger.current?.focus(); }}
        onClick={e => { if (e.target === e.currentTarget) dialog.current?.close(); }}>
        <div className="flex max-h-[85dvh] flex-col gap-3 p-4">
          <h3 className="font-semibold">{title} · {selected.length}</h3>
          <Input type="search" className="shrink-0" aria-label={placeholder} placeholder={placeholder}
            value={query} onChange={e => {
              if (qr && query !== e.target.value) { setStatus("loading"); setPage(1); }
              setQuery(e.target.value);
            }} />
          <div key={page} className="h-[40dvh] max-h-80 overflow-y-auto overscroll-contain text-sm">
            {status === "loading" ? <p role="status">{tx("Đang tải...")}</p>
              : status === "failed" ? <div role="alert">
                <p>{tx("Không thể kết nối. Vui lòng thử lại.")}</p>
                <Button type="button" variant="outline" onClick={() => {
                  setStatus("loading"); setRetry(r => r + 1);
                }}>{tx("Thử lại")}</Button>
              </div>
              : !results.length ? <p role="status">{tx("Không có kết quả phù hợp.")}</p>
              : results.map(item => {
                const checked = selected.some(s => s.id === item.id);
                return (
                  <button key={item.id} type="button" disabled={!!item.campaignId} aria-pressed={checked}
                    className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2 py-2 text-left hover:bg-accent focus-visible:outline-offset-[-2px] disabled:opacity-60 aria-pressed:bg-primary/10"
                    onClick={() => toggle(item)}>
                    <span className="min-w-0 flex-1 wrap-anywhere">{item.name}</span>
                    {item.campaignId ? <span className="text-xs">{tx("Đã có chiến dịch")}</span>
                      : <span className={checked ? "rounded-full bg-primary p-1 text-primary-foreground" : "size-5 rounded-full border"}>
                        {checked && <Check className="size-3" />}
                      </span>}
                  </button>
                );
              })}
          </div>
          {status === "ready" && pages > 1 && <div className="flex items-center justify-between text-sm">
            <Button type="button" variant="outline" disabled={page === 1}
              onClick={() => { setStatus("loading"); setPage(page - 1); }}>{tx("Trang trước")}</Button>
            <span>{page} / {pages}</span>
            <Button type="button" variant="outline" disabled={page === pages}
              onClick={() => { setStatus("loading"); setPage(page + 1); }}>{tx("Trang sau")}</Button>
          </div>}
          <Button type="button" onClick={() => dialog.current?.close()}>{tx("Đóng")}</Button>
        </div>
      </dialog>
    </section>
  );
}
