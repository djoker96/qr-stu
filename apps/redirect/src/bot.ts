// Bot filter (docs/04_decisions §3). Bot/prefetch/HEAD -> vẫn redirect nhưng flag,
// KHÔNG tính quota/analytics.

const BOT_UA =
  /bot|crawler|spider|crawl|preview|facebookexternalhit|slurp|bingpreview|whatsapp|telegrambot|discordbot|embedly|quora link preview/i;

export function isBot(req: Request): boolean {
  if (req.method === "HEAD") return true;
  const secPurpose = req.headers.get("sec-purpose") ?? "";
  if (secPurpose.includes("prefetch")) return true;
  const ua = req.headers.get("user-agent") ?? "";
  if (ua.trim() === "") return true; // thiếu UA -> coi như bot
  return BOT_UA.test(ua);
}
