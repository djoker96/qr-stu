export interface TimezoneOption {
  value: string;
  label: string;
}

const timezoneValues = [
  ...new Set(["UTC", "Asia/Ho_Chi_Minh", ...Intl.supportedValuesOf("timeZone")]),
];

function offsetLabel(timezone: string): string {
  if (timezone === "UTC") return "UTC";
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: timezone,
    timeZoneName: "longOffset",
  }).formatToParts(new Date());
  const offset = parts.find((part) => part.type === "timeZoneName")?.value ?? "GMT";
  return offset.replace(/^GMT/, "UTC");
}

export const TIMEZONE_OPTIONS: TimezoneOption[] = timezoneValues.map((value) => ({
  value,
  label: `${offsetLabel(value)} — ${value.replaceAll("_", " ")}`,
}));

const TIMEZONE_SET = new Set(timezoneValues);

export function isSupportedTimezone(value: string): boolean {
  return TIMEZONE_SET.has(value);
}
