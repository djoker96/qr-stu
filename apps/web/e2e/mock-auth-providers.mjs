// Test-only Node preload. Never imported by application code or included in Docker.
import { mkdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { join } from "node:path";
if (process.env.NODE_ENV !== "test" || process.env.QRSTU_AUTH_E2E !== "1" || !/qr_saas_test(?:\?|$)/.test(process.env.DATABASE_URL ?? "")) {
  throw new Error("Auth provider mock requires the isolated E2E environment");
}
const realFetch = globalThis.fetch;
const usedCodes = new Set();
const captchaHostname = new URL(process.env.PUBLIC_APP_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://qr-stu.com").hostname;
globalThis.fetch = async (input, init) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (url.startsWith("https://api.openai.com/")) {
    const request = new Request(input, init);
    if (request.headers.get("authorization") !== "Bearer qr-art-e2e-only") return new Response(null, { status: 401 });
    if (url.startsWith("https://api.openai.com/v1/models/")) return Response.json({ id: new URL(url).pathname.split("/").pop(), object: "model" });
    if (url !== "https://api.openai.com/v1/images/edits") throw new Error("Unknown test image endpoint");
    const form = await request.formData();
    const image = form.get("image[]");
    if (!image || form.get("n") !== "1" || /https?:/.test(form.get("prompt"))) throw new Error("Unexpected image input");
    const b64_json = Buffer.from(await image.arrayBuffer()).toString("base64");
    return Response.json({ data: [{ b64_json }] });
  }
  if (url === "https://challenges.cloudflare.com/turnstile/v0/siteverify") {
    const body = new URLSearchParams(init.body);
    return Response.json({ success: body.get("secret") === "e2e-turnstile-only" && body.get("response") === "e2e-captcha", hostname: captchaHostname });
  }
  if (url === "https://api.resend.com/emails") {
    if (init?.headers?.authorization !== "Bearer e2e-resend-only") throw new Error("Unexpected Resend credentials in E2E");
    const mail = JSON.parse(init.body);
    if (!mail.to?.[0]?.endsWith("@e2e.test")) return Response.json({ error: "test_recipient_required" }, { status: 400 });
    const dir = process.env.QRSTU_TEST_MAIL_DIR;
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, createHash("sha256").update(mail.to[0]).digest("hex") + ".json"), JSON.stringify(mail));
    return Response.json({ id: "e2e-message" });
  }
  if (url === "https://oauth2.googleapis.com/token") {
    const body = new URLSearchParams(init.body);
    if (body.get("client_secret") !== "e2e-google-only") throw new Error("Unexpected Google credentials in E2E");
    const code = body.get("code");
    if (!code?.startsWith("e2e.") || usedCodes.has(code)) return Response.json({ error: "invalid_grant" }, { status: 400 });
    usedCodes.add(code);
    return Response.json({ access_token: code });
  }
  if (url === "https://openidconnect.googleapis.com/v1/userinfo") {
    const bearer = init?.headers?.authorization;
    if (typeof bearer !== "string" || !bearer.startsWith("Bearer e2e.")) return Response.json({}, { status: 401 });
    return Response.json(JSON.parse(Buffer.from(bearer.slice("Bearer e2e.".length), "base64url").toString()));
  }
  return realFetch(input, init);
};
