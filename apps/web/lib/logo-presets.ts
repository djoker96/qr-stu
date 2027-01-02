/** Vector logos offered in the Logo step: our own first, then social networks by everyday use in Vietnam. */
export const LOGO_PRESETS = [
  { name: "QR STUDIO", file: "qr-studio.svg", src: "/QR-STU-FAVICON.svg" },
  ...[
    "Facebook", "Messenger", "TikTok", "YouTube",
    "Instagram", "Telegram", "WhatsApp", "LinkedIn", "Pinterest",
    "Spotify", "SoundCloud", "WeChat", "Behance", "Vimeo",
  ].map((name) => {
    const file = `${name.toLowerCase()}.svg`;
    return { name, file, src: `/social/${file}` };
  }),
];
