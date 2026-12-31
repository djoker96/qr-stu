"use client";

import { useId, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, Clock3, Plus, Route, Trash2 } from "lucide-react";
import type { CachedRule } from "@qr/qr-core";
import { evaluateRules, isRedirectUrl, isRule, MAX_REDIRECT_RULES } from "@qr/qr-core/route-matching";
import { billingCountryOptions } from "@/lib/billing-country";
import styles from "./qr-destinations.module.css";

type Conditions = CachedRule["conditions"];

interface Props {
  rules: CachedRule[];
  onChange: (rules: CachedRule[]) => void;
  defaultUrl: string;
  vi: boolean;
}

export function localZone() {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return zone === "Asia/Saigon" ? "Asia/Ho_Chi_Minh" : zone;
}

export function TimeWindow({ time, onChange, vi, standalone = false }: {
  time?: Conditions["time"];
  onChange: (time?: Conditions["time"]) => void;
  vi: boolean;
  standalone?: boolean;
}) {
  const controls = <>
    <button type="button" className={styles.time} aria-pressed={!!time} onClick={() =>
      onChange(time ? undefined : { start: "09:00", end: "18:00", timeZone: localZone() })
    }><Clock3 size={15} />{vi ? "Khung giờ" : "Time window"}</button>
    {time && <>
      <label>{vi ? "Từ" : "From"}
        <input type="time" value={time.start} onChange={({ target }) => onChange({ ...time, start: target.value })} />
      </label>
      <label>{vi ? "Đến" : "To"}
        <input type="time" value={time.end} onChange={({ target }) => onChange({ ...time, end: target.value })} />
      </label>
      <label className={styles.zone}>{vi ? "Múi giờ" : "Time zone"}
        <select value={time.timeZone} onChange={({ target }) => onChange({ ...time, timeZone: target.value })}>
          {Array.from(new Set([time.timeZone, "UTC", "Asia/Ho_Chi_Minh", ...Intl.supportedValuesOf("timeZone")])).map((zone) =>
            <option key={zone} value={zone}>{zone.replaceAll("_", " ")}</option>)}
        </select>
      </label>
      {(!time.start || !time.end || time.start === time.end) && <p className={styles.warning}>
        {vi ? "Chọn hai mốc giờ khác nhau." : "Choose different start and end times."}
      </p>}
    </>}
  </>;
  return standalone ? <div className={`${styles.editor} ${styles.body} ${styles.grid}`}>{controls}</div> : controls;
}

function mergeConditions(conditions: Conditions, patch: Conditions): Conditions {
  const next = { ...conditions, ...patch };
  for (const key of Object.keys(next) as (keyof Conditions)[]) {
    if (next[key] === undefined) delete next[key];
  }
  return next;
}

function VisitorFields({ value, onChange, vi, simulation = false }: {
  value: Conditions;
  onChange: (patch: Conditions) => void;
  vi: boolean;
  simulation?: boolean;
}) {
  const countries = useMemo(() => billingCountryOptions(vi ? "vi" : "en"), [vi]);
  const languagesId = useId();
  const empty = simulation ? (vi ? "Chưa rõ" : "Unknown") : (vi ? "Tất cả" : "Any");
  return <div className={styles.grid}>
    <label>{vi ? "Thiết bị" : "Device"}
      <select value={value.devices?.[0] ?? ""} onChange={({ target }) => onChange({
        devices: target.value === "mobile" || target.value === "desktop" ? [target.value] : undefined,
      })}>
        <option value="">{empty}</option>
        <option value="mobile">{vi ? "Di động" : "Mobile"}</option>
        <option value="desktop">{vi ? "Máy tính" : "Desktop"}</option>
      </select>
    </label>
    <label>{vi ? "Quốc gia" : "Country"}
      <select value={value.countries?.[0] ?? ""} onChange={({ target }) => onChange({ countries: target.value ? [target.value] : undefined })}>
        <option value="">{empty}</option>
        {countries.map(({ code, name }) => <option key={code} value={code}>{name}</option>)}
      </select>
    </label>
    <label>{vi ? "Ngôn ngữ" : "Language"}
      <input type="text" list={languagesId} maxLength={3} placeholder={vi ? "VD. vi" : "e.g. en"} pattern="[a-z]{2,3}"
        autoCapitalize="none" autoComplete="off" value={value.languages?.[0] ?? ""}
        onChange={({ target }) => onChange({ languages: target.value ? [target.value.toLowerCase()] : undefined })} />
      <datalist id={languagesId}>
        {["vi", "en", "fr", "de", "es", "ja", "ko", "zh", "th"].map((code) => <option key={code} value={code} />)}
      </datalist>
      {value.languages?.[0] && !/^[a-z]{2,3}$/.test(value.languages[0]) &&
        <small className={styles.warning}>{vi ? "Nhập 2 hoặc 3 chữ cái." : "Enter 2 or 3 letters."}</small>}
    </label>
    <label>{vi ? "Hệ điều hành" : "Operating system"}
      <select value={value.os?.[0] ?? ""} onChange={({ target }) => onChange({ os: target.value ? [target.value] : undefined })}>
        <option value="">{empty}</option>
        {["Android", "iOS", "Windows", "macOS", "Linux"].map((os) => <option key={os} value={os}>{os}</option>)}
      </select>
    </label>
    <label>{vi ? "Trình duyệt" : "Browser"}
      <select value={value.browsers?.[0] ?? ""} onChange={({ target }) => onChange({ browsers: target.value ? [target.value] : undefined })}>
        <option value="">{empty}</option>
        {["Chrome", "Safari", "Firefox", "Edge"].map((browser) => <option key={browser} value={browser}>{browser}</option>)}
      </select>
    </label>
    {!simulation && <TimeWindow time={value.time} vi={vi} onChange={(time) => onChange({ time })} />}
  </div>;
}

function Simulator({ rules, defaultUrl, vi }: Omit<Props, "onChange">) {
  const [visitor, setVisitor] = useState<Conditions>({ devices: ["mobile"] });
  const [date, setDate] = useState("");
  const matched = evaluateRules(rules, {
    country: visitor.countries?.[0], device: visitor.devices?.[0], os: visitor.os?.[0],
    language: visitor.languages?.[0], browser: visitor.browsers?.[0], now: date ? new Date(date) : undefined,
  });
  return <div className={styles.body} role="group" aria-label={vi ? "Mô phỏng lượt quét" : "Simulate scan"}>
    <strong>{vi ? "Thông tin người quét thử" : "Test visitor"}</strong>
    <VisitorFields value={visitor} vi={vi} simulation onChange={(patch) => setVisitor(mergeConditions(visitor, patch))} />
    {rules.some(({ conditions }) => conditions.time) && <label>
      {vi ? "Giờ quét" : "Scan time"} ({localZone().replaceAll("_", " ")})
      <input type="datetime-local" value={date} onChange={({ target }) => setDate(target.value)} />
      <small>{vi ? "Để trống để dùng thời điểm hiện tại." : "Leave blank to use the current time."}</small>
    </label>}
    <output className={styles.result} aria-live="polite">
      <strong>{matched === null ? (vi ? "Đích mặc định" : "Default destination") : (vi ? "Đích theo quy tắc" : "Rule destination")}</strong>
      {(matched ?? defaultUrl) || (vi ? "Chưa nhập URL" : "URL required")}
    </output>
  </div>;
}

export default function QrDestinations({ rules, onChange, defaultUrl, vi }: Props) {
  const [expanded, setExpanded] = useState(0);
  const [simulate, setSimulate] = useState(false);
  const focusNewRule = useRef(false);
  const incomplete = rules.findIndex((rule) => !isRule(rule));

  function move(index: number, to: number) {
    const next = [...rules];
    next.splice(to, 0, ...next.splice(index, 1));
    onChange(next);
    setExpanded(to);
  }

  return <div className={styles.editor} data-testid="qr-destinations">
    <p>{vi
      ? "Chọn quy tắc đầu tiên khớp mọi điều kiện. Nếu không có quy tắc nào khớp, mở URL mặc định."
      : "Use the first rule that meets all its conditions. Otherwise, open the default URL."}</p>
    <div className={styles.defaultUrl}><strong>{vi ? "URL mặc định" : "Default URL"}</strong>
      {defaultUrl || (vi ? "Nhập URL phía trên" : "Enter the URL above")}
    </div>
    {rules.map(({ destination, conditions }, index) => {
      const label = (vi ? "Quy tắc " : "Rule ") + (index + 1);
      const open = index === expanded;
      const update = (patch: Partial<CachedRule>) => onChange(rules.map((rule, i) => i === index ? { ...rule, ...patch } : rule));
      return <div className={styles.card} key={index} role="group" aria-label={label}>
        <div className={styles.header}>
          <button className={styles.toggle} type="button" aria-expanded={open} onClick={() => setExpanded(open ? -1 : index)}>
            <ChevronDown size={16} /><strong>{label}</strong>
            {!open && <span>{destination || (vi ? "Chưa nhập URL" : "URL required")}</span>}
          </button>
          <button type="button" aria-label={vi ? `Đưa quy tắc ${index + 1} lên` : `Move rule ${index + 1} up`} disabled={!index} onClick={() => move(index, index - 1)}><ArrowUp size={16} /></button>
          <button type="button" aria-label={vi ? `Đưa quy tắc ${index + 1} xuống` : `Move rule ${index + 1} down`} disabled={index === rules.length - 1} onClick={() => move(index, index + 1)}><ArrowDown size={16} /></button>
          <button type="button" aria-label={vi ? `Xóa quy tắc ${index + 1}` : `Delete rule ${index + 1}`} onClick={() => {
            onChange(rules.filter((_, i) => i !== index));
            setExpanded(Math.min(index, rules.length - 2));
          }}><Trash2 size={15} /></button>
        </div>
        {open && <div className={styles.body}>
          <label>{vi ? "URL đích" : "Destination URL"}
            <input type="url" value={destination} placeholder="https://example.com/" maxLength={2000}
              ref={(input) => {
                if (input && focusNewRule.current) {
                  focusNewRule.current = false;
                  input.focus();
                }
              }}
              onChange={({ target }) => update({ destination: target.value })} />
            {destination && !isRedirectUrl(destination) &&
              <small className={styles.warning}>{vi ? "Nhập URL HTTP hoặc HTTPS hợp lệ." : "Enter a valid HTTP or HTTPS URL."}</small>}
          </label>
          <VisitorFields value={conditions} vi={vi} onChange={(patch) => update({ conditions: mergeConditions(conditions, patch) })} />
          {!Object.values(conditions).some((item) => Array.isArray(item) ? item.length : item) &&
            <p className={styles.warning}>{vi ? "Chọn ít nhất một điều kiện." : "Select at least one condition."}</p>}
        </div>}
      </div>;
    })}
    <div className={styles.actions}>
      {rules.length < MAX_REDIRECT_RULES ? <button type="button" onClick={() => {
        focusNewRule.current = true;
        onChange([...rules, { conditions: { devices: ["mobile"] }, destination: "" }]);
        setExpanded(rules.length);
      }}><Plus size={16} />{vi ? "Thêm quy tắc" : "Add rule"}</button> : <strong>{rules.length}/{MAX_REDIRECT_RULES}</strong>}
      {rules.length > 0 && <button type="button" aria-expanded={simulate} onClick={() => setSimulate(!simulate)}>
        <Route size={16} />{vi ? "Mô phỏng lượt quét" : "Simulate scan"}
      </button>}
    </div>
    {simulate && rules.length > 0 && (incomplete === -1
      ? <Simulator rules={rules} defaultUrl={defaultUrl} vi={vi} />
      : <p className={styles.warning} role="status">{vi ? `Hoàn tất quy tắc ${incomplete + 1} để mô phỏng.` : `Complete rule ${incomplete + 1} to simulate a scan.`}</p>)}
  </div>;
}
