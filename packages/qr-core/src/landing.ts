/**
 * Landing page builder — block types + HTML rendering engine.
 *
 * QR type "landing" renders a self-hosted HTML page instead of redirecting.
 * Blocks are stored in qrCodes.content.blocks as jsonb.
 */

// ─── Block Types ────────────────────────────────────────────

export type BlockType = "hero" | "text" | "image" | "button" | "social" | "divider" | "html";

export interface HeroBlock {
  type: "hero";
  title: string;
  subtitle: string;
  background: string; // hex color or image URL
  textColor: string;
}

export interface TextBlock {
  type: "text";
  content: string; // markdown or plain text
  align: "left" | "center" | "right";
}

export interface ImageBlock {
  type: "image";
  src: string;
  alt: string;
  width: number;
  height: number;
}

export interface ButtonBlock {
  type: "button";
  text: string;
  url: string;
  style: "solid" | "outline" | "ghost";
  color: string;
}

export interface SocialBlock {
  type: "social";
  links: { platform: string; url: string }[];
}

export interface DividerBlock {
  type: "divider";
  style: "solid" | "dashed" | "dotted";
}

export interface HtmlBlock {
  type: "html";
  html: string;
}

export type LandingBlock = HeroBlock | TextBlock | ImageBlock | ButtonBlock | SocialBlock | DividerBlock | HtmlBlock;

export interface LandingPage {
  title: string;
  blocks: LandingBlock[];
  theme: {
    fontFamily: string;
    bgColor: string;
    textColor: string;
  };
}

// ─── Rendering ──────────────────────────────────────────────

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function safeColor(value: string, fallback: string): string {
  return /^#[0-9a-f]{3,8}$/i.test(value) ? value : fallback;
}

function safeFontFamily(value: string): string {
  const allowed = new Set(["Arial", "Inter", "Georgia", "system-ui", "sans-serif", "serif", "monospace"]);
  return allowed.has(value) ? value : "Inter, system-ui, sans-serif";
}

function safeExternalUrl(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function renderBlocks(blocks: LandingBlock[], theme: LandingPage["theme"]): string {
  return blocks.map((block) => renderBlock(block, theme)).join("\n");
}

function renderBlock(block: LandingBlock, theme: LandingPage["theme"]): string {
  switch (block.type) {
    case "hero":
      return `<div style="padding:60px 20px;text-align:center;background:${safeColor(block.background, "#2563eb")};color:${safeColor(block.textColor, "#ffffff")}">
        <h1 style="font-size:2em;margin:0 0 12px;font-weight:700">${escapeHtml(block.title)}</h1>
        <p style="font-size:1.1em;margin:0;opacity:0.9">${escapeHtml(block.subtitle)}</p>
      </div>`;
    case "text":
      return `<div style="padding:20px;text-align:${["left", "center", "right"].includes(block.align) ? block.align : "left"};color:${safeColor(theme.textColor, "#111111")}">
        <p style="margin:0;line-height:1.6;white-space:pre-wrap">${escapeHtml(block.content)}</p>
      </div>`;
    case "image": {
      const src = safeExternalUrl(block.src);
      return `<div style="padding:20px;text-align:center">${src
        ? `<img src="${escapeHtml(src)}" alt="${escapeHtml(block.alt)}" style="max-width:100%;height:auto;border-radius:8px" />`
        : `<span>${escapeHtml(block.alt)}</span>`}
      </div>`;
    }
    case "button":
      return `<div style="padding:10px 20px;text-align:center">
        <a href="${escapeHtml(safeExternalUrl(block.url) ?? "#")}" style="display:inline-block;padding:12px 32px;border-radius:8px;text-decoration:none;font-weight:600;font-size:1em;${
          block.style === "solid"
            ? `background:${safeColor(block.color, "#2563eb")};color:#fff`
            : block.style === "outline"
            ? `border:2px solid ${safeColor(block.color, "#2563eb")};color:${safeColor(block.color, "#2563eb")}`
            : `color:${safeColor(block.color, "#2563eb")}`
        }">${escapeHtml(block.text)}</a>
      </div>`;
    case "social":
      return `<div style="padding:20px;text-align:center;display:flex;justify-content:center;gap:12px">
        ${block.links.map((l) => `<a href="${escapeHtml(safeExternalUrl(l.url) ?? "#")}" target="_blank" rel="noopener noreferrer" style="display:inline-flex;align-items:center;gap:4px;padding:8px 16px;border-radius:6px;background:#f0f0f0;text-decoration:none;color:#333;font-size:14px">${escapeHtml(l.platform)}</a>`).join("")}
      </div>`;
    case "divider":
      return `<div style="padding:10px 20px"><hr style="border:none;border-top:1px ${block.style};border-color:#ddd;margin:0" /></div>`;
    case "html":
      return `<div style="padding:20px;white-space:pre-wrap">${escapeHtml(block.html)}</div>`;
    default:
      return "";
  }
}

export function renderLandingPage(page: LandingPage): string {
  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(page.title)}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: ${safeFontFamily(page.theme.fontFamily)};
      background: ${safeColor(page.theme.bgColor, "#ffffff")};
      color: ${safeColor(page.theme.textColor, "#111111")};
      min-height: 100vh;
      display: flex;
      flex-direction: column;
    }
    a { color: inherit; }
    img { max-width: 100%; }
  </style>
</head>
<body>
  ${renderBlocks(page.blocks, page.theme)}
</body>
</html>`;
}
