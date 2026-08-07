// Encode nội dung QR theo loại. Trả string để render/encode trực tiếp (static)
// hoặc lưu cho dynamic. Validate thủ công (repo không dùng zod).

export type ContentType =
  | "url"
  | "text"
  | "phone"
  | "sms"
  | "email"
  | "wifi"
  | "vcard"
  | "file"
  | "landing";

const SUPPORTED: ContentType[] = ["url", "text", "phone", "sms", "email", "wifi", "vcard", "file", "landing"];

export class UnsupportedContentTypeError extends Error {
  constructor(public contentType: string) {
    super(`content type chưa hỗ trợ: ${contentType}`);
    this.name = "UnsupportedContentTypeError";
  }
}

export class ContentValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ContentValidationError";
  }
}

export type ContentFields = Record<string, unknown>;

const HOSTED_CONTENT_TYPES = new Set(["links", "bio", "landing", "pdf", "gallery", "vcard", "menu", "app", "coupon", "social"]);

export function isHostedContentType(contentType: string): boolean {
  return HOSTED_CONTENT_TYPES.has(contentType);
}

export function collectContentFileIds(fields: ContentFields): string[] {
  const ids = new Set<string>();

  function visit(value: unknown, key = ""): void {
    const normalizedKey = key.toLowerCase();
    if (normalizedKey.endsWith("fileid") && typeof value === "string" && value) {
      ids.add(value);
      return;
    }
    if (normalizedKey.endsWith("fileids") && Array.isArray(value)) {
      for (const id of value) if (typeof id === "string" && id) ids.add(id);
      return;
    }
    if (Array.isArray(value)) {
      for (const item of value) visit(item);
      return;
    }
    if (value && typeof value === "object") {
      for (const [childKey, child] of Object.entries(value as Record<string, unknown>)) {
        visit(child, childKey);
      }
    }
  }

  visit(fields);
  return [...ids];
}

function httpUrl(value: unknown, field: string): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new ContentValidationError(`thiếu field '${field}'`);
  }
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") throw new Error();
  } catch {
    throw new ContentValidationError(`field '${field}' phải là URL http/https`);
  }
  return value;
}

function requiredText(value: unknown, field: string, max = 4000): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new ContentValidationError(`thiếu field '${field}'`);
  }
  if (value.length > max) throw new ContentValidationError(`field '${field}' quá dài`);
  return value;
}

function optionalText(value: unknown, field: string, max = 4000): void {
  if (value === undefined || value === null || value === "") return;
  if (typeof value !== "string" || value.length > max) {
    throw new ContentValidationError(`field '${field}' không hợp lệ`);
  }
}

function optionalHexColor(value: unknown, field: string): void {
  if (value === undefined || value === null) return;
  if (typeof value !== "string" || !/^#[0-9a-f]{6}$/i.test(value)) {
    throw new ContentValidationError(`field '${field}' phải là màu hex`);
  }
}

function optionalEmail(value: unknown, field: string): void {
  if (value === undefined || value === null || value === "") return;
  if (typeof value !== "string" || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)) {
    throw new ContentValidationError(`field '${field}' không phải email hợp lệ`);
  }
}

function validateContactFields(value: unknown): void {
  if (value === undefined) return;
  if (!Array.isArray(value) || value.length > 30) {
    throw new ContentValidationError("contactFields phải là danh sách tối đa 30 phần tử");
  }
  for (const [index, item] of value.entries()) {
    if (!item || typeof item !== "object") throw new ContentValidationError(`contactFields[${index}] không hợp lệ`);
    const field = item as Record<string, unknown>;
    requiredText(field.label, `contactFields[${index}].label`, 120);
    requiredText(field.value, `contactFields[${index}].value`, 1000);
  }
}

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function validateSocialList(value: unknown): void {
  if (value === undefined) return;
  if (!Array.isArray(value) || value.length > 30) {
    throw new ContentValidationError("socials phải là danh sách tối đa 30 phần tử");
  }
  for (const [index, item] of value.entries()) {
    if (!item || typeof item !== "object") throw new ContentValidationError(`socials[${index}] không hợp lệ`);
    const social = item as Record<string, unknown>;
    requiredText(social.platform, `socials[${index}].platform`, 40);
    httpUrl(social.url, `socials[${index}].url`);
  }
}

export function validateHostedContent(contentType: string, fields: ContentFields): void {
  if (contentType === "bio" || contentType === "links") {
    requiredText(fields.title, "title", 160);
    optionalText(fields.description, "description");
    optionalText(fields.avatarFileId, "avatarFileId", 80);
    optionalText(fields.coverFileId, "coverFileId", 80);
    if (contentType === "links") optionalHexColor(fields.headerColor, "headerColor");
    if (contentType === "bio") {
      optionalText(fields.profession, "profession", 160);
      optionalText(fields.phone, "phone", 80);
      optionalEmail(fields.email, "email");
      optionalText(fields.address, "address", 500);
      if (fields.website !== undefined && fields.website !== "") httpUrl(fields.website, "website");
      optionalHexColor(fields.contactButtonColor, "contactButtonColor");
      optionalHexColor(fields.contactIconColor, "contactIconColor");
      validateContactFields(fields.contactFields);
    }
    const links = fields.links === undefined && contentType === "bio" ? [] : fields.links;
    if (
      !Array.isArray(links) ||
      (contentType === "links" && links.length < 1) ||
      links.length > 50
    ) {
      throw new ContentValidationError(
        contentType === "links"
          ? "links phải có từ 1 đến 50 phần tử"
          : "links phải là danh sách tối đa 50 phần tử",
      );
    }
    for (const [index, item] of links.entries()) {
      if (!item || typeof item !== "object") throw new ContentValidationError(`links[${index}] không hợp lệ`);
      const link = item as Record<string, unknown>;
      requiredText(link.label, `links[${index}].label`, 120);
      httpUrl(link.url, `links[${index}].url`);
    }
    validateSocialList(fields.socials);
    return;
  }

  if (contentType === "landing") {
    requiredText(fields.title, "title", 160);
    if (!Array.isArray(fields.blocks) || fields.blocks.length > 50) {
      throw new ContentValidationError("blocks phải là danh sách tối đa 50 widget");
    }
    for (const [index, value] of fields.blocks.entries()) {
      if (!value || typeof value !== "object") throw new ContentValidationError(`blocks[${index}] không hợp lệ`);
      const block = value as Record<string, unknown>;
      const prefix = `blocks[${index}]`;
      const type = requiredText(block.type, `${prefix}.type`, 20);
      switch (type) {
        case "hero":
          requiredText(block.title, `${prefix}.title`, 160);
          optionalText(block.subtitle, `${prefix}.subtitle`, 500);
          optionalText(block.background, `${prefix}.background`, 20);
          optionalText(block.textColor, `${prefix}.textColor`, 20);
          break;
        case "text":
          requiredText(block.content, `${prefix}.content`);
          if (block.align !== undefined && !["left", "center", "right"].includes(String(block.align))) throw new ContentValidationError(`${prefix}.align không hợp lệ`);
          break;
        case "image":
          if (!block.fileId && !block.src) throw new ContentValidationError(`${prefix} cần fileId hoặc src`);
          optionalText(block.fileId, `${prefix}.fileId`, 80);
          if (!block.fileId && block.src !== undefined && block.src !== "") httpUrl(block.src, `${prefix}.src`);
          requiredText(block.alt, `${prefix}.alt`, 240);
          break;
        case "button":
          requiredText(block.text, `${prefix}.text`, 120);
          httpUrl(block.url, `${prefix}.url`);
          if (!["solid", "outline", "ghost"].includes(String(block.style))) throw new ContentValidationError(`${prefix}.style không hợp lệ`);
          optionalText(block.color, `${prefix}.color`, 20);
          break;
        case "links":
          optionalText(block.title, `${prefix}.title`, 160);
          validateLandingLinks(block.links, `${prefix}.links`);
          break;
        case "social":
          validateLandingLinks(block.links, `${prefix}.links`, 30, "platform");
          break;
        case "gallery":
          if (!Array.isArray(block.imageFileIds) || block.imageFileIds.length < 1 || block.imageFileIds.length > 10) throw new ContentValidationError(`${prefix}.imageFileIds phải có từ 1 đến 10 phần tử`);
          for (const [imageIndex, fileId] of block.imageFileIds.entries()) requiredText(fileId, `${prefix}.imageFileIds[${imageIndex}]`, 80);
          optionalText(block.title, `${prefix}.title`, 160);
          break;
        case "video":
          requiredText(block.title, `${prefix}.title`, 160);
          requiredText(block.provider, `${prefix}.provider`, 20);
          if (!["youtube", "vimeo"].includes(String(block.provider))) throw new ContentValidationError(`${prefix}.provider không hợp lệ`);
          validateEmbedUrl(block.url, String(block.provider), `${prefix}.url`);
          break;
        case "divider":
          if (!["solid", "dashed", "dotted"].includes(String(block.style))) throw new ContentValidationError(`${prefix}.style không hợp lệ`);
          break;
        case "spacer":
          if (!["small", "medium", "large"].includes(String(block.size))) throw new ContentValidationError(`${prefix}.size không hợp lệ`);
          break;
        case "form":
          requiredText(block.title, `${prefix}.title`, 160);
          if (!["typeform", "google-forms"].includes(String(block.provider))) throw new ContentValidationError(`${prefix}.provider không hợp lệ`);
          validateEmbedUrl(block.url, String(block.provider), `${prefix}.url`);
          break;
        case "map":
          requiredText(block.title, `${prefix}.title`, 160);
          if (block.provider !== "google") throw new ContentValidationError(`${prefix}.provider không hợp lệ`);
          validateEmbedUrl(block.url, "google-maps", `${prefix}.url`);
          break;
        case "html":
          // Legacy records remain readable; the renderer escapes this value and
          // the new editor intentionally does not offer raw HTML.
          optionalText(block.html, `${prefix}.html`);
          break;
        default:
          throw new ContentValidationError(`${prefix}.type không được hỗ trợ`);
      }
    }
    return;
  }

  if (contentType === "social") {
    requiredText(fields.title, "title", 160);
    optionalText(fields.description, "description");
    if (fields.imageFileIds !== undefined) {
      if (!Array.isArray(fields.imageFileIds) || fields.imageFileIds.length > 10) {
        throw new ContentValidationError("imageFileIds tối đa 10 phần tử");
      }
      for (const [index, fileId] of fields.imageFileIds.entries()) {
        requiredText(fileId, `imageFileIds[${index}]`, 80);
      }
    }
    if (!Array.isArray(fields.socials) || fields.socials.length < 1) {
      throw new ContentValidationError("socials cần ít nhất 1 phần tử");
    }
    validateSocialList(fields.socials);
    return;
  }

  if (contentType === "coupon") {
    requiredText(fields.title, "title", 160);
    optionalText(fields.imageFileId, "imageFileId", 80);
    optionalText(fields.barcodeFileId, "barcodeFileId", 80);
    optionalText(fields.company, "company", 160);
    optionalText(fields.description, "description");
    optionalText(fields.badge, "badge", 80);
    optionalText(fields.revealLabel, "revealLabel", 80);
    optionalText(fields.code, "code", 160);
    if (!fields.code && !fields.barcodeFileId) {
      throw new ContentValidationError("coupon cần code hoặc barcodeFileId");
    }
    if (fields.validUntil !== undefined && fields.validUntil !== "") {
      const date = requiredText(fields.validUntil, "validUntil", 10);
      if (!isValidIsoDate(date)) {
        throw new ContentValidationError("validUntil không hợp lệ");
      }
    }
    optionalText(fields.terms, "terms");
    optionalText(fields.ctaLabel, "ctaLabel", 80);
    if (fields.ctaUrl !== undefined && fields.ctaUrl !== "") httpUrl(fields.ctaUrl, "ctaUrl");
    optionalText(fields.address, "address", 500);
    return;
  }

  if (contentType === "app") {
    requiredText(fields.appName, "appName", 160);
    optionalText(fields.developer, "developer", 160);
    optionalText(fields.logoFileId, "logoFileId", 80);
    optionalText(fields.description, "description");
    if (fields.websiteUrl !== undefined && fields.websiteUrl !== "") httpUrl(fields.websiteUrl, "websiteUrl");
    if (!Array.isArray(fields.stores) || fields.stores.length < 1 || fields.stores.length > 3) {
      throw new ContentValidationError("stores phải có từ 1 đến 3 phần tử");
    }
    const platforms = new Set<string>();
    for (const [index, value] of fields.stores.entries()) {
      if (!value || typeof value !== "object") throw new ContentValidationError(`stores[${index}] không hợp lệ`);
      const store = value as Record<string, unknown>;
      const platform = requiredText(store.platform, `stores[${index}].platform`, 20);
      if (!["apple", "google", "amazon"].includes(platform) || platforms.has(platform)) {
        throw new ContentValidationError(`stores[${index}].platform không hợp lệ`);
      }
      platforms.add(platform);
      httpUrl(store.url, `stores[${index}].url`);
    }
    return;
  }

  if (contentType === "menu") {
    requiredText(fields.restaurantName, "restaurantName", 160);
    optionalText(fields.description, "description");
    optionalText(fields.logoFileId, "logoFileId", 80);
    if (!Array.isArray(fields.sections) || fields.sections.length < 1 || fields.sections.length > 20) {
      throw new ContentValidationError("sections phải có từ 1 đến 20 phần tử");
    }
    let itemCount = 0;
    for (const [sectionIndex, sectionValue] of fields.sections.entries()) {
      if (!sectionValue || typeof sectionValue !== "object") {
        throw new ContentValidationError(`sections[${sectionIndex}] không hợp lệ`);
      }
      const section = sectionValue as Record<string, unknown>;
      requiredText(section.name, `sections[${sectionIndex}].name`, 120);
      optionalText(section.description, `sections[${sectionIndex}].description`, 500);
      if (!Array.isArray(section.items) || section.items.length < 1) {
        throw new ContentValidationError(`sections[${sectionIndex}].items không được rỗng`);
      }
      itemCount += section.items.length;
      if (itemCount > 100) throw new ContentValidationError("thực đơn tối đa 100 món");
      for (const [itemIndex, itemValue] of section.items.entries()) {
        if (!itemValue || typeof itemValue !== "object") {
          throw new ContentValidationError(`sections[${sectionIndex}].items[${itemIndex}] không hợp lệ`);
        }
        const item = itemValue as Record<string, unknown>;
        const prefix = `sections[${sectionIndex}].items[${itemIndex}]`;
        requiredText(item.name, `${prefix}.name`, 160);
        optionalText(item.translatedName, `${prefix}.translatedName`, 160);
        optionalText(item.description, `${prefix}.description`, 1000);
        optionalText(item.price, `${prefix}.price`, 80);
        optionalText(item.imageFileId, `${prefix}.imageFileId`, 80);
        if (item.allergens !== undefined) {
          if (!Array.isArray(item.allergens) || item.allergens.length > 20 || item.allergens.some((x) => typeof x !== "string")) {
            throw new ContentValidationError(`${prefix}.allergens không hợp lệ`);
          }
        }
      }
    }
    if (fields.openingHours !== undefined) {
      if (!Array.isArray(fields.openingHours) || fields.openingHours.length > 7) {
        throw new ContentValidationError("openingHours tối đa 7 ngày");
      }
      for (const [index, value] of fields.openingHours.entries()) {
        if (!value || typeof value !== "object") throw new ContentValidationError(`openingHours[${index}] không hợp lệ`);
        const hours = value as Record<string, unknown>;
        requiredText(hours.day, `openingHours[${index}].day`, 20);
        if (hours.closed !== true) {
          const from = requiredText(hours.from, `openingHours[${index}].from`, 5);
          const to = requiredText(hours.to, `openingHours[${index}].to`, 5);
          if (!/^\d{2}:\d{2}$/.test(from) || !/^\d{2}:\d{2}$/.test(to)) {
            throw new ContentValidationError(`openingHours[${index}] sai định dạng giờ`);
          }
        }
      }
    }
    if (fields.contacts !== undefined) {
      if (!fields.contacts || typeof fields.contacts !== "object") throw new ContentValidationError("contacts không hợp lệ");
      const contacts = fields.contacts as Record<string, unknown>;
      optionalText(contacts.phone, "contacts.phone", 80);
      optionalText(contacts.email, "contacts.email", 320);
      if (contacts.website !== undefined && contacts.website !== "") httpUrl(contacts.website, "contacts.website");
    }
    validateSocialList(fields.socials);
    return;
  }

  if (contentType === "vcard") {
    requiredText(fields.firstName, "firstName", 100);
    optionalText(fields.lastName, "lastName", 100);
    optionalText(fields.avatarFileId, "avatarFileId", 80);
    optionalText(fields.address, "address", 500);
    optionalText(fields.company, "company", 160);
    optionalText(fields.jobTitle, "jobTitle", 160);
    optionalText(fields.summary, "summary");

    for (const field of ["phones", "emails", "websites"] as const) {
      const items = fields[field];
      if (items === undefined) continue;
      if (!Array.isArray(items) || items.length > 10) {
        throw new ContentValidationError(`${field} phải là danh sách tối đa 10 phần tử`);
      }
      for (const [index, item] of items.entries()) {
        if (!item || typeof item !== "object") throw new ContentValidationError(`${field}[${index}] không hợp lệ`);
        const entry = item as Record<string, unknown>;
        optionalText(entry.label, `${field}[${index}].label`, 40);
        const value = requiredText(entry.value, `${field}[${index}].value`, 500);
        if (field === "emails" && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)) {
          throw new ContentValidationError(`${field}[${index}].value không phải email hợp lệ`);
        }
        if (field === "websites") httpUrl(value, `${field}[${index}].value`);
      }
    }
    if (fields.socials !== undefined) {
      if (!Array.isArray(fields.socials) || fields.socials.length > 30) {
        throw new ContentValidationError("socials phải là danh sách tối đa 30 phần tử");
      }
      for (const [index, item] of fields.socials.entries()) {
        if (!item || typeof item !== "object") throw new ContentValidationError(`socials[${index}] không hợp lệ`);
        const social = item as Record<string, unknown>;
        requiredText(social.platform, `socials[${index}].platform`, 40);
        httpUrl(social.url, `socials[${index}].url`);
      }
    }
    return;
  }

  if (contentType === "gallery") {
    requiredText(fields.title, "title", 160);
    optionalText(fields.description, "description");
    if (!Array.isArray(fields.imageFileIds) || fields.imageFileIds.length < 1 || fields.imageFileIds.length > 10) {
      throw new ContentValidationError("imageFileIds phải có từ 1 đến 10 phần tử");
    }
    for (const [index, fileId] of fields.imageFileIds.entries()) {
      requiredText(fileId, `imageFileIds[${index}]`, 80);
    }
    if (fields.websiteUrl !== undefined && fields.websiteUrl !== "") {
      httpUrl(fields.websiteUrl, "websiteUrl");
    }
    return;
  }

  if (contentType === "pdf") {
    const isPdfV2 =
      fields.backgroundColor !== undefined ||
      fields.buttonColor !== undefined ||
      fields.shortDescription !== undefined ||
      fields.thumbnailFileId !== undefined;

    requiredText(fields.fileId, "fileId", 80);
    optionalText(fields.thumbnailFileId, "thumbnailFileId", 80);
    if (isPdfV2) {
      requiredText(fields.title, "title", 160);
      requiredText(fields.backgroundColor, "backgroundColor", 7);
      requiredText(fields.buttonColor, "buttonColor", 7);
    } else {
      optionalText(fields.title, "title", 160);
    }
    optionalText(fields.shortDescription, "shortDescription", 240);
    optionalText(fields.company, "company", 160);
    optionalText(fields.description, "description");
    optionalHexColor(fields.backgroundColor, "backgroundColor");
    optionalHexColor(fields.buttonColor, "buttonColor");
    optionalText(fields.buttonLabel, "buttonLabel", 80);
    if (fields.websiteUrl !== undefined && fields.websiteUrl !== "") {
      httpUrl(fields.websiteUrl, "websiteUrl");
    }
    return;
  }

  throw new UnsupportedContentTypeError(contentType);
}

function validateLandingLinks(value: unknown, field: string, max = 50, labelField = "label"): void {
  if (!Array.isArray(value) || value.length < 1 || value.length > max) throw new ContentValidationError(`${field} phải có từ 1 đến ${max} phần tử`);
  for (const [index, item] of value.entries()) {
    if (!item || typeof item !== "object") throw new ContentValidationError(`${field}[${index}] không hợp lệ`);
    const link = item as Record<string, unknown>;
    requiredText(link[labelField], `${field}[${index}].${labelField}`, 120);
    httpUrl(link.url, `${field}[${index}].url`);
  }
}

function validateEmbedUrl(value: unknown, provider: string, field: string): void {
  const url = httpUrl(value, field);
  const parsed = new URL(url);
  const host = parsed.hostname.toLowerCase();
  const valid = provider === "youtube"
    ? (Boolean(["youtube.com", "www.youtube.com", "www.youtube-nocookie.com"].includes(host) && (parsed.pathname.match(/^\/embed\/[\w-]+/) || parsed.searchParams.get("v"))) || (host === "youtu.be" && /^\/[\w-]+/.test(parsed.pathname)))
    : provider === "vimeo"
      ? /(^|\.)vimeo\.com$/.test(host) && /\/\d+(?:\/|$)/.test(parsed.pathname)
      : provider === "typeform"
        ? /(^|\.)typeform\.com$/.test(host) && /^\/to\/[^/]+/.test(parsed.pathname)
        : provider === "google-forms"
          ? host === "docs.google.com" && /^\/forms\/[^/]+/.test(parsed.pathname)
          : ["google.com", "www.google.com", "maps.google.com"].includes(host) && parsed.pathname === "/maps/embed" && parsed.search.length > 1;
  if (!valid) throw new ContentValidationError(`${field} không thuộc nhà cung cấp được phép`);
}

function str(fields: ContentFields, key: string, required = true): string {
  const v = fields[key];
  if (v === undefined || v === null || v === "") {
    if (required) throw new ContentValidationError(`thiếu field '${key}'`);
    return "";
  }
  if (typeof v !== "string") throw new ContentValidationError(`field '${key}' phải là string`);
  return v;
}

// escape ký tự đặc biệt cho WIFI/vCard (\ ; , : ")
function esc(v: string): string {
  return v.replace(/([\\;,:"])/g, "\\$1");
}

export function encodeContent(contentType: string, fields: ContentFields): string {
  if (!SUPPORTED.includes(contentType as ContentType)) {
    throw new UnsupportedContentTypeError(contentType);
  }
  switch (contentType as ContentType) {
    case "url": {
      const url = str(fields, "url");
      let parsed: URL;
      try {
        parsed = new URL(url);
      } catch {
        throw new ContentValidationError("url không hợp lệ");
      }
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        throw new ContentValidationError("url phải http/https");
      }
      return url;
    }
    case "text":
      return str(fields, "text");
    case "phone":
      return `tel:${str(fields, "phone")}`;
    case "sms": {
      const number = str(fields, "phone");
      const message = str(fields, "message", false);
      return `SMSTO:${number}${message ? `:${message}` : ""}`;
    }
    case "email": {
      const email = str(fields, "email");
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
        throw new ContentValidationError("email không hợp lệ");
      }
      const subject = str(fields, "subject", false);
      const body = str(fields, "body", false);
      const q = new URLSearchParams();
      if (subject) q.set("subject", subject);
      if (body) q.set("body", body);
      const qs = q.toString();
      return `mailto:${email}${qs ? `?${qs}` : ""}`;
    }
    case "wifi": {
      const ssid = str(fields, "ssid");
      // Support both "auth" and "encryption" field names
      const auth = (str(fields, "auth", false) || str(fields, "encryption", false) || "WPA").toUpperCase(); // WPA|WEP|nopass
      if (!["WPA", "WEP", "WPA-EAP", "NOPASS"].includes(auth)) {
        throw new ContentValidationError("wifi auth phải WPA/WEP/WPA-EAP/nopass");
      }
      const password = auth === "NOPASS" ? "" : str(fields, "password", auth !== "WPA-EAP");
      const hidden = fields.hidden === true ? "true" : "false";
      const parts = [`T:${auth === "NOPASS" ? "nopass" : auth}`, `S:${esc(ssid)}`, `P:${esc(password)}`];
      if (auth === "WPA-EAP") {
        const eapMethod = (str(fields, "eapMethod", false) || "PEAP").toUpperCase();
        if (!["PEAP", "TLS", "TTLS", "PWD"].includes(eapMethod)) {
          throw new ContentValidationError("wifi eapMethod không hợp lệ");
        }
        const identity = str(fields, "identity");
        const phase2Method = str(fields, "phase2Method", false).toUpperCase();
        const anonymousIdentity = str(fields, "anonymousIdentity", false);
        parts.push(`E:${esc(eapMethod)}`);
        if (phase2Method) parts.push(`PH2:${esc(phase2Method)}`);
        parts.push(`I:${esc(identity)}`);
        if (anonymousIdentity) parts.push(`A:${esc(anonymousIdentity)}`);
      }
      parts.push(`H:${hidden}`);
      return `WIFI:${parts.join(";")};;`;
    }
    case "vcard": {
      const name = str(fields, "name");
      const phone = str(fields, "phone", false);
      const email = str(fields, "email", false);
      const org = str(fields, "org", false);
      const lines = ["BEGIN:VCARD", "VERSION:3.0", `FN:${esc(name)}`];
      if (org) lines.push(`ORG:${esc(org)}`);
      if (phone) lines.push(`TEL:${esc(phone)}`);
      if (email) lines.push(`EMAIL:${esc(email)}`);
      lines.push("END:VCARD");
      return lines.join("\n");
    }
    case "file": {
      // For dynamic QR, the content is the file serve URL
      const fileId = str(fields, "fileId");
      const fileName = str(fields, "fileName", false);
      return `/api/files/${fileId}${fileName ? `?name=${encodeURIComponent(fileName)}` : ""}`;
    }
    case "landing": {
      const qrId = str(fields, "qrId");
      return `/api/render/${qrId}`;
    }
  }
}
