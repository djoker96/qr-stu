"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { appOrigin, splitOrigins } from "@/lib/urls";
import { centered, cropImage, readPhoto, renderPreview, type Crop, type Photo } from "@/lib/qr-art/client";
import { artUrlError, themeUrl, type ArtStyle, type ArtTheme } from "@/lib/qr-art/shared";
import type { ArtAvailability, Provider } from "@/lib/qr-art/models";

const endpoint = (splitOrigins() ? appOrigin() : "") + "/api/qr-art";
type Generation = { signature: string; url: string; blend: number; id: string };
type Output = Generation & { base: string; png: string };

function useVerifiedPng(src: string, crop: Crop, url: string, style: ArtStyle | null, blend: number) {
  const job = useMemo(() => ({ src, crop, url, style, blend }), [src, crop, url, style, blend]);
  const [result, setResult] = useState<{ job: typeof job; png?: string; error?: string }>();
  useEffect(() => {
    if (!src || !url) return;
    const controller = new AbortController();
    let png: string | undefined;
    const timer = window.setTimeout(async () => {
      try {
        const output = await renderPreview(src, crop, { url, style, blend }, controller.signal);
        if (controller.signal.aborted) return;
        if (output.blob) png = URL.createObjectURL(output.blob);
        setResult({ job, png, error: output.error });
      } catch {
        if (!controller.signal.aborted) setResult({ job, error: "image" });
      }
    }, 160);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
      if (png) URL.revokeObjectURL(png);
    };
  }, [job, src, crop, url, style, blend]);
  // Invalidate synchronously on every input change, before the next effect.
  return result?.job === job ? result : undefined;
}

export function useArtQr(active: boolean, value: string) {
  const [theme, setTheme] = useState<ArtTheme | null>("monkey");
  const [photo, setPhoto] = useState<Photo>();
  const [crop, setCrop] = useState<Crop>(centered);
  const [style, setStyle] = useState<ArtStyle>("3d");
  const [blend, setBlend] = useState(65);
  const [ai, setAi] = useState(false);
  const [access, setAccess] = useState<ArtAvailability>();
  const [selected, setSelected] = useState<Provider>();
  const [error, setError] = useState("");
  const [pending, setPending] = useState<Generation>();
  const [output, setOutput] = useState<Output>();
  const [reading, setReading] = useState(false);
  const [sending, setSending] = useState(false);
  const [loginStarted, setLoginStarted] = useState(0);
  const readingId = useRef(0);
  const refreshId = useRef(0);
  const submitting = useRef(false);
  const provider = selected && access?.providers.includes(selected) ? selected : access?.providers[0];
  const url = value.trim();
  const source = theme ? themeUrl(theme) : photo?.src ?? "";
  const position = theme ? centered : crop;
  // Reaching the model's daily limit must not invalidate a paid result.
  const signature = JSON.stringify([source, position, style]);
  const busy = sending || Boolean(pending);
  const generated = ai && !busy && output?.signature === signature ? output : undefined;
  const exact = generated && generated.url === url && generated.blend === blend ? generated.png : undefined;
  const invalid = artUrlError(url);
  // An invalid upload must not put the previous photo back into the download.
  const uploadFailed = !ai && error === "image";
  const preview = useVerifiedPng(!active || invalid || exact || reading || uploadFailed ? "" : ai ? generated?.base ?? "" : source,
    ai ? centered : position, url, ai ? null : style, blend);
  const png = active && !reading && !invalid ? exact ?? preview?.png : undefined;

  const refresh = useCallback(async () => {
    const id = ++refreshId.current;
    try {
      const response = await fetch(endpoint, { credentials: "include", cache: "no-store" });
      if (!response.ok) throw new Error("unavailable");
      const data: ArtAvailability = await response.json();
      if (refreshId.current !== id) return;
      setAccess(data);
      if (data.quota) setLoginStarted(0);
    } catch {
      if (refreshId.current === id) setAccess({ providers: [], quota: null });
    }
  }, []);

  useEffect(() => {
    if (!active) return;
    void refresh();
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [active, refresh]);

  // The login tab can close without firing focus on the editor.
  useEffect(() => {
    if (!active || !ai || !loginStarted) return;
    const timer = window.setInterval(() => {
      if (Date.now() - loginStarted > 180_000) window.clearInterval(timer);
      else if (!document.hidden) void refresh();
    }, 2000);
    return () => window.clearInterval(timer);
  }, [active, ai, loginStarted, refresh]);

  useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo.src);
  }, [photo]);

  async function upload(file?: File) {
    if (!file) return;
    const id = ++readingId.current;
    setReading(true);
    setError("");
    try {
      const image = await readPhoto(file);
      if (id !== readingId.current) { URL.revokeObjectURL(image.src); return; }
      setPhoto(image);
      setCrop(centered);
      setTheme(null);
    } catch { if (id === readingId.current) setError("image"); }
    finally { if (id === readingId.current) setReading(false); }
  }

  // Retry the status check, never the chargeable generation.
  useEffect(() => {
    if (!pending) return;
    let stopped = false;
    const start = Date.now();
    const until = start + 220_000;
    let timer: number;
    const poll = async () => {
      try {
        const res = await fetch(`${endpoint}?id=${pending.id}`, { credentials: "include", cache: "no-store" });
        const data = await res.json();
        if (stopped) return;
        const awaitingReservation = res.status === 404 && Date.now() - start < 8_000;
        if ((awaitingReservation || data.status === "pending" || res.status >= 500) && Date.now() < until) {
          timer = window.setTimeout(poll, 1800);
          return;
        }
        if (data.status === "success" && data.base && data.png) {
          setOutput({ ...pending, base: `data:image/png;base64,${data.base}`, png: `data:image/png;base64,${data.png}` });
        } else setError(data.status === "failed" ? "failed" : "unavailable");
      } catch {
        if (stopped) return;
        if (Date.now() < until) { timer = window.setTimeout(poll, 2400); return; }
        setError("unavailable");
      }
      setPending(undefined);
      void refresh();
    };
    timer = window.setTimeout(poll, 1000);
    return () => { stopped = true; window.clearTimeout(timer); };
  }, [pending, refresh]);

  async function generate() {
    if (submitting.current || !ai || !provider || !access?.quota?.remaining || invalid || pending || reading) return;
    submitting.current = true;
    setSending(true);
    setError("");
    const id = crypto.randomUUID();
    const request = { id, url, blend, signature };
    try {
      const ctx = await cropImage(source, position);
      const image = ctx.canvas.toDataURL("image/png").split(",")[1];
      // A gateway error or lost response can still mean a job was accepted.
      const res = await fetch(endpoint, { credentials: "include", method: "POST",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, url, blend, style, provider, image }) })
        .catch(() => null);
      if (!res || res.ok || res.status >= 500) setPending(request);
      else {
        const { error } = await res.json();
        setError(["image", "busy", "exhausted"].includes(error) ? error : "unavailable");
        void refresh();
      }
    } catch { setError("unavailable"); }
    finally { submitting.current = false; setSending(false); }
  }

  const status = uploadFailed ? "image" : reading ? "checking" : invalid ?? (png ? "verified" : ai && !generated
    ? busy ? "generating" : "waiting" : preview?.error ?? "checking");
  return {
    theme, photo, crop, style, blend, ai, access, provider, error, busy, status, png, source, position, reading,
    canGenerate: !invalid && !busy && !reading && !!provider && !!access?.quota?.remaining,
    choose: (choice: ArtTheme | null) => { setTheme(choice); setError(""); },
    setStyle, setCrop, setBlend, setSelected, setAi: (value: boolean) => { setError(""); setAi(value); },
    startLogin: () => setLoginStarted(Date.now()), generate, upload,
  };
}

export type ArtEditor = ReturnType<typeof useArtQr>;
