"use client";

import { useCallback, useRef, useState } from "react";
import type { QrDesign } from "@qr/qr-core/design";
import { artworkFile, type ArtworkKind, type PendingArtwork } from "@/lib/qr-artwork";
import { uploadWorkspaceAsset } from "./content-forms";
import type { UploadedAsset } from "./wizard-model";

export function useDesignArtwork(workspaceId: string) {
  const [images, setImages] = useState<PendingArtwork>({});
  const [busy, setBusy] = useState(false);
  const uploaded = useRef<Partial<Record<ArtworkKind, {
    workspaceId: string;
    source: string;
    asset: UploadedAsset;
  }>>>({});

  function setImage(kind: ArtworkKind, source?: string) {
    delete uploaded.current[kind];
    setImages((current) => {
      const next = { ...current };
      if (source) next[kind] = source;
      else delete next[kind];
      return next;
    });
  }

  // Save only after explicit confirmation. Retain successful uploads across
  // failures of the second upload or the subsequent QR request.
  async function upload(kind: ArtworkKind, source: string) {
    const cached = uploaded.current[kind];
    if (cached?.source === source && cached.workspaceId === workspaceId) return cached.asset;
    const asset = await uploadWorkspaceAsset(workspaceId, artworkFile(source, kind));
    uploaded.current[kind] = { workspaceId, source, asset };
    return asset;
  }

  async function save(design: QrDesign) {
    if (!workspaceId) throw new Error("workspace_required");
    const saved = { ...design };
    if (images.background) {
      const background = await upload("background", images.background);
      saved.backgroundFileId = background.id;
      delete saved.backgroundTemplate;
    }
    const logo = images.logo ? await upload("logo", images.logo) : undefined;
    if (logo) saved.logoFileId = logo.id;
    return { design: saved, logo };
  }

  const reset = useCallback((next: PendingArtwork = {}) => {
    uploaded.current = {};
    setImages(next);
  }, []);

  return { images, setImage, busy, setBusy, save, reset };
}

export type DesignArtwork = ReturnType<typeof useDesignArtwork>;
