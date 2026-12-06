/** QR forms linked directly from the Vietnamese marketing pages. */
export function workspaceQrType(value: unknown) {
  if (value === "wifi" || value === "gallery" || value === "menu" || value === "bio" || value === "url") return value;
  return undefined;
}
