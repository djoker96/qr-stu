"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Clock3, Eye, EyeOff, GitBranch, Lock, Share2, X } from "lucide-react";
import { isRedirectUrl } from "@qr/qr-core/route-matching";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import QrDestinations, { localZone } from "@/components/qr-destinations";
import { useOptionalLocale } from "@/lib/intl-client";
import { UtmFields } from "./content-forms";
import { optionError } from "./link-options";
import { parseUtmUrl, TRACKING_FIELDS } from "./utm";
import { DEFAULT_ADVANCED, type WizardAdvanced } from "./wizard-model";
import styles from "./link-tools.module.css";

const tools = {
  utm: { vi: "UTM", en: "UTM", icon: Share2 },
  expiry: { vi: "Hết hạn", en: "Expiration", icon: Clock3 },
  password: { vi: "Mật khẩu", en: "Password", icon: Lock },
  rules: { vi: "Đích đến", en: "Destinations", icon: GitBranch },
};
type Tool = keyof typeof tools;
type Props = {
  url: string;
  advanced: WizardAdvanced;
  onUrl: (url: string) => void;
  onAdvanced: (patch: Partial<WizardAdvanced>) => void;
};

export function LinkTools(props: Props) {
  const vi = useOptionalLocale() === "vi";
  const [open, setOpen] = useState<Tool | null>(null);
  const { url, advanced } = props;
  const parsed = parseUtmUrl(url);
  const active = {
    utm: TRACKING_FIELDS.some(([key]) => parsed?.searchParams.has(key)),
    expiry: !!(advanced.startsAt || advanced.expiryEnabled || advanced.scanLimitEnabled || advanced.fallbackUrl),
    password: advanced.passwordEnabled,
    rules: advanced.rules.length > 0,
  };
  return (
    <div className={`public-qr-tools ${styles.tools}`}>
      {(Object.keys(tools) as Tool[]).map((tool) => {
        const { icon: Icon, vi: label, en } = tools[tool];
        const disabled = !isRedirectUrl(url.trim()) && !active[tool];
        return <button key={tool} type="button" aria-haspopup="dialog" disabled={disabled}
          title={disabled ? (vi ? "Nhập URL website hợp lệ trước" : "Enter a valid website URL first") : undefined}
          aria-pressed={active[tool]} onClick={() => setOpen(tool)}>
          <Icon size={13} aria-hidden="true" />{vi ? label : en}
          {active[tool] && <Check size={13} aria-hidden="true" />}
        </button>;
      })}
      {open && createPortal(<ToolDialog {...props} tool={open} vi={vi} onClose={() => setOpen(null)} />, document.body)}
    </div>
  );
}

function ToolDialog({ tool, vi, url, advanced, onUrl, onAdvanced, onClose }: Props & {
  tool: Tool; vi: boolean; onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [value, setValue] = useState(advanced);
  const [tagged, setTagged] = useState(url.trim());
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState("");
  const Icon = tools[tool].icon;
  const title = {
    utm: vi ? "Trình tạo UTM" : "UTM builder",
    password: vi ? "Bảo vệ bằng mật khẩu" : "Password protection",
    expiry: vi ? "Hết hạn" : "Expiration",
    rules: vi ? "Đích đến" : "Destinations",
  }[tool];

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  function close() {
    // Close while still mounted so the browser restores focus to the opener.
    dialog.current?.close();
    onClose();
  }

  function patch(fields: Partial<WizardAdvanced>) {
    setValue((current) => ({ ...current, ...fields }));
    setError("");
  }

  function clear() {
    if (tool === "password") {
      onAdvanced({ passwordEnabled: false, password: "" });
      close();
    } else if (tool === "utm") {
      const parsed = parseUtmUrl(tagged);
      if (parsed) {
        for (const [key] of TRACKING_FIELDS) parsed.searchParams.delete(key);
        setTagged(parsed.href);
      }
    } else if (tool === "expiry") {
      patch({ startsAt: "", expiryEnabled: false, expiresAt: "", scanLimitEnabled: false, scanLimit: 1000, fallbackUrl: "" });
    } else patch({ rules: [] });
    setError("");
  }

  function apply() {
    if (tool === "utm") {
      if (!isRedirectUrl(tagged) || tagged.length > 2000) {
        setError(vi ? "URL kết quả phải hợp lệ và không quá 2.000 ký tự." : "Use a valid URL of up to 2,000 characters.");
        return;
      }
      onUrl(tagged);
    } else {
      // Restored drafts may need a password. Validate only the fields being saved.
      const { password, rules, startsAt, expiresAt, expiryEnabled, scanLimit, scanLimitEnabled, fallbackUrl } = value;
      const next = tool === "password" ? { passwordEnabled: true, password }
        : tool === "rules" ? { rules }
        : { startsAt, expiresAt, expiryEnabled, scanLimit, scanLimitEnabled, fallbackUrl };
      const problem = optionError({ ...DEFAULT_ADVANCED, ...next }, "url", vi);
      if (problem) { setError(problem); return; }
      onAdvanced(next);
    }
    close();
  }

  return (
    <dialog ref={dialog} className={styles.dialog} aria-labelledby={titleId}
      onCancel={close} onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
      <form noValidate onSubmit={(event) => { event.preventDefault(); apply(); }}>
        <header>
          <Icon size={20} aria-hidden="true" />
          <h2 id={titleId}>{title}</h2>
          <Button type="button" variant="ghost" size="icon" aria-label={vi ? "Đóng" : "Close"} onClick={close}><X /></Button>
        </header>
        <div className={styles.content}>
          {tool === "utm" && <>
            <p>{vi ? "Gắn thông số chiến dịch vào URL mặc định. Kiểm tra đường dẫn trước khi lưu." : "Tag your default URL and check the result before saving."}</p>
            <UtmFields value={tagged} onChange={(next) => { setTagged(next); setError(""); }} modal />
          </>}
          {tool === "expiry" && <div className={styles.schedule}>
            <p>{vi ? "Chọn giờ địa phương. Để trống những giới hạn bạn không cần." : "Use local time. Leave any limits you don’t need blank."} ({localZone().replaceAll("_", " ")})</p>
            <label>{vi ? "Bắt đầu lúc" : "Starts at"}
              <Input type="datetime-local" value={value.startsAt} onChange={({ target }) => patch({ startsAt: target.value })} />
            </label>
            <label>{vi ? "Hết hạn lúc" : "Expires at"}
              <Input type="datetime-local" value={value.expiresAt} onChange={({ target }) => patch({ expiresAt: target.value, expiryEnabled: !!target.value })} />
            </label>
            <label>{vi ? "Số lượt quét tối đa" : "Maximum scans"}
              <Input type="number" min={1} step={1} max={2147483647} placeholder={vi ? "Không giới hạn" : "Unlimited"}
                value={value.scanLimitEnabled ? value.scanLimit : ""}
                onChange={({ target }) => patch({ scanLimitEnabled: !!target.value, scanLimit: Number(target.value) })} />
            </label>
            <label>{vi ? "URL dự phòng" : "Fallback URL"}
              <Input type="url" maxLength={2000} placeholder="https://example.com/" value={value.fallbackUrl}
                onChange={({ target }) => patch({ fallbackUrl: target.value })} />
            </label>
            <p>{vi ? "Khi hết hạn hoặc hết lượt quét, khách sẽ thấy trang thông báo hoặc được chuyển tới URL dự phòng công khai. Lượt quét đồng thời có thể vượt nhẹ giới hạn." : "After expiry or the scan limit, visitors see a notice or the public fallback URL. Concurrent scans can slightly exceed the limit."}</p>
          </div>}
          {tool === "password" && <>
            <p>{vi ? "Khách cần nhập đúng mật khẩu để mở liên kết. Bản nháp không lưu mật khẩu, bạn sẽ cần nhập lại khi xác nhận trong workspace." : "Visitors must enter the password to open the link. Drafts omit passwords. Re-enter it when confirming in your workspace."}</p>
            <div className="relative mt-4">
              <Input aria-label={vi ? "Mật khẩu truy cập" : "Access password"} type={visible ? "text" : "password"} autoComplete="new-password"
                placeholder={vi ? "Mật khẩu truy cập" : "Access password"} className="pr-12" maxLength={200}
                value={value.password} onChange={({ target }) => patch({ password: target.value })} />
              <Button type="button" variant="ghost" size="icon" className="absolute right-1 top-1"
                aria-label={visible ? (vi ? "Ẩn mật khẩu" : "Hide password") : (vi ? "Hiện mật khẩu" : "Show password")}
                onClick={() => setVisible(!visible)}>{visible ? <EyeOff /> : <Eye />}</Button>
            </div>
          </>}
          {tool === "rules" && <QrDestinations vi={vi} defaultUrl={url} rules={value.rules} onChange={(rules) => patch({ rules })} />}
        </div>
        {error && <p className={styles.error} role="alert">{error}</p>}
        <footer>
          {(tool !== "password" || advanced.passwordEnabled) &&
            <Button type="button" variant="ghost" onClick={clear}>{tool === "password" ? (vi ? "Gỡ mật khẩu" : "Remove password") : (vi ? "Xóa tất cả" : "Clear all")}</Button>}
          <Button type="submit" size="lg">{tool === "password" ? (vi ? "Đặt mật khẩu" : "Set password") : (vi ? "Lưu" : "Save")}</Button>
        </footer>
      </form>
    </dialog>
  );
}
