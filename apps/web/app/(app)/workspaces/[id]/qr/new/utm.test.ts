import { expect, test } from "bun:test";
import { parseUtmUrl, updateUtmParameter, UTM_FIELDS } from "./utm";

test("UTM edits preserve other query values and fragments without duplicating keys", () => {
  let value = "https://example.com/sale?ref=a%26b&ref=c&utm_source=old&utm_source=duplicate#offers";
  for (const [key] of UTM_FIELDS) {
    value = updateUtmParameter(value, key, "ưu đãi + 50% & /?#");
    const url = new URL(value);
    expect(url.searchParams.getAll(key)).toEqual(["ưu đãi + 50% & /?#"]);
    expect(url.searchParams.getAll("ref")).toEqual(["a&b", "c"]);
    expect(url.hash).toBe("#offers");
  }
  value = updateUtmParameter(value, "utm_source", "");
  expect(new URL(value).searchParams.has("utm_source")).toBe(false);
  expect(new URL(value).searchParams.get("utm_campaign")).toBe("ưu đãi + 50% & /?#");
  // Keep spaces while typing so multi-word values can be entered normally.
  expect(new URL(updateUtmParameter(value, "utm_term", "two ")).searchParams.get("utm_term")).toBe("two ");
});

test("UTM accepts only HTTP/HTTPS and leaves invalid URLs untouched", () => {
  for (const value of ["", "example.com", "https://", "ftp://example.com", "javascript:alert(1)"]) {
    expect(parseUtmUrl(value)).toBeNull();
    expect(updateUtmParameter(value, "utm_source", "test")).toBe(value);
  }
  expect(parseUtmUrl("http://example.com")?.hostname).toBe("example.com");
  expect(parseUtmUrl("https://example.com?utm_source=facebook")?.searchParams.get("utm_source")).toBe("facebook");
});
