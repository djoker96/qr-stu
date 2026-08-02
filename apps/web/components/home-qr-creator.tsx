"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { ArrowRight, Check, Lock, QrCode, Sparkles } from "lucide-react";
import { QrCodeRenderer } from "@/components/qr-code-renderer";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { createInitialWizardState } from "@/app/(app)/workspaces/[id]/qr/new/wizard-model";
import { saveQrDraft } from "@/lib/qr-draft";

const PublicQrWizard = dynamic(() => import("@/app/(app)/workspaces/[id]/qr/new/wizard"), {
  ssr: false,
  loading: () => <div className="p-8 text-center text-sm text-muted-foreground">Đang tải Wizard…</div>,
});

const AUTH_NEXT = "/workspaces?resumeQr=1";
type QuickType = "url" | "links";

function authHref(path: "/login" | "/register") {
  return `${path}?next=${encodeURIComponent(AUTH_NEXT)}`;
}

function isHttpUrl(value: string) {
  try {
    const url = new URL(value.trim());
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function HomeQrCreator() {
  const [url, setUrl] = useState("https://");
  const [type, setType] = useState<QuickType>("url");
  const [linkTitle, setLinkTitle] = useState("");
  const [linkUrl, setLinkUrl] = useState("https://");
  const [name, setName] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [fullWizard, setFullWizard] = useState(false);
  const [authGate, setAuthGate] = useState(false);
  const [error, setError] = useState("");
  const qrData = useMemo(() => (type === "url" && isHttpUrl(url) ? url.trim() : "https://qrstudio.local/p/preview"), [type, url]);

  if (fullWizard) {
    return (
      <section id="tao-qr" className="overflow-hidden rounded-3xl border bg-card shadow-xl">
        <div className="flex items-center justify-between gap-3 border-b px-5 py-4 sm:px-7">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.15em] text-primary">Wizard ngay trên hero</p>
            <p className="mt-1 text-sm text-muted-foreground">Tạo nhanh, xem trước, rồi đăng nhập ở bước cuối.</p>
          </div>
          <Button type="button" variant="ghost" size="sm" onClick={() => setFullWizard(false)}>Về tạo nhanh</Button>
        </div>
        <PublicQrWizard workspaceId="" tier="free" publicMode />
      </section>
    );
  }

  function continueToAuth() {
    setError("");
    const state = createInitialWizardState();
    state.type = type;
    if (type === "url") {
      if (!isHttpUrl(url)) {
        setError("Nhập URL bắt đầu bằng http:// hoặc https://.");
        return;
      }
      state.name = name.trim() || "Trang web";
      state.contents.url.url = url.trim();
    } else {
      if (!linkTitle.trim() || !isHttpUrl(linkUrl)) {
        setError("Nhập tiêu đề và một URL liên kết hợp lệ.");
        return;
      }
      state.name = name.trim() || "Danh sách liên kết";
      state.contents.links.title = linkTitle.trim();
      state.contents.links.links = [{ id: "home-link-1", label: linkTitle.trim(), url: linkUrl.trim() }];
    }
    if (!saveQrDraft(state)) {
      setError("Không thể lưu bản nháp trên thiết bị này. Hãy bật bộ nhớ trình duyệt rồi thử lại.");
      return;
    }
    setAuthGate(true);
  }

  return (
    <section id="tao-qr" className="relative overflow-hidden rounded-3xl border bg-card p-5 shadow-xl sm:p-7">
      <div className="absolute -right-20 -top-24 size-56 rounded-full bg-primary/10 blur-3xl" aria-hidden="true" />
      <div className="relative grid gap-6 md:grid-cols-[minmax(0,1fr)_190px] md:items-center">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.15em] text-primary">
            <QrCode className="size-4" /> Tạo QR ngay trên trang chủ
          </div>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">Thử tạo một mã QR trong vài giây</h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
            Nhập URL hoặc một liên kết, xem mã trực tiếp, rồi đăng nhập ở bước cuối để lưu vào workspace. Bản nháp được giữ trên thiết bị trong 7 ngày.
          </p>

          {authGate ? (
            <div className="mt-5 rounded-2xl border border-primary/30 bg-primary/5 p-4" role="status">
              <div className="flex items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground"><Check className="size-4" /></span>
                <div>
                  <p className="font-semibold">Bản nháp đã được giữ lại</p>
                  <p className="mt-1 text-sm text-muted-foreground">Đăng nhập hoặc đăng ký, sau đó chọn workspace để tiếp tục ở Wizard.</p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href={authHref("/register")} className={cn(buttonVariants({ size: "sm" }))}>Đăng ký miễn phí <ArrowRight /></Link>
                <Link href={authHref("/login")} className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>Đăng nhập</Link>
              </div>
            </div>
          ) : (
            <div className="mt-5 grid gap-3">
              {expanded && (
                <div className="grid grid-cols-2 gap-2" role="group" aria-label="Loại nội dung nhanh">
                  <Button type="button" variant={type === "url" ? "secondary" : "outline"} className="justify-center" onClick={() => { setType("url"); setError(""); }}>Trang web</Button>
                  <Button type="button" variant={type === "links" ? "secondary" : "outline"} className="justify-center" onClick={() => { setType("links"); setError(""); }}>Danh sách liên kết</Button>
                </div>
              )}
              <div className="grid gap-2">
                <Label htmlFor="home-qr-url">{type === "url" ? "URL đích" : "URL liên kết đầu tiên"}</Label>
                <Input id="home-qr-url" type="url" inputMode="url" placeholder="https://example.com" value={type === "url" ? url : linkUrl} onChange={(event) => { if (type === "url") setUrl(event.target.value); else setLinkUrl(event.target.value); setError(""); }} className="h-11" />
              </div>
              {expanded && (
                <>
                  {type === "links" && <div className="grid gap-2"><Label htmlFor="home-qr-link-title">Tiêu đề trang</Label><Input id="home-qr-link-title" placeholder="Các kênh của tôi" value={linkTitle} onChange={(event) => setLinkTitle(event.target.value)} className="h-11" maxLength={120} /></div>}
                  <div className="grid gap-2"><Label htmlFor="home-qr-name">Tên mã (tuỳ chọn)</Label><Input id="home-qr-name" placeholder="Chiến dịch mùa hè" value={name} onChange={(event) => setName(event.target.value)} className="h-11" maxLength={120} /></div>
                </>
              )}
              {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" onClick={continueToAuth}>Tiếp tục tạo QR <ArrowRight /></Button>
                <Button type="button" variant="ghost" onClick={() => setExpanded((value) => !value)}>{expanded ? "Thu gọn" : "Thêm tuỳ chỉnh"}</Button>
                <Button type="button" variant="ghost" onClick={() => setFullWizard(true)}>Mở Wizard đầy đủ</Button>
              </div>
              {!expanded && <p className="text-xs text-muted-foreground">Cần thiết kế, links hoặc nội dung Pro? Bấm “Thêm tuỳ chỉnh” để mở rộng trước khi đăng nhập.</p>}
            </div>
          )}
        </div>

        <div className="mx-auto w-full max-w-[190px] rounded-2xl border bg-background p-3 shadow-inner">
          <QrCodeRenderer data={qrData} size={220} className="w-full" />
          <p className="mt-2 truncate text-center text-[10px] text-muted-foreground" title={qrData}>{type === "url" && isHttpUrl(url) ? "Xem trước sống" : type === "links" && isHttpUrl(linkUrl) ? "Xem trước liên kết" : "Nhập URL để xem"}</p>
        </div>
      </div>

      <div className="relative mt-6 grid gap-2 border-t pt-4 text-xs text-muted-foreground sm:grid-cols-3">
        <span className="flex items-center gap-2"><Check className="size-3.5 text-success" /> Không cần thẻ tín dụng</span>
        <span className="flex items-center gap-2"><Lock className="size-3.5 text-primary" /> File chỉ tải sau khi đăng nhập</span>
        <span className="flex items-center gap-2"><Sparkles className="size-3.5 text-primary" /> Pro có thêm 10 loại QR</span>
      </div>
    </section>
  );
}
