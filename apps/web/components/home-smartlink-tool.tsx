"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChartNoAxesCombined, CheckCircle2, Globe2, ImageIcon, Link2, UploadCloud, X, Eye } from "lucide-react";
import { useLocale } from "next-intl";
import { createInitialWizardState } from "@/app/(app)/workspaces/[id]/qr/new/wizard-model";
import { useRouter } from "next/navigation";
import { isRedirectUrl } from "@qr/qr-core/route-matching";
import { LinkTools } from "@/app/(app)/workspaces/[id]/qr/new/link-tools";
import { optionError } from "@/app/(app)/workspaces/[id]/qr/new/link-options";
import { saveQrDraft } from "@/lib/qr-draft";
import { appHref } from "@/lib/urls";
import { HomeContentTypes, PUBLIC_URL_DESTINATIONS } from "./home-content-types";
import styles from "./home-tools.module.css";

export default function HomeSmartlinkTool({ signedIn, signInPrompt }: {
  signedIn: boolean;
  signInPrompt: { visible: boolean; setVisible: (show: boolean) => void };
}) {
  const router = useRouter();
  const [advanced, setAdvanced] = useState(() => createInitialWizardState().advanced);
  const vi = useLocale() === "vi";
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [image, setImage] = useState("");
  const [type, setType] = useState("url");
  const [channel, setChannel] = useState(0);
  const [error, setError] = useState("");
  const { visible: auth, setVisible: setAuth } = signInPrompt;
  const [minimized, setMinimized] = useState(true);
  useEffect(() => () => { if (image) URL.revokeObjectURL(image); }, [image]);
  const channels = ["Twitter", "Facebook", "LinkedIn", "WhatsApp", "Telegram", "WeChat"];


  function selectImage(file?: File) {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp", "image/svg+xml"].includes(file.type) || file.size > 8 * 1024 * 1024) {
      setError(vi ? "Chọn ảnh JPG, PNG, WebP hoặc SVG tối đa 8 MB." : "Choose a JPG, PNG, WebP or SVG image up to 8 MB.");
      return;
    }
    setError("");
    setImage(URL.createObjectURL(file));
  }
  function updateUrl(next: string) {
    setUrl(next);
    setAuth(false);
    setError("");
  }
  function save() {
    try {
      const destination = new URL(url.trim());
      if (!isRedirectUrl(url.trim()) || destination.href.length > 2000) throw new Error("invalid_url");
      const problem = optionError(advanced, "url", vi);
      if (problem) { setError(problem); return; }
      const draft = createInitialWizardState();
      draft.type = "url";
      draft.advanced = advanced;
      draft.name = title.trim() || destination.hostname;
      draft.contents.url.url = destination.href;
      if (!saveQrDraft(draft)) {
        setError(vi ? "Không lưu được bản nháp trên thiết bị này." : "Could not save the draft on this device.");
        return;
      }
      if (signedIn) return router.push(appHref(next, true));
      setAuth(true);
      setError("");
    } catch { setError(vi ? "Nhập URL website hợp lệ, bắt đầu bằng https:// hoặc http://." : "Enter a valid website URL starting with https:// or http://."); }
  }
  const next = `/${vi ? "" : "en/"}workspaces?resumeQr=1`;

  return <div className={`public-qr-editor ${styles.tool}`} data-testid="smartlink-tool">
    <h2 className="sr-only">{vi ? "Công cụ tạo liên kết thông minh" : "Smart-link generator"}</h2>
    <div className="public-qr-fields">
      <section className="public-qr-block">
        <h3 className="public-qr-heading"><span>1</span>{vi ? "Tạo liên kết thông minh từ URL website" : "Create a smart link from a website URL"}</h3>
        <HomeContentTypes active={type} choices={PUBLIC_URL_DESTINATIONS.filter(({ id }) => id !== "url" && id !== "youtube").map(({ id, name, logo }) => ({ id, label: name, logo }))} moreLogo="menu" shortcuts={[
          { id: "url", label: "URL WEBSITE", name: "URL website", logo: "link" },
          { id: "pdf", label: vi ? "TÀI LIỆU PDF" : "PDF DOCUMENT", name: "PDF", logo: "pdf" },
          { id: "app", label: "APP STORE / PLAY STORE", logo: "app-store-play-store" },
          { id: "forms", label: vi ? "BIỂU MẪU" : "FORMS", logo: "google-forms" },
          { id: "youtube", label: "YOUTUBE", name: "YouTube", logo: "youtube" },
        ]} onSelect={setType} />
        <div className={styles.fields}><label className="sr-only" htmlFor="smartlink-url">URL</label><input id="smartlink-url" type="url" value={url} placeholder={type === "youtube" ? "https://youtube.com/" : "https://website.com"} maxLength={2000} onChange={(event) => updateUrl(event.target.value)} /></div>
        <LinkTools url={url} advanced={advanced} onUrl={updateUrl} onAdvanced={(patch) => {
          setAdvanced((current) => ({ ...current, ...patch }));
          setAuth(false);
          setError("");
        }} />
      </section>
      <section className="public-qr-block">
        <h3 className="public-qr-heading"><span>2</span>{vi ? "Tùy chỉnh bản xem trước liên kết" : "Customize your link preview"}</h3>
        <div className={styles.fields}>
          <label htmlFor="smartlink-title">{vi ? "Tiêu đề" : "Title"}</label><input id="smartlink-title" value={title} maxLength={120} placeholder={vi ? "Nhập tiêu đề cho bản xem trước liên kết…" : "Enter a title for your link preview…"} onChange={(event) => { setTitle(event.target.value); setAuth(false); }} />
          <label htmlFor="smartlink-description">{vi ? "Mô tả" : "Description"}</label><textarea id="smartlink-description" value={description} maxLength={1000} placeholder={vi ? "Nhập mô tả cho bản xem trước liên kết…" : "Enter a description for your link preview…"} onChange={(event) => setDescription(event.target.value)} />
          <label className={styles.upload} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); selectImage(event.dataTransfer.files[0]); }}>
            <input type="file" accept="image/jpeg,image/png,image/webp,image/svg+xml" aria-label={vi ? "Chọn ảnh cho bản xem trước liên kết" : "Choose link preview image"} onChange={(event) => selectImage(event.target.files?.[0])} />
            {image ? <Image unoptimized width={640} height={360} src={image} alt={vi ? "Ảnh đã chọn" : "Selected image"} /> : <><UploadCloud size={28} /><span>{vi ? "Thả một tệp hoặc chọn một hình ảnh" : "Drop a file or choose an image"}</span><small>JPEG, JPG, PNG, WEBP, SVG</small></>}
          </label>
        </div>
      </section>
    </div>
    <aside className={`public-qr-preview ${styles.preview}`} data-minimized={minimized || undefined}>
      <button type="button" className="public-preview-toggle" aria-expanded={!minimized} aria-label={minimized ? (vi ? "Hiện xem trước" : "Show preview") : (vi ? "Ẩn xem trước" : "Hide preview")} onClick={() => setMinimized(!minimized)}>{minimized ? <Eye /> : <X />}</button>
      <p className={styles.previewLabel}><span>{channel === 0 ? "𝕏" : <Globe2 size={16} />}</span><span>{channels[channel]}</span></p>
      <div className={styles.phoneStage}><div className={styles.phone} data-channel={channel}>
        <div className={styles.phoneStatus}><span>12:42</span><span>▮▮▮ ▰</span></div><div className={styles.phoneNotch} />
        <div className={styles.phoneBrand} role="img" aria-label={channels[channel]}>{channel === 0 ? "𝕏" : channels[channel]}<span /></div>
        <div className={styles.socialUser}><i /><span /></div>
        <div className={styles.linkCard} data-empty={!title && !description && !image || undefined}>{image ? <Image unoptimized width={320} height={180} src={image} alt={vi ? "Ảnh xem trước liên kết" : "Link preview"} /> : <div className={styles.imagePlaceholder}><ImageIcon size={24} /></div>}<div><strong>{title || <i />}</strong><p>{description || <i />}</p>{url && <small>{url.replace(/^https?:\/\//, "")}</small>}</div></div>
        <div className={styles.socialLines}><span /><span /></div><div className={styles.phoneHome} />
      </div></div>
      <div className={styles.previewChoices} role="group" aria-label={vi ? "Nền tảng xem trước" : "Preview platform"}>{channels.map((name, index) => <button key={name} type="button" aria-label={name} aria-pressed={channel === index} onClick={() => setChannel(index)}><Image src={`/marketing/reference/preview-social-${index}.svg`} alt="" width={17} height={17} /></button>)}</div>
      {error && <p role="alert" className={styles.error}>{error}</p>}
      <button className={styles.primaryButton} type="button" onClick={save}><Link2 size={18} />{vi ? "Tạo liên kết thông minh" : "Create smart link"}</button>
      <Link className={styles.secondaryButton} href={`${vi ? "" : "/en"}/qr-code-analytics`}><ChartNoAxesCombined size={18} />{vi ? "Xem phân tích" : "View analytics"}</Link>
      {auth && <div role="status" className={styles.authNotice}><CheckCircle2 size={18} /><p>{vi ? "Bản nháp đã được giữ lại. Đăng nhập để lưu liên kết vào workspace." : "Your draft is saved. Sign in to save the link in your workspace."}</p><Link href={appHref(`/${vi ? "" : "en/"}login?next=${encodeURIComponent(next)}`, true)}>{vi ? "Đăng nhập" : "Sign in"}</Link></div>}
    </aside>
  </div>;
}
