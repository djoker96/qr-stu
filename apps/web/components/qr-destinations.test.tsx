import { expect, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { CachedRule } from "@qr/qr-core";
import QrDestinations, { TimeWindow } from "./qr-destinations";

function render(rules: CachedRule[], vi = true) {
  return renderToStaticMarkup(createElement(QrDestinations, {
    rules, defaultUrl: "https://example.org/default", vi, onChange: () => {},
  }));
}

test("đích mặc định hoạt động khi chưa có quy tắc", () => {
  const html = render([]);
  expect(html).toContain("https://example.org/default");
  expect(html).toContain("Thêm quy tắc");
  expect(html).not.toContain('type="url"');
});

test("giữ thứ tự, các điều kiện và khung giờ qua đêm khi mở bản nháp", () => {
  const html = render([
    { destination: "https://example.org/night", conditions: {
      countries: ["VN"], devices: ["mobile"], os: ["Android"], browsers: ["Chrome"], languages: ["vi"],
      time: { start: "20:00", end: "03:00", timeZone: "Asia/Ho_Chi_Minh" },
    } },
    { destination: "https://example.org/day", conditions: { devices: ["desktop"] } },
  ], false);
  for (const value of ["VN", "mobile", "Android", "Chrome", "Asia/Ho_Chi_Minh"]) {
    expect(html).toContain(`value="${value}" selected=""`);
  }
  for (const value of ["vi", "20:00", "03:00"]) expect(html).toContain(`value="${value}"`);
  expect(html).toContain("Simulate scan");
  expect(html).toContain("https://example.org/day");
  expect(html.indexOf("https://example.org/night")).toBeLessThan(html.indexOf("https://example.org/day"));
});

test("giới hạn số quy tắc khi thêm đích", () => {
  const html = render(Array.from({ length: 20 }, () => ({ destination: "https://example.org", conditions: { countries: ["JP"] } })));
  expect(html).toContain("20/20");
  expect(html).not.toContain("Thêm quy tắc");
});

test("khung giờ độc lập trong phần sửa quy tắc", () => {
  const html = renderToStaticMarkup(createElement(TimeWindow, {
    vi: true, standalone: true, onChange: () => {},
    time: { start: "12:30", end: "13:00", timeZone: "UTC" },
  }));
  expect(html).toContain('value="12:30"');
  expect(html).toContain('value="13:00"');
  expect(html).toContain('value="UTC" selected=""');
});
