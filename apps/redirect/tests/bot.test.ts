import { test, expect, describe } from "bun:test";
import { isBot } from "../src/bot.ts";

const REAL_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";

function req(opts: { method?: string; ua?: string; secPurpose?: string }): Request {
  const headers = new Headers();
  if (opts.ua !== undefined) headers.set("user-agent", opts.ua);
  if (opts.secPurpose) headers.set("sec-purpose", opts.secPurpose);
  return new Request("https://q.example/abc", { method: opts.method ?? "GET", headers });
}

describe("bot filter", () => {
  test("trình duyệt thật -> không phải bot", () => {
    expect(isBot(req({ ua: REAL_UA }))).toBe(false);
  });

  test("HEAD -> bot", () => {
    expect(isBot(req({ method: "HEAD", ua: REAL_UA }))).toBe(true);
  });

  test("prefetch -> bot", () => {
    expect(isBot(req({ ua: REAL_UA, secPurpose: "prefetch;anonymous-client-ip" }))).toBe(true);
  });

  test("known bot UA -> bot", () => {
    expect(isBot(req({ ua: "Googlebot/2.1 (+http://www.google.com/bot.html)" }))).toBe(true);
    expect(isBot(req({ ua: "facebookexternalhit/1.1" }))).toBe(true);
    expect(isBot(req({ ua: "WhatsApp/2.21" }))).toBe(true);
  });

  test("thiếu UA -> bot", () => {
    expect(isBot(req({ ua: "" }))).toBe(true);
    expect(isBot(req({}))).toBe(true);
  });
});
