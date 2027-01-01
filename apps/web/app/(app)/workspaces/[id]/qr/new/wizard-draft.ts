import { isRedirectUrl, isRule, MAX_REDIRECT_RULES } from "@qr/qr-core/route-matching";
import { readQrBackground, type QrDesign } from "@qr/qr-core/design";
import { isPendingArtwork, type PendingArtwork } from "@/lib/qr-artwork";
import {
  createInitialWizardState,
  validateWizardContent,
  type QrContentType,
  type UploadedAsset,
  type WizardContents,
  type WizardState,
} from "./wizard-model";

const TYPES = new Set<QrContentType>(["url", "pdf", "links", "bio", "landing", "vcard", "gallery", "menu", "app", "coupon", "wifi", "social"]);
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

function cloneValue(value: unknown, depth = 0): unknown {
  if (depth > 8) return undefined;
  if (typeof value === "string") return value.slice(0, 2_000);
  if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
  if (typeof value === "boolean" || value === null) return value;
  if (Array.isArray(value)) return value.slice(0, 100).map((item) => cloneValue(item, depth + 1));
  return isRecord(value)
    ? Object.fromEntries(Object.entries(value).slice(0, 100).map(([key, item]) => [key, cloneValue(item, depth + 1)]))
    : undefined;
}

function asset(value: unknown): UploadedAsset | undefined {
  if (!isRecord(value) || typeof value.id !== "string" || typeof value.name !== "string" || typeof value.mimeType !== "string" || typeof value.sizeBytes !== "number" || !Number.isFinite(value.sizeBytes) || typeof value.url !== "string") return undefined;
  return { id: value.id.slice(0, 200), name: value.name.slice(0, 200), mimeType: value.mimeType.slice(0, 120), sizeBytes: value.sizeBytes, url: value.url.slice(0, 2_000) };
}

function merge(template: unknown, value: unknown, depth = 0): unknown {
  if (depth > 8) return template;
  if (typeof template === "string") return typeof value === "string" ? value.slice(0, 2_000) : template;
  if (typeof template === "number") return typeof value === "number" && Number.isFinite(value) ? value : template;
  if (typeof template === "boolean") return typeof value === "boolean" ? value : template;
  if (template === undefined) return asset(value);
  if (Array.isArray(template)) {
    if (!Array.isArray(value)) return template;
    if (template.length && isRecord(template[0]) && typeof template[0].type === "string") return cloneValue(value, depth + 1);
    return template.length ? value.slice(0, 100).map((item) => merge(template[0], item, depth + 1)) : cloneValue(value, depth + 1);
  }
  if (!isRecord(template) || !isRecord(value)) return template;
  return Object.fromEntries(Object.entries(template).map(([key, fallback]) => [key, merge(fallback, value[key], depth + 1)]));
}

export type WizardDraft = WizardState & { pendingArtwork?: PendingArtwork };

export function draftWizardState(value: Record<string, unknown>, allowedTypes: readonly string[] | "all" = "all"): WizardDraft | null {
  const type = value.type;
  if (typeof type !== "string" || !TYPES.has(type as QrContentType) || (allowedTypes !== "all" && !allowedTypes.includes(type)) || typeof value.name !== "string" || !isRecord(value.contents) || !isRecord(value.contents[type])) return null;

  // Do not let merge truncate a URL or substitute the sample URL for an invalid draft.
  if (type === "url") {
    const url = value.contents[type].url;
    if (typeof url !== "string" || url.length > 2000 || !isRedirectUrl(url.trim())) return null;
  }
  const fallback = isRecord(value.advanced) ? value.advanced.fallbackUrl : undefined;
  if (fallback && (!isRedirectUrl(fallback) || fallback.length > 2000)) return null;

  const state: WizardDraft = createInitialWizardState();
  if (value.pendingArtwork !== undefined) {
    if (!isPendingArtwork(value.pendingArtwork)) return null;
    state.pendingArtwork = value.pendingArtwork;
  }
  state.type = type as QrContentType;
  state.name = value.name.slice(0, 120);
  state.contents = merge(state.contents, value.contents) as WizardContents;
  const rules = isRecord(value.advanced) ? value.advanced.rules : undefined;
  if (rules !== undefined && (!Array.isArray(rules) || rules.length > MAX_REDIRECT_RULES ||
    !rules.every((rule) => isRule(rule) && rule.destination.length <= 2000))) return null;
  state.advanced = merge(state.advanced, value.advanced) as WizardState["advanced"];
  state.advanced.password = "";
  state.contents.wifi.password = "";
  state.contents.wifi.identity = "";
  state.contents.wifi.anonymousIdentity = "";

  if (isRecord(value.design)) {
    // Public drafts cannot authorize access to IDs in the destination workspace.
    const { backgroundTemplate, backgroundOpacity } = value.design;
    state.design = {
      ...merge(state.design, value.design) as QrDesign,
      ...readQrBackground({ backgroundTemplate, backgroundOpacity }, !!state.pendingArtwork?.background),
    };
    const size = state.design.logoSize;
    if (size !== undefined && (size < 0.1 || size > 0.4)) state.design.logoSize = 0.22;
    if (isRecord(value.design.gradient)) {
      const gradient = merge({ type: "linear", color: "#0f766e", rotation: 45 }, value.design.gradient);
      if (isRecord(gradient)) state.design.gradient = gradient as QrDesign["gradient"];
    }
  }

  try {
    validateWizardContent(state.type, state.contents);
    return state;
  } catch {
    return null;
  }
}
