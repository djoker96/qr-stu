// Encode nội dung QR theo loại (MVP 7 loại). Trả string để render/encode trực tiếp (static)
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
      if (!["WPA", "WEP", "NOPASS"].includes(auth)) {
        throw new ContentValidationError("wifi auth phải WPA/WEP/nopass");
      }
      const password = auth === "NOPASS" ? "" : str(fields, "password", auth !== "NOPASS");
      const hidden = fields.hidden === true ? "true" : "false";
      return `WIFI:T:${auth === "NOPASS" ? "nopass" : auth};S:${esc(ssid)};P:${esc(password)};H:${hidden};;`;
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
