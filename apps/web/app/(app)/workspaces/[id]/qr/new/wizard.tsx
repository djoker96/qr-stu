"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Coffee,
  Download,
  Link2,
  Type,
  Phone,
  Mail,
  Wifi,
  Contact,
  Smartphone,
  File,
  Calendar,
  Share2,
  ClipboardList,
  LayoutTemplate,
  Eye,
  ShieldCheck,
  Upload,
  LayoutGrid,
  Save,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

/* ─── types ─── */
type Step = 1 | 2 | 3;
type PatternIdx = 0 | 1 | 2 | 3;

interface WizardState {
  step: Step;
  type: string;
  name: string;
  url: string;
  folder: string;
  folderId: string;
  tags: string;
  expiry: boolean;
  expiryDate: string;
  password: boolean;
  passwordValue: string;
  limit: boolean;
  scanLimit: number;
  fg: string;
  bg: string;
  pattern: PatternIdx;
  logo: boolean;
  logoDataUrl: string;
  cta: boolean;
  ctaText: string;
  gradient: boolean;
  fmt: string;
  size: string;
  fileId: string;
  fileName: string;
  fileUploading: boolean;
  fileError: string;
  newFolderName: string;
}

/* ─── constants ─── */
const STEPS = [
  { label: "Nội dung", sub: "Bước 01" },
  { label: "Thiết kế", sub: "Bước 02" },
  { label: "Xuất file", sub: "Bước 03" },
];

const QR_TYPES = [
  { id: "url", icon: Link2, label: "Liên kết" },
  { id: "text", icon: Type, label: "Văn bản" },
  { id: "phone", icon: Phone, label: "Điện thoại" },
  { id: "email", icon: Mail, label: "Email" },
  { id: "wifi", icon: Wifi, label: "WiFi" },
  { id: "vcard", icon: Contact, label: "vCard" },
  { id: "app", icon: Smartphone, label: "Tải app" },
  { id: "file", icon: File, label: "Tệp tin" },
  { id: "event", icon: Calendar, label: "Sự kiện" },
  { id: "social", icon: Share2, label: "Mạng XH" },
  { id: "form", icon: ClipboardList, label: "Biểu mẫu" },
  { id: "landing", icon: LayoutTemplate, label: "Landing" },
];

const FG_COLORS = ["#1a1a1a", "#3a5a40", "#1d4ed8", "#7c2d12", "#581c87", "#be123c"];
const BG_COLORS = ["#ffffff", "#f4f4f5", "#ecfccb", "#fef9c3"];

const PATTERNS: { label: string; radius: string; style: "square" | "circle" | "diamond" | "dots" | "rounded" | "classy" }[] = [
  { label: "Vuông", radius: "0px", style: "square" },
  { label: "Tròn", radius: "50%", style: "circle" },
  { label: "Chấm", radius: "50%", style: "dots" },
  { label: "Classy", radius: "1px", style: "classy" },
  { label: "Kim cương", radius: "0px", style: "diamond" },
  { label: "Bo tròn", radius: "2px", style: "rounded" },
];

const FORMATS = [
  { id: "png", ext: "PNG", desc: "Ảnh raster", comingSoon: false },
  { id: "svg", ext: "SVG", desc: "Vector co giãn", comingSoon: false },
  { id: "jpg", ext: "JPG", desc: "Ảnh nén", comingSoon: false },
  { id: "pdf", ext: "PDF", desc: "In ấn", comingSoon: true },
  { id: "eps", ext: "EPS", desc: "In chuyên nghiệp", comingSoon: true },
  { id: "webp", ext: "WebP", desc: "Web tối ưu", comingSoon: true },
];

/* ─── Real QR preview using qrcode library ─── */
function QrPreview({
  data,
  fg,
  bg,
  logo,
  logoDataUrl,
  cta,
  ctaText,
}: {
  data: string;
  fg: string;
  bg: string;
  logo: boolean;
  logoDataUrl: string;
  cta: boolean;
  ctaText: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const content = data.trim() || "https://example.com";
    import("qrcode").then((QRCode) => {
      if (cancelled || !canvasRef.current) return;
      QRCode.toCanvas(canvasRef.current, content, {
        width: 220,
        margin: 2,
        errorCorrectionLevel: "H",
        color: { dark: fg, light: bg },
      }).then(() => {
        if (!cancelled) setReady(true);
      });
    });
    return () => { cancelled = true; };
  }, [data, fg, bg]);

  return (
    <div
      className="relative mb-3.5 flex aspect-square items-center justify-center overflow-hidden rounded-(--radius) border"
      style={{ background: bg }}
    >
      <canvas
        ref={canvasRef}
        className="h-full w-full object-contain"
        style={{ opacity: ready ? 1 : 0.3, transition: "opacity 0.2s" }}
      />
      {logo && logoDataUrl && (
        <img
          src={logoDataUrl}
          alt="Logo"
          className="pointer-events-none absolute h-[44px] w-[44px] rounded-xl bg-card object-contain p-1 shadow-sm"
        />
      )}
      {logo && !logoDataUrl && (
        <span className="pointer-events-none absolute grid h-10.5 w-10.5 place-items-center rounded-xl bg-card shadow-sm">
          <Coffee className="h-5.5 w-5.5" style={{ color: fg }} />
        </span>
      )}
      {cta && ctaText && (
        <span
          className="pointer-events-none absolute bottom-2.5 left-0 right-0 text-center text-[12px] font-semibold tracking-[0.04em]"
          style={{ color: fg }}
        >
          {ctaText.toUpperCase()}
        </span>
      )}
    </div>
  );
}

/* ─── Toggle switch ─── */
function Switch({ checked, onChange }: { checked: boolean; onChange: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onChange}
      className={cn(
        "relative h-[22px] w-[38px] flex-none cursor-pointer rounded-full border transition-colors",
        checked
          ? "border-primary bg-primary"
          : "border-border bg-secondary",
      )}
    >
      <span
        className={cn(
          "absolute top-[1.5px] h-[16px] w-[16px] rounded-full bg-card shadow-sm transition-all",
          checked ? "right-[2px]" : "left-[2px]",
        )}
      />
    </button>
  );
}

/* ─── Option row ─── */
function OptRow({ title, sub, checked, onChange }: { title: string; sub: string; checked: boolean; onChange: () => void }) {
  return (
    <div className="flex items-center justify-between border-b py-[11px] last:border-b-0">
      <div>
        <p className="text-[13px] font-medium">{title}</p>
        <p className="mt-0.5 text-[11.5px] text-muted-foreground">{sub}</p>
      </div>
      <Switch checked={checked} onChange={onChange} />
    </div>
  );
}

/* ─── Stepper ─── */
function Stepper({ step, onGo }: { step: Step; onGo: (s: Step) => void }) {
  return (
    <div className="flex flex-wrap items-center">
      {STEPS.map((s, i) => {
        const n = (i + 1) as Step;
        const done = n < step;
        const active = n === step;
        return (
          <div key={n} className="flex items-center">
            <button
              type="button"
              className="flex cursor-pointer items-center gap-[10px]"
              onClick={() => done && onGo(n)}
            >
              <div
                className={cn(
                  "grid h-[30px] w-[30px] flex-none place-items-center rounded-full border-[1.5px] font-mono text-[13px] font-semibold transition-colors",
                  active && "border-primary bg-primary text-primary-foreground",
                  done && "border-primary bg-primary/15 text-primary",
                  !active && !done && "border-border bg-card text-muted-foreground",
                )}
              >
                {done ? <Check className="h-[15px] w-[15px]" /> : `0${n}`}
              </div>
              <div className="flex flex-col leading-none">
                <span className="text-[10.5px] uppercase tracking-[0.04em] text-muted-foreground">{s.sub}</span>
                <span className={cn("mt-1 whitespace-nowrap text-[13.5px] font-semibold text-muted-foreground", (active || done) && "text-foreground")}>
                  {s.label}
                </span>
              </div>
            </button>
            {i < STEPS.length - 1 && (
              <div className={cn("mx-[14px] h-[1.5px] min-w-[30px] flex-1 bg-border", done && "bg-primary")} />
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ─── FileUploader ─── */
function FileUploader({ workspaceId, state, set }: { workspaceId: string; state: WizardState; set: (p: Partial<WizardState>) => void }) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    // 10MB check
    if (file.size > 10 * 1024 * 1024) {
      set({ fileError: `Tệp vượt quá 10MB (${(file.size / 1024 / 1024).toFixed(1)}MB)` });
      return;
    }

    setUploading(true);
    set({ fileError: "", fileId: "", fileName: file.name });

    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`/api/workspaces/${workspaceId}/files`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (res.ok && data.file) {
        set({ fileId: data.file.id, fileName: data.file.originalName });
      } else {
        set({ fileError: data.error ?? "Tải lên thất bại", fileId: "", fileName: "" });
      }
    } catch {
      set({ fileError: "Không thể kết nối máy chủ.", fileId: "", fileName: "" });
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <input
        ref={fileInputRef}
        type="file"
        onChange={handleFile}
        className="hidden"
        accept=".pdf,.jpg,.jpeg,.png,.gif,.webp,.doc,.docx,.xls,.xlsx,.txt,.csv"
      />
      {!state.fileId && !uploading && (
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex cursor-pointer flex-col items-center gap-2 rounded-[var(--radius)] border-2 border-dashed border-border bg-card px-4 py-6 text-[13px] text-muted-foreground transition-all hover:border-primary hover:text-primary"
        >
          <Upload className="h-6 w-6" />
          <span className="font-medium">Nhấn để chọn tệp</span>
          <span className="text-[11.5px]">PDF, hình ảnh, tài liệu (tối đa 10MB)</span>
        </button>
      )}
      {uploading && (
        <div className="flex items-center gap-2 rounded-[var(--radius)] border border-primary/30 bg-primary/5 px-4 py-3">
          <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-primary border-r-transparent" />
          <span className="text-[13px] text-muted-foreground">Đang tải lên…</span>
        </div>
      )}
      {state.fileId && !uploading && (
        <div className="flex items-center gap-3 rounded-[var(--radius)] border border-success/40 bg-success/10 px-4 py-3">
          <File className="h-5 w-5 text-success" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium">{state.fileName}</p>
            <p className="text-[11.5px] text-muted-foreground">Đã tải lên thành công</p>
          </div>
          <button
            type="button"
            onClick={() => { set({ fileId: "", fileName: "" }); }}
            className="text-muted-foreground hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
      {state.fileError && (
        <p className="text-[12px] text-destructive">{state.fileError}</p>
      )}
    </div>
  );
}

/* ─── Step 1: Content ─── */
function StepContent({ state, set, workspaceId }: { state: WizardState; set: (p: Partial<WizardState>) => void; workspaceId: string }) {
  const [folders, setFolders] = useState<Array<{ id: string; name: string }>>([]);
  const [showFolderDrop, setShowFolderDrop] = useState(false);
  const folderRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch(`/api/workspaces/${workspaceId}/folders`)
      .then((r) => r.json())
      .then((d) => { if (d.folders) setFolders(d.folders); })
      .catch(() => {});
  }, [workspaceId]);

  useEffect(() => {
    function handle(e: MouseEvent) {
      if (folderRef.current && !folderRef.current.contains(e.target as Node)) setShowFolderDrop(false);
    }
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, []);

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardContent className="p-[18px]">
          <div className="mb-3 flex items-center gap-2 text-[13px] font-semibold">
            <span className="grid h-[22px] w-[22px] place-items-center rounded-[6px] bg-secondary font-mono text-[12px] text-muted-foreground">1</span>
            Chọn loại QR
            <span className="ml-auto text-[12px] font-normal text-muted-foreground">12 loại</span>
          </div>
          <div className="grid grid-cols-4 gap-[10px]">
            {QR_TYPES.map((t) => {
              const Icon = t.icon;
              const on = t.id === state.type;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => set({ type: t.id })}
                  className={cn(
                    "relative flex flex-col items-center gap-2 rounded-[var(--radius)] border bg-card px-2 py-[14px] text-[11.5px] font-medium transition-all",
                    on
                      ? "border-primary bg-primary/10 shadow-[0_0_0_1px_var(--color-primary)]"
                      : "border-border hover:border-ring hover:bg-accent",
                  )}
                >
                  {on && (
                    <span className="absolute right-[7px] top-[7px] hidden h-[15px] w-[15px] place-items-center rounded-full bg-primary grid">
                      <Check className="h-[10px] w-[10px] text-primary-foreground" />
                    </span>
                  )}
                  <Icon className={cn("h-5 w-5", on ? "text-primary" : "text-muted-foreground")} />
                  {t.label}
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-[18px]">
          <div className="mb-3 flex items-center gap-2 text-[13px] font-semibold">
            <span className="grid h-[22px] w-[22px] place-items-center rounded-[6px] bg-secondary font-mono text-[12px] text-muted-foreground">2</span>
            Nội dung &amp; chuyển hướng
            <Badge className="ml-auto border-primary/40 bg-primary/14 text-[11.5px] text-primary dark:text-primary">
              Dynamic
            </Badge>
          </div>

          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label className="text-[13px]">Tên QR (nội bộ)</Label>
              <Input
                value={state.name}
                onChange={(e) => set({ name: e.target.value })}
                placeholder="Menu quán Q3"
              />
            </div>
            {state.type === "file" ? (
              <div className="flex flex-col gap-1.5">
                <Label className="text-[13px]">Tệp tin</Label>
                <FileUploader
                  workspaceId={workspaceId}
                  state={state}
                  set={set}
                />
                <p className="text-[11.5px] text-muted-foreground">
                  Tải lên tệp PDF, hình ảnh hoặc tài liệu. QR sẽ trỏ đến tệp này.
                </p>
              </div>
            ) : state.type === "text" ? (
              <div className="flex flex-col gap-1.5">
                <Label className="text-[13px]">Nội dung văn bản</Label>
                <textarea
                  value={state.url}
                  onChange={(e) => set({ url: e.target.value })}
                  placeholder="Nhập nội dung văn bản..."
                  className="min-h-[100px] rounded-[var(--radius)] border border-border bg-background px-3 py-2 text-[13px] outline-none focus:border-ring"
                />
                <p className="text-[11.5px] text-muted-foreground">Văn bản sẽ hiển thị khi quét QR.</p>
              </div>
            ) : state.type === "phone" ? (
              <div className="flex flex-col gap-1.5">
                <Label className="text-[13px]">Số điện thoại</Label>
                <Input
                  value={state.url}
                  onChange={(e) => set({ url: e.target.value })}
                  placeholder="+84912345678"
                  type="tel"
                />
                <p className="text-[11.5px] text-muted-foreground">QR sẽ mở ứng dụng gọi điện với số này.</p>
              </div>
            ) : state.type === "email" ? (
              <div className="flex flex-col gap-1.5">
                <Label className="text-[13px]">Địa chỉ email</Label>
                <Input
                  value={state.url}
                  onChange={(e) => set({ url: e.target.value })}
                  placeholder="contact@example.com"
                  type="email"
                />
                <p className="text-[11.5px] text-muted-foreground">QR sẽ mở ứng dụng email soạn thư mới.</p>
              </div>
            ) : state.type === "wifi" ? (
              <div className="flex flex-col gap-2">
                <div className="flex flex-col gap-1.5">
                  <Label className="text-[13px]">Tên mạng (SSID)</Label>
                  <Input value={state.url} onChange={(e) => set({ url: e.target.value })} placeholder="Tên WiFi" />
                </div>
              </div>
            ) : state.type === "vcard" ? (
              <div className="flex flex-col gap-1.5">
                <Label className="text-[13px]">Nội dung liên hệ (vCard)</Label>
                <textarea
                  value={state.url}
                  onChange={(e) => set({ url: e.target.value })}
                  placeholder="BEGIN:VCARD&#10;FN:Nguyễn Văn A&#10;TEL:+84912345678&#10;END:VCARD"
                  className="min-h-[100px] rounded-[var(--radius)] border border-border bg-background px-3 py-2 text-[13px] font-mono outline-none focus:border-ring"
                />
                <p className="text-[11.5px] text-muted-foreground">Nhập nội dung vCard chuẩn. QR sẽ lưu thông tin liên hệ.</p>
              </div>
            ) : (
              <div className="flex flex-col gap-1.5">
                <Label className="text-[13px]">Link đích</Label>
                <div className="relative">
                  <Link2 className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={state.url}
                    onChange={(e) => set({ url: e.target.value })}
                    placeholder="https://example.com"
                    className="pl-9"
                  />
                </div>
                <p className="text-[11.5px] text-muted-foreground">Có thể đổi link bất cứ lúc nào mà không tạo lại mã.</p>
              </div>
            )}
	           <div className="grid grid-cols-2 gap-3">
              <div className="relative flex flex-col gap-1.5">
                <Label className="text-[13px]">Thư mục</Label>
                <div ref={folderRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setShowFolderDrop((v) => !v)}
                    className="flex h-9 w-full cursor-pointer items-center justify-between rounded-[var(--radius)] border border-border bg-background px-3 text-[13px] hover:border-ring"
                  >
                    <span className={state.folder ? "text-foreground" : "text-muted-foreground"}>
                      {state.folder || "Chọn thư mục"}
                    </span>
                    <svg className="h-4 w-4 text-muted-foreground" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m6 9 6 6 6-6"/></svg>
                  </button>
                  {showFolderDrop && (
                    <div className="absolute z-50 mt-1 w-full max-h-[240px] overflow-y-auto rounded-[var(--radius)] border border-border bg-card py-1 shadow-md">
                      <button
                        type="button"
                        onClick={() => { set({ folderId: "", folder: "" }); setShowFolderDrop(false); }}
                        className="flex w-full items-center gap-2 px-3 py-[7px] text-[13px] hover:bg-accent"
                      >
                        {!state.folderId && <Check className="h-3.5 w-3.5 text-primary" />}
                        {state.folderId && <span className="w-3.5" />}
                        <span>Không có thư mục</span>
                      </button>
                      {folders.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => { set({ folderId: f.id, folder: f.name }); setShowFolderDrop(false); }}
                          className="flex w-full items-center gap-2 px-3 py-[7px] text-[13px] hover:bg-accent"
                        >
                          {state.folderId === f.id && <Check className="h-3.5 w-3.5 text-primary" />}
                          {state.folderId !== f.id && <span className="w-3.5" />}
                          <span className="truncate">{f.name}</span>
                        </button>
                      ))}
                      {/* Create new folder */}
                      <div className="border-t border-border mt-1 pt-1 px-3 py-[7px]">
                        <div className="flex items-center gap-2">
                          <Input
                            placeholder="Tên thư mục mới..."
                            className="h-8 text-[12px] flex-1"
                            value={state.newFolderName ?? ""}
                            onChange={(e) => set({ newFolderName: e.target.value })}
                          />
                          <Button
                            size="sm"
                            className="h-8 shrink-0"
                            disabled={!state.newFolderName?.trim()}
                            onClick={async () => {
                              if (!state.newFolderName?.trim()) return;
                              try {
                                const res = await fetch(`/api/workspaces/${workspaceId}/folders`, {
                                  method: "POST",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({ name: state.newFolderName.trim() }),
                                });
                                if (res.ok) {
                                  const data = await res.json();
                                  const folder = data.folder || data;
                                  set({ folderId: folder.id, folder: state.newFolderName.trim(), newFolderName: "" });
                                  setShowFolderDrop(false);
                                  fetch(`/api/workspaces/${workspaceId}/folders`)
                                    .then((r) => r.json())
                                    .then((d) => { if (d.folders) setFolders(d.folders); })
                                    .catch(() => {});
                                }
                              } catch {}
                            }}
                          >
                            Tạo
                          </Button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label className="text-[13px]">Tags</Label>
                <Input
                  value={state.tags}
                  onChange={(e) => set({ tags: e.target.value })}
                  placeholder="menu, q3"
                />
              </div>
            </div>

            <div className="mt-1 border-t pt-1">
              <OptRow
                title="Hết hạn"
                sub="Vô hiệu hoá sau ngày đã chọn"
                checked={state.expiry}
                onChange={() => set({ expiry: !state.expiry })}
              />
              {state.expiry && (
                <div className="pb-3">
                  <Input
                    type="date"
                    value={state.expiryDate}
                    onChange={(e) => set({ expiryDate: e.target.value })}
                    className="mt-1"
                    min={new Date().toISOString().split("T")[0]}
                  />
                </div>
              )}
              <OptRow
                title="Bảo vệ mật khẩu"
                sub="Yêu cầu nhập mật khẩu trước khi mở"
                checked={state.password}
                onChange={() => set({ password: !state.password })}
              />
              {state.password && (
                <div className="pb-3">
                  <Input
                    type="password"
                    value={state.passwordValue}
                    onChange={(e) => set({ passwordValue: e.target.value })}
                    placeholder="Nhập mật khẩu"
                    className="mt-1"
                  />
                </div>
              )}
              <OptRow
                title="Giới hạn lượt quét"
                sub="Dừng sau số lượt quét nhất định"
                checked={state.limit}
                onChange={() => set({ limit: !state.limit })}
              />
              {state.limit && (
                <div className="pb-3">
                  <Input
                    type="number"
                    value={state.scanLimit}
                    onChange={(e) => set({ scanLimit: parseInt(e.target.value) || 0 })}
                    placeholder="Số lượt quét tối đa"
                    className="mt-1"
                    min={1}
                  />
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

/* ─── Step 2: Design ─── */
function StepDesign({ state, set }: { state: WizardState; set: (p: Partial<WizardState>) => void }) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      set({ logoDataUrl: ev.target?.result as string, logo: true });
    };
    reader.readAsDataURL(file);
    // Reset input so re-uploading the same file triggers onChange
    e.target.value = "";
  }

  function handleRemoveLogo() {
    set({ logoDataUrl: "", logo: false });
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardContent className="p-[18px]">
          <div className="mb-3 flex items-center gap-2 text-[13px] font-semibold">
            <span className="grid h-[22px] w-[22px] place-items-center rounded-[6px] bg-secondary font-mono text-[12px] text-muted-foreground">1</span>
            Màu sắc
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-2">
              <Label className="text-[13px]">Màu nền trước</Label>
              <div className="flex flex-wrap gap-2">
                {FG_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => set({ fg: c })}
                    className={cn(
                      "h-[30px] w-[30px] cursor-pointer rounded-[8px] border-2 shadow-[inset_0_0_0_1px_var(--color-border)] transition-all",
                      state.fg === c ? "border-ring" : "border-transparent",
                    )}
                    style={{ background: c }}
                  />
                ))}
                <input
                  type="color"
                  value={state.fg}
                  onChange={(e) => set({ fg: e.target.value })}
                  className="h-[30px] w-[30px] cursor-pointer rounded-[8px] border-2 border-transparent p-0.5"
                />
                <Input
                  value={state.fg}
                  onChange={(e) => set({ fg: e.target.value })}
                  className="h-[30px] w-[72px] text-[11px] font-mono px-2"
                  placeholder="#000000"
                />
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <Label className="text-[13px]">Màu nền</Label>
              <div className="flex flex-wrap gap-2">
                {BG_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => set({ bg: c })}
                    className={cn(
                      "h-[30px] w-[30px] cursor-pointer rounded-[8px] border-2 shadow-[inset_0_0_0_1px_var(--color-border)] transition-all",
                      state.bg === c ? "border-ring" : "border-transparent",
                    )}
                    style={{ background: c }}
                  />
                ))}
                <input
                  type="color"
                  value={state.bg}
                  onChange={(e) => set({ bg: e.target.value })}
                  className="h-[30px] w-[30px] cursor-pointer rounded-[8px] border-2 border-transparent p-0.5"
                />
                <Input
                  value={state.bg}
                  onChange={(e) => set({ bg: e.target.value })}
                  className="h-[30px] w-[72px] text-[11px] font-mono px-2"
                  placeholder="#ffffff"
                />
              </div>
            </div>
          </div>
          <div className="mt-4">
            <OptRow
              title="Chuyển sắc (gradient)"
              sub="Phối 2 màu cho mã"
              checked={state.gradient}
              onChange={() => set({ gradient: !state.gradient })}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-[18px]">
          <div className="mb-3 flex items-center gap-2 text-[13px] font-semibold">
            <span className="grid h-[22px] w-[22px] place-items-center rounded-[6px] bg-secondary font-mono text-[12px] text-muted-foreground">2</span>
            Hoa văn &amp; mắt QR
          </div>
          <div className="flex gap-2">
            {PATTERNS.map((p, i) => (
              <button
                key={i}
                type="button"
                onClick={() => set({ pattern: i as PatternIdx })}
                className={cn(
                  "grid h-[46px] w-[46px] cursor-pointer place-items-center rounded-[8px] border bg-card transition-all",
                  state.pattern === i
                    ? "border-primary shadow-[0_0_0_1px_var(--color-primary)]"
                    : "border-border",
                )}
              >
                <div className="grid gap-[1.5px]" style={{ gridTemplateColumns: "repeat(5,4px)" }}>
                  {[1,1,1,0,1, 1,0,1,1,0, 1,1,0,0,1, 0,1,0,1,1, 1,0,1,0,1].map((cell, j) => (
                    <span
                      key={j}
                      style={{
                        width: 4,
                        height: 4,
                        borderRadius: p.radius,
                        background: cell ? "var(--foreground)" : "transparent",
                      }}
                    />
                  ))}
                </div>
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-[18px]">
          <div className="mb-3 flex items-center gap-2 text-[13px] font-semibold">
            <span className="grid h-[22px] w-[22px] place-items-center rounded-[6px] bg-secondary font-mono text-[12px] text-muted-foreground">3</span>
            Logo &amp; khung
          </div>
          <OptRow
            title="Chèn logo giữa mã"
            sub="PNG/SVG nền trong suốt"
            checked={state.logo}
            onChange={() => set({ logo: !state.logo })}
          />
          <OptRow
            title='Khung + nhãn CTA'
            sub='Thêm chữ "SCAN ME" quanh mã'
            checked={state.cta}
            onChange={() => set({ cta: !state.cta })}
          />
          {state.cta && (
            <div className="mt-2">
              <Input
                value={state.ctaText}
                onChange={(e) => set({ ctaText: e.target.value })}
                placeholder="Quét mã"
                className="text-center"
              />
            </div>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleLogoUpload}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex h-[34px] cursor-pointer items-center gap-[7px] rounded-[var(--radius)] border border-dashed border-border bg-card px-[11px] text-[12.5px] font-medium text-muted-foreground transition-colors hover:border-ring hover:text-foreground"
            >
              <Upload className="h-[14px] w-[14px]" />
              {state.logoDataUrl ? "Đổi logo" : "Tải logo"}
            </button>
            {state.logoDataUrl && (
              <button
                type="button"
                onClick={handleRemoveLogo}
                className="inline-flex h-[34px] cursor-pointer items-center gap-[7px] rounded-[var(--radius)] border border-border bg-card px-[11px] text-[12.5px] font-medium text-muted-foreground transition-colors hover:border-destructive/40 hover:text-destructive"
              >
                <X className="h-[14px] w-[14px]" />
                Xoá logo
              </button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

/* ─── Step 3: Export ─── */
function StepExport({ state, set, onDownload }: { state: WizardState; set: (p: Partial<WizardState>) => void; onDownload: (fmt: string) => void }) {
  const selectedType = QR_TYPES.find((t) => t.id === state.type);
  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardContent className="p-[18px]">
          <div className="mb-3 flex items-center gap-2 text-[13px] font-semibold">
            <span className="grid h-[22px] w-[22px] place-items-center rounded-[6px] bg-secondary font-mono text-[12px] text-muted-foreground">1</span>
            Định dạng xuất
          </div>
          <div className="grid grid-cols-3 gap-[10px]">
            {FORMATS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => !f.comingSoon && set({ fmt: f.id })}
                className={cn(
                  "cursor-pointer rounded-[var(--radius)] border bg-card px-[10px] py-[14px] text-center transition-all relative",
                  state.fmt === f.id && !f.comingSoon
                    ? "border-primary bg-primary/9 shadow-[0_0_0_1px_var(--color-primary)]"
                    : "border-border hover:border-ring hover:bg-accent",
                  f.comingSoon && "opacity-50 pointer-events-none",
                )}
              >
                <div className="font-mono text-[15px] font-semibold">{f.ext}</div>
                <div className="mt-[3px] text-[10.5px] text-muted-foreground">{f.desc}</div>
                {f.comingSoon && (
                  <span className="absolute -top-1.5 -right-1.5 rounded-full bg-muted-foreground px-1.5 py-0.5 text-[9px] font-medium text-background">
                    Sắp ra mắt
                  </span>
                )}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-[18px]">
          <div className="mb-3 flex items-center gap-2 text-[13px] font-semibold">
            <span className="grid h-[22px] w-[22px] place-items-center rounded-[6px] bg-secondary font-mono text-[12px] text-muted-foreground">2</span>
            Kích thước &amp; chất lượng
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label className="text-[13px]">Kích thước (px)</Label>
              <div className="flex rounded-[var(--radius)] border border-border bg-secondary p-0.5">
                {["512", "1024", "2048"].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => set({ size: s })}
                    className={cn(
                      "flex-1 rounded-[calc(var(--radius)-2px)] py-1 text-[12.5px] font-medium text-muted-foreground transition-colors",
                      state.size === s && "bg-card font-semibold text-foreground shadow-sm",
                    )}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label className="text-[13px]">Lề trắng (margin)</Label>
              <div className="flex h-9 items-center justify-between rounded-[var(--radius)] border border-border bg-background px-3 text-[13px]">
                <span>Tiêu chuẩn (4 ô)</span>
                <svg className="h-4 w-4 text-muted-foreground" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m6 9 6 6 6-6"/></svg>
              </div>
            </div>
          </div>
          <div className="mt-3">
            <OptRow
              title="Nền trong suốt"
              sub="Chỉ áp dụng cho PNG / SVG"
              checked={false}
              onChange={() => {}}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-[18px]">
          <div className="mb-3 flex items-center gap-2 text-[13px] font-semibold">
            <span className="grid h-[22px] w-[22px] place-items-center rounded-[6px] bg-secondary font-mono text-[12px] text-muted-foreground">3</span>
            Tóm tắt
          </div>
          <div className="flex flex-col">
            {[
              ["Loại", `Dynamic · ${selectedType?.label ?? "URL"}`],
              ["Tên", state.name || "—"],
              ["Link đích", state.url.replace("https://", "") || "—"],
              ["Định dạng", `${state.fmt.toUpperCase()} · ${state.size}px`],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 border-b py-[10px] text-[13px] last:border-b-0">
                <span className="text-muted-foreground">{k}</span>
                <span className="text-right font-medium">{v}</span>
              </div>
            ))}
          </div>

          <div className="mt-4 flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onDownload(state.fmt)}
              disabled={FORMATS.find((f) => f.id === state.fmt)?.comingSoon}
              className="flex-1 justify-center gap-1.5"
            >
              <Download className="h-4 w-4" />
              Tải xuống
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

/* ─── Live Preview panel ─── */
function PreviewPanel({
  state,
  onPrev,
  onNext,
  loading,
}: {
  state: WizardState;
  onPrev: () => void;
  onNext: () => void;
  loading: boolean;
}) {
  const selectedType = QR_TYPES.find((t) => t.id === state.type);
  const isLast = state.step === 3;

  return (
    <Card className="sticky top-[84px]">
      <CardContent className="p-[18px]">
        <div className="mb-3 flex items-center gap-2 text-[13px] font-semibold">
          <Eye className="h-4 w-4 text-muted-foreground" />
          Xem trước
        </div>

        {/* QR preview */}
        <QrPreview
          data={state.url || state.name || "https://example.com"}
          fg={state.fg}
          bg={state.bg}
          logo={state.logo}
          logoDataUrl={state.logoDataUrl}
          cta={state.cta}
          ctaText={state.ctaText}
        />

        <div className="mb-[14px] flex items-center gap-[7px] text-[12px] text-muted-foreground">
          <ShieldCheck className="h-[14px] w-[14px] text-green-600" />
          Mức sửa lỗi H · tương phản tốt
        </div>

        {/* summary */}
        <div className="flex flex-col">
          {[
            ["Loại", selectedType?.label ?? "URL"],
            ["Tên", state.name || "—"],
            [`Bước`, `${state.step} / 3`],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-3 border-b py-[10px] text-[13px] last:border-b-0">
              <span className="text-muted-foreground">{k}</span>
              <span className="text-right font-medium">{v}</span>
            </div>
          ))}
        </div>

        {/* nav */}
        <div className="mt-4 flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={onPrev}
            disabled={state.step === 1}
            className="flex-1 justify-center"
          >
            <ArrowLeft className="h-4 w-4" />
            Quay lại
          </Button>
          <Button
            size="sm"
            onClick={onNext}
            disabled={loading}
            className="flex-[1.4] justify-center"
          >
            {isLast ? (
              <>
                {loading ? "Đang tạo…" : "Tạo QR"}
                <Check className="h-4 w-4" />
              </>
            ) : (
              <>
                Tiếp tục
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

/* ─── Main wizard ─── */
export default function QrWizard({ workspaceId }: { workspaceId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [state, setState] = useState<WizardState>({
    step: 1,
    type: "url",
    name: "",
    url: "",
    folder: "",
    folderId: "",
    tags: "",
    expiry: false,
    expiryDate: "",
    password: false,
    passwordValue: "",
    limit: false,
    scanLimit: 100,
    fg: "#1a1a1a",
    bg: "#ffffff",
    pattern: 0,
    logo: false,
    logoDataUrl: "",
    cta: false,
    ctaText: "Quét mã",
    gradient: false,
    fmt: "png",
    size: "1024",
    fileId: "",
    fileName: "",
    fileUploading: false,
    fileError: "",
    newFolderName: "",
  });

  function set(partial: Partial<WizardState>) {
    setState((prev) => ({ ...prev, ...partial }));
  }

  function goTo(step: Step) {
    setState((prev) => ({ ...prev, step }));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleNext() {
    if (state.step < 3) {
      goTo((state.step + 1) as Step);
      return;
    }
    // Step 3 → create QR
    setLoading(true);
    setError("");
    try {
      const isFile = state.type === "file";
      const destination = isFile
        ? `/api/files/${state.fileId}`
        : state.url || "https://example.com";
      if (isFile && !state.fileId) {
        setError("Vui lòng tải lên tệp tin trước khi tạo QR.");
        setLoading(false);
        return;
      }
      const body: Record<string, unknown> = {
      mode: "dynamic",
      name: state.name || (isFile ? state.fileName : "Ma QR moi"),
      destination,
      folderId: state.folderId || undefined,
      ...(isFile ? { contentType: "file", content: { fileId: state.fileId, fileName: state.fileName } } : {}),
      };
      if (state.password && state.passwordValue) {
        body.password = state.passwordValue;
      }
      if (state.expiry && state.expiryDate) {
        body.expiresAt = state.expiryDate;
      }
      if (state.limit && state.scanLimit > 0) {
        body.scanLimit = state.scanLimit;
      }
      const res = await fetch(`/api/workspaces/${workspaceId}/qr`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (res.ok) {
        router.push(`/workspaces/${workspaceId}/qr`);
      } else if (data.error === "QuotaExceededError") {
        setError("Vượt giới hạn Dynamic QR của gói — nâng cấp để tạo thêm.");
      } else {
        setError(`Lỗi: ${data.error ?? "Không xác định"}`);
      }
    } catch {
      setError("Không thể kết nối máy chủ.");
    } finally {
      setLoading(false);
    }
  }

  function handlePrev() {
    if (state.step > 1) goTo((state.step - 1) as Step);
  }

  async function downloadQr(fmt: string) {
    const f = FORMATS.find((x) => x.id === fmt);
    if (f?.comingSoon) return;

    try {
      const QRCode = await import("qrcode");
      const content = state.url.trim() || state.name || "https://example.com";
      const size = Number(state.size) || 1024;
      const name = (state.name || "ma-qr").replace(/[^a-zA-Z0-9_\-]/g, "_");

      if (fmt === "png") {
        const url = await QRCode.toDataURL(content, {
          width: size, margin: 2, errorCorrectionLevel: "H",
          color: { dark: state.fg, light: state.bg },
        });

        if (state.logo && state.logoDataUrl) {
          const canvas = document.createElement("canvas");
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext("2d")!;
          const qrImg = new Image();
          qrImg.src = url;
          await qrImg.decode();
          ctx.drawImage(qrImg, 0, 0);
          const logoImg = new Image();
          logoImg.src = state.logoDataUrl;
          await logoImg.decode();
          const logoSize = Math.round(size * 0.2);
          const lx = Math.round((size - logoSize) / 2);
          const ly = Math.round((size - logoSize) / 2);
          ctx.beginPath();
          ctx.roundRect(lx - 4, ly - 4, logoSize + 8, logoSize + 8, 8);
          ctx.fillStyle = state.bg;
          ctx.fill();
          ctx.drawImage(logoImg, lx, ly, logoSize, logoSize);
          const dlUrl = canvas.toDataURL("image/png");
          const a = document.createElement("a");
          a.href = dlUrl; a.download = `${name}.png`; a.click();
        } else {
          const a = document.createElement("a");
          a.href = url; a.download = `${name}.png`; a.click();
        }
      } else if (fmt === "svg") {
        const svg = await QRCode.toString(content, {
          type: "svg", width: size, margin: 2,
          color: { dark: state.fg, light: state.bg },
        });
        const blob = new Blob([svg], { type: "image/svg+xml" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url; a.download = `${name}.svg`; a.click();
        URL.revokeObjectURL(url);
      } else if (fmt === "jpg") {
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        await QRCode.toCanvas(canvas, content, {
          width: size, margin: 2,
          color: { dark: state.fg, light: state.bg },
        });
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, "image/jpeg", 0.92),
        );
        if (blob) {
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url; a.download = `${name}.jpg`; a.click();
          URL.revokeObjectURL(url);
        }
      }
    } catch (e) {
      console.error("Download failed:", e);
    }
  }

  return (
    <div className="flex w-full max-w-[1100px] flex-col gap-5 p-6">
      {/* page header */}
      <div className="flex items-start justify-between">
        <div>
          <div className="mb-1 text-[12px] text-muted-foreground">
            <Link href={`/workspaces/${workspaceId}/qr`} className="hover:underline">
              Mã QR
            </Link>
            {" / "}
            <span>Tạo mới</span>
          </div>
          <h1 className="text-[23px] font-semibold tracking-tight">Tạo mã QR</h1>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm">
            <Save className="h-4 w-4" />
            Lưu nháp
          </Button>
          <Link href={`/workspaces/${workspaceId}/qr`} className={buttonVariants({ variant: "outline", size: "sm" })}>
            Huỷ
          </Link>
        </div>
      </div>

      {/* stepper */}
      <Card>
        <CardContent className="p-[18px]">
          <Stepper step={state.step} onGo={goTo} />
        </CardContent>
      </Card>

      {error && (
        <div className="rounded-[var(--radius)] border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-[13px] text-destructive">
          {error}
        </div>
      )}

      {/* wizard grid: content + preview */}
      <div className="grid items-start gap-5" style={{ gridTemplateColumns: "1fr 360px" }}>
        <div>
          {state.step === 1 && <StepContent state={state} set={set} workspaceId={workspaceId} />}
          {state.step === 2 && <StepDesign state={state} set={set} />}
          {state.step === 3 && <StepExport state={state} set={set} onDownload={downloadQr} />}
        </div>

        <PreviewPanel
          state={state}
          onPrev={handlePrev}
          onNext={handleNext}
          loading={loading}
        />
      </div>
    </div>
  );
}
