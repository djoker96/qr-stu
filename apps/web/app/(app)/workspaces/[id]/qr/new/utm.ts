export const UTM_FIELDS = [
  ["utm_source", "Nguồn", "facebook"],
  ["utm_medium", "Phương tiện", "social"],
  ["utm_campaign", "Chiến dịch", "summer_sale"],
  ["utm_term", "Từ khóa", "qr_code"],
  ["utm_content", "Nội dung", "banner_a"],
] as const;

export const TRACKING_FIELDS = [...UTM_FIELDS, ["ref", "Giới thiệu", "partner"]] as const;

export function parseUtmUrl(value: string): URL | null {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

export function updateUtmParameter(
  value: string,
  parameter: (typeof TRACKING_FIELDS)[number][0],
  content: string,
): string {
  const url = parseUtmUrl(value);
  if (!url) return value;
  if (content) url.searchParams.set(parameter, content);
  else url.searchParams.delete(parameter);
  return url.toString();
}
