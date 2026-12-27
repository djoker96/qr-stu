export const ART_SIZE = 1200;
export const ART_MAX_BYTES = 8 * 1024 * 1024;
export const ART_STYLES = ["3d", "anime", "cyberpunk", "realistic", "oil", "minimal"] as const;
export type ArtStyle = typeof ART_STYLES[number];
export const ART_THEMES = [
  "monkey", "trex", "tiger", "dragon", "panda", "eagle", "wolf",
  "sakura", "koi", "volcano", "temple", "galaxy", "wave", "robot",
] as const;
export type ArtTheme = typeof ART_THEMES[number];

export function themeUrl(theme: ArtTheme) {
  return `/marketing/home/qr-art/${theme}.webp`;
}

export type ArtInput = {
  url: string;
  source: Uint8ClampedArray;
  blend: number;
  // The AI returns a styled image. Do not apply a second local filter.
  style: ArtStyle | null;
};

export type ArtResult =
  | { ok: true; pixels: Uint8ClampedArray<ArrayBuffer> }
  | { ok: false; error: "invalid" | "long" | "contrast" };

export function artUrlError(url: string) {
  if (!/^https?:\/\//i.test(url) || /[\u0000-\u0020]/.test(url) || !URL.canParse(url)) return "invalid";
  // Keep modules readable in the 256px verification image.
  if (new TextEncoder().encode(url).length > 500) return "long";
  return null;
}
