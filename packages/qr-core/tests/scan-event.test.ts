import { describe, expect, test } from "bun:test";
import {
  isScanEnvelope,
  parsePreferredLanguage,
  utmFromDestination,
} from "../src/scan-event.ts";

describe("scan event metadata", () => {
  test("uses the highest-priority valid language tag", () => {
    expect(parsePreferredLanguage("en-US;q=0.7, vi-VN;q=0.9, *;q=1")).toBe("vi-VN");
    expect(parsePreferredLanguage("de;Q=0.8, en;q=2")).toBe("de");
    expect(parsePreferredLanguage("not a tag, fr;q=0.8")).toBe("fr");
    expect(parsePreferredLanguage(null)).toBeNull();
  });

  test("captures UTM values from the destination used for this scan", () => {
    expect(utmFromDestination("https://example.com/?utm_source=facebook&utm_medium=social&utm_campaign=sale&utm_term=qr&utm_content=banner"))
      .toEqual({
        utmSource: "facebook",
        utmMedium: "social",
        utmCampaign: "sale",
        utmTerm: "qr",
        utmContent: "banner",
      });
    expect(utmFromDestination("not-a-url").utmSource).toBeNull();
  });

  test("rejects malformed ingest envelopes", () => {
    expect(isScanEnvelope({ messageId: "m1", event: { qrId: "q1", isBot: false, visitorHash: "v", country: null, ua: "ua", ts: "2026-06-14T10:00:00.000Z" } })).toBe(true);
    expect(isScanEnvelope({ messageId: "", event: {} })).toBe(false);
    expect(isScanEnvelope({ messageId: "m1", event: { qrId: "q1", ts: "bad" } })).toBe(false);
  });
});
