"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale } from "next-intl";
import { appHref, appOrigin } from "@/lib/urls";
import { QR_DRAFT_STORAGE_KEY, sanitizeQrDraft } from "@/lib/qr-draft";

export default function TransferPage() {
  const vi = useLocale() === "vi";
  const started = useRef(false);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState("");
  const [skip, setSkip] = useState("");
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const params = new URLSearchParams(location.search);
    const fragment = new URLSearchParams(location.hash.slice(1));
    const next = params.get("next") ?? "/";
    setRetry(appHref(next, params.get("draft") === "1"));
    setSkip(new URL(`/api/handoff/cancel?next=${encodeURIComponent(next)}`, appOrigin()).href);
    history.replaceState(null, "", "/transfer");
    async function post(action: string, body: object) {
      const response = await fetch(`/api/handoff/${action}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      if (!response.ok) throw new Error("transfer_failed");
      return response.json();
    }
    async function transfer() {
      if (params.has("failed")) throw new Error("transfer_failed");
      if (params.has("request")) {
        const draft = params.get("draft") === "1" ? localStorage.getItem(QR_DRAFT_STORAGE_KEY) : null;
        const result = await post("offer", { request: params.get("request"), draft });
        location.replace(result.url);
      } else if (fragment.has("code")) {
        const result = await post("consume", { code: fragment.get("code") });
        if (result.draft) {
          const draft = sanitizeQrDraft(result.draft);
          if (!draft) throw new Error("invalid_draft");
          localStorage.setItem(QR_DRAFT_STORAGE_KEY, draft);
        }
        location.replace(result.url);
      } else if (fragment.has("ack")) {
        const result = await post("ack", { code: fragment.get("ack") });
        if (result.draftHash) {
          const raw = localStorage.getItem(QR_DRAFT_STORAGE_KEY);
          if (raw) {
            const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw));
            const hash = Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
            if (hash === result.draftHash) localStorage.removeItem(QR_DRAFT_STORAGE_KEY);
          }
        }
        location.replace(result.url);
      } else throw new Error("missing_code");
    }
    void transfer().catch(() => setFailed(true));
  }, []);
  return <main id="content" className="mx-auto max-w-lg p-8" aria-live="polite">
    <h1 className="text-xl font-semibold">{failed ? (vi ? "Không thể tiếp tục" : "Unable to continue") : (vi ? "Đang chuyển tới ứng dụng…" : "Opening the app…")}</h1>
    {failed && <><p className="my-4">{vi ? "Bản nháp nguồn vẫn được giữ lại." : "Your source draft is still saved."}</p>
      <a className="mr-6 underline" href={retry}>{vi ? "Thử lại" : "Retry"}</a><a className="underline" href={skip}>{vi ? "Tiếp tục" : "Continue"}</a></>}
  </main>;
}
