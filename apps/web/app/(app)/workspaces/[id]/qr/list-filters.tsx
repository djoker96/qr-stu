"use client";

import { useRef, useState, type ReactNode } from "react";
import { Popover } from "@base-ui/react/popover";
import { ArrowDownNarrowWide, Calendar, CircleDot, Folder, Megaphone, Shapes, Tag, X, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useOptionalLocale } from "@/lib/intl-client";
import { dashboardText } from "@/lib/dashboard-copy";
import { cn } from "@/lib/utils";
import styles from "./list.module.css";

type Choice = { value: string; label: string };
type Target = { id: string; name: string };

export interface ListQuery {
  search: string;
  status: string;
  campaignId: string;
  folderId: string;
  type: string;
  tag: string;
  dateFrom: string;
  dateTo: string;
  sort: string;
  order: string;
  page: string;
}

type Apply = (changes: Partial<ListQuery>) => void;

export function FormPanel({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Popover.Portal>
      <Popover.Positioner sideOffset={6} className="z-50">
        <Popover.Popup
          aria-label={label}
          initialFocus={() => true}
          className={cn(styles.popup, "max-h-(--available-height) w-72 max-w-(--available-width) origin-(--transform-origin) overflow-y-auto rounded-xl border bg-popover p-3 text-popover-foreground shadow-lg outline-none")}
        >
          {children}
        </Popover.Popup>
      </Popover.Positioner>
    </Popover.Portal>
  );
}

function ClearFilter({ label, onClear }: { label: string; onClear: () => void }) {
  const locale = useOptionalLocale();
  return (
    <button
      type="button"
      aria-label={dashboardText(locale, "Bỏ lọc {filter}", { filter: label })}
      className={styles.remove}
      onClick={onClear}
    >
      <X className="size-3.5" />
    </button>
  );
}

function ChoiceFilter({
  icon: Icon, label, value, options, empty, onChange, sort = false,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  options: Choice[];
  empty?: string;
  onChange: (value: string) => void;
  sort?: boolean;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const active = !!value && !sort;
  const selected = options.find(option => option.value === value)?.label ?? label;
  return (
    <div className={cn(styles.chip, sort && styles.sort)} data-active={active || undefined}>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger
          ref={trigger}
          className={styles.trigger}
          aria-label={active ? `${label} · ${selected}` : undefined}
          title={active ? `${label} · ${selected}` : undefined}
        >
          <Icon className="size-3.5 shrink-0" />
          <span key={value} className="truncate">{active || sort ? selected : label}</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent align={sort ? "end" : "start"} className={styles.popup}>
          <DropdownMenuRadioGroup value={value} onValueChange={onChange}>
            {options.map(option => (
              <DropdownMenuRadioItem
                key={option.value}
                value={option.value}
                closeOnClick
                className="min-h-9 pl-3 text-[13px] data-checked:bg-primary/10 data-checked:text-primary-contrast max-md:min-h-11"
              >
                <span className="truncate">{option.label}</span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
          {empty && <p className="px-3 py-2 text-xs text-muted-foreground">{empty}</p>}
        </DropdownMenuContent>
      </DropdownMenu>
      {active && <ClearFilter label={label} onClear={() => { trigger.current?.focus(); onChange(""); }} />}
    </div>
  );
}

function DateFilter({ dateFrom, dateTo, apply }: Pick<ListQuery, "dateFrom" | "dateTo"> & { apply: Apply }) {
  const [open, setOpen] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const locale = useOptionalLocale();
  const tx = (message: string) => dashboardText(locale, message);
  const label = tx("Khoảng ngày");
  const format = (date: string) => {
    const day = new Date(`${date}T00:00:00Z`);
    return Number.isNaN(+day) ? "…" : day.toLocaleDateString(locale, { timeZone: "UTC", day: "2-digit", month: "2-digit", year: "2-digit" });
  };
  const range = dateFrom || dateTo ? `${format(dateFrom)} – ${format(dateTo)}` : "";
  function clear() {
    setOpen(false);
    trigger.current?.focus();
    apply({ dateFrom: "", dateTo: "" });
  }
  return (
    <div className={styles.chip} data-active={!!range || undefined}>
      <Popover.Root open={open} onOpenChange={next => { setOpen(next); setInvalid(false); }}>
        <Popover.Trigger ref={trigger} className={styles.trigger} aria-label={range ? `${label} · ${range}` : label}>
          <Calendar className="size-3.5 shrink-0" />
          <span key={range} className="truncate">{range || label}</span>
        </Popover.Trigger>
        <FormPanel label={label}>
          <form
            className="grid gap-3"
            onChange={() => setInvalid(false)}
            onSubmit={event => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              const from = String(data.get("dateFrom") ?? "");
              const to = String(data.get("dateTo") ?? "");
              if (from && to && from > to) return setInvalid(true);
              setOpen(false);
              apply({ dateFrom: from, dateTo: to });
            }}
          >
            {(["dateFrom", "dateTo"] as const).map(field => (
              <label key={field} className="grid gap-1.5 text-xs font-medium">
                {tx(field === "dateFrom" ? "Từ ngày" : "Đến ngày")}
                <input type="date" name={field} defaultValue={field === "dateFrom" ? dateFrom : dateTo}
                  aria-invalid={invalid} className="h-10 min-w-0 rounded-lg border bg-background px-2 text-base sm:text-sm" />
              </label>
            ))}
            {invalid && <div role="alert" className="text-xs text-destructive">{tx("Khoảng ngày không hợp lệ")}</div>}
            <div className="flex gap-2">
              <Button type="submit" className="h-10 flex-1">{tx("Áp dụng")}</Button>
              <Button type="button" variant="outline" className="h-10" onClick={clear}>{tx("Xoá")}</Button>
            </div>
          </form>
        </FormPanel>
      </Popover.Root>
      {range && <ClearFilter label={label} onClear={clear} />}
    </div>
  );
}

export function QrFilters({ query, apply, campaigns, folders, tags }: {
  query: ListQuery;
  apply: Apply;
  campaigns: Target[];
  folders: Target[];
  tags: string[];
}) {
  const locale = useOptionalLocale();
  const tx = (message: string) => dashboardText(locale, message);
  const all = { value: "", label: tx("Tất cả") };
  const targetOptions = (targets: Target[], none: string) => [
    all, { value: "none", label: tx(none) }, ...targets.map(({ id, name }) => ({ value: id, label: name })),
  ];
  return (
    <div className={styles.filters}>
      <ChoiceFilter icon={CircleDot} label={tx("Trạng thái")} value={query.status} onChange={status => apply({ status })}
        options={[all, { value: "active", label: tx("Đang chạy") }, { value: "paused", label: tx("Tạm dừng") },
          { value: "expired", label: tx("Hết hạn") }, { value: "draft", label: tx("Nháp") }, { value: "archived", label: tx("Lưu trữ") }]} />
      <ChoiceFilter icon={Megaphone} label={tx("Chiến dịch")} value={query.campaignId}
        options={targetOptions(campaigns, "Không có chiến dịch")} onChange={campaignId => apply({ campaignId })} />
      <ChoiceFilter icon={Folder} label={tx("Thư mục")} value={query.folderId}
        options={targetOptions(folders, "Không có thư mục")} onChange={folderId => apply({ folderId })}
        empty={folders.length === 0 ? tx("Chưa có thư mục") : undefined} />
      <ChoiceFilter icon={Shapes} label={tx("Loại")} value={query.type} onChange={type => apply({ type })}
        options={[all, { value: "dynamic", label: tx("Dynamic") }, { value: "static", label: tx("Static") }]} />
      <ChoiceFilter icon={Tag} label={tx("Tags")} value={query.tag} onChange={tag => apply({ tag })}
        options={[all, ...tags.map(tag => ({ value: tag, label: tag }))]}
        empty={tags.length === 0 ? tx("Chưa có tag nào") : undefined} />
      <DateFilter dateFrom={query.dateFrom} dateTo={query.dateTo} apply={apply} />
    </div>
  );
}

const sorts = [
  ["createdAt", "desc", "Mới nhất"], ["createdAt", "asc", "Cũ nhất"],
  ["name", "asc", "Tên A→Z"], ["name", "desc", "Tên Z→A"],
  ["expiresAt", "asc", "Hết hạn sớm nhất"],
  ["scanCount", "desc", "Nhiều lượt quét nhất"], ["scanCount", "asc", "Ít lượt quét nhất"],
] as const;

export function QrSort({ query, apply }: { query: ListQuery; apply: Apply }) {
  const locale = useOptionalLocale();
  return (
    <ChoiceFilter sort icon={ArrowDownNarrowWide} label={dashboardText(locale, "Mới nhất")}
      value={`${query.sort}-${query.order}`}
      options={sorts.map(([sort, order, label]) => ({ value: `${sort}-${order}`, label: dashboardText(locale, label) }))}
      onChange={value => {
        const [sort, order] = value.split("-");
        apply({ sort, order });
      }} />
  );
}
