import type { QrContentType, WizardContents } from "./wizard-model";
import { parseUtmUrl } from "./utm";

function websiteName(value: string): string {
  const input = value.trim();
  const url = parseUtmUrl(input) ?? (/^[^/:?#@\s]+\.[^/:?#@\s]+(?:[/?#:]|$)/.test(input)
    ? parseUtmUrl(`https://${input}`)
    : null);
  if (!url) return "";

  const host = url.hostname.replace(/^www\./, "").replace(/\.$/, "");
  if (/^[\d.]+$/.test(host) || host.startsWith("[")) return host;
  const parts = host.split(".");
  // Keep the site name for common two-part suffixes such as .com.vn and .co.uk.
  const twoPart = parts.length > 2 && parts.at(-1)?.length === 2 &&
    /^(com|co|net|org|gov|edu|ac)$/i.test(parts.at(-2)!);
  return parts.at(twoPart ? -3 : -2) ?? "";
}

function nameParts(type: QrContentType, contents: WizardContents): [string, string] {
  switch (type) {
    case "url": return ["QR-web", websiteName(contents.url.url)];
    case "pdf": return ["PDF", contents.pdf.title];
    case "links": return ["Links", contents.links.title];
    case "bio": return ["Bio", contents.bio.title];
    case "landing": return ["Landing", contents.landing.title];
    case "gallery": return ["Gallery", contents.gallery.title];
    case "vcard": return ["vCard", `${contents.vcard.firstName} ${contents.vcard.lastName}`];
    case "menu": return ["Menu", contents.menu.restaurantName];
    case "app": return ["App", contents.app.appName];
    case "coupon": return ["Coupon", contents.coupon.title];
    case "wifi": return ["WiFi", contents.wifi.ssid];
    case "social": return ["Social", contents.social.title];
  }
}

export function suggestQrName(type: QrContentType, contents: WizardContents): string {
  const [prefix, value] = nameParts(type, contents);
  const slug = value.toLowerCase().normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .replaceAll("đ", "d")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-/, "")
    .slice(0, 120 - prefix.length - 1)
    .replace(/-$/, "");
  return slug ? `${prefix}-${slug}` : "";
}
