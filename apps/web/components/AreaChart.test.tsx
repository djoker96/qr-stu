import { describe, expect, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import AreaChart, { indexFromRatio, niceTicks, xLabelIndices } from "./AreaChart.tsx";

describe("niceTicks", () => {
  test("bắt đầu từ 0, vạch trên cùng phủ hết max, mọi vạch là số nguyên", () => {
    for (let max = 0; max <= 200; max++) {
      const ticks = niceTicks(max);
      expect(ticks[0]).toBe(0);
      expect(ticks[ticks.length - 1]).toBeGreaterThanOrEqual(max);
      for (const t of ticks) expect(Number.isInteger(t)).toBe(true);
    }
    for (const max of [999, 4621, 12_345, 987_654]) {
      const ticks = niceTicks(max);
      expect(ticks[ticks.length - 1]).toBeGreaterThanOrEqual(max);
      for (const t of ticks) expect(Number.isInteger(t)).toBe(true);
    }
  });

  test("bước đều và số vạch hợp lý", () => {
    const ticks = niceTicks(137);
    const step = ticks[1]! - ticks[0]!;
    ticks.forEach((t, i) => expect(t).toBe(i * step));
    expect(ticks.length).toBeGreaterThanOrEqual(3);
    expect(ticks.length).toBeLessThanOrEqual(8);
  });

  test("max = 0 (chưa có scan) vẫn ra thang hợp lệ", () => {
    const ticks = niceTicks(0);
    expect(ticks[0]).toBe(0);
    expect(ticks[ticks.length - 1]).toBeGreaterThan(0);
  });
});

describe("indexFromRatio", () => {
  const n = 30;

  test("kẹp trong [0, n-1] kể cả khi chuột ra ngoài vùng vẽ", () => {
    expect(indexFromRatio(-0.5, n)).toBe(0);
    expect(indexFromRatio(0, n)).toBe(0);
    expect(indexFromRatio(1, n)).toBe(n - 1);
    expect(indexFromRatio(1.5, n)).toBe(n - 1);
  });

  test("đơn điệu tăng theo vị trí chuột", () => {
    let prev = -1;
    for (let r = 0; r <= 1; r += 0.01) {
      const i = indexFromRatio(r, n);
      expect(i).toBeGreaterThanOrEqual(prev);
      prev = i;
    }
  });

  test("1 điểm dữ liệu luôn trả index 0", () => {
    expect(indexFromRatio(0.42, 1)).toBe(0);
  });

  test("dùng chiều rộng thực tế để chọn đúng điểm trên biểu đồ responsive", () => {
    expect(indexFromRatio(0.1, n, 1_400)).toBe(2);
  });
});

describe("render", () => {
  const data = Array.from({ length: 7 }, (_, i) => ({
    date: `2026-07-${String(i + 1).padStart(2, "0")}`,
    value: (i + 1) * 10,
  }));

  test("vẽ nhãn trục X dạng ngày và nhãn trục Y dạng số", () => {
    const html = renderToStaticMarkup(createElement(AreaChart, { data }));
    expect(html).toContain("thg 7"); // nhãn ngày trục X
    expect(html).toContain("<path"); // đường + vùng tô
    expect(html).toContain("Biểu đồ lượt quét theo ngày");
  });

  test("mảng rỗng -> empty state, không crash", () => {
    const html = renderToStaticMarkup(createElement(AreaChart, { data: [] }));
    expect(html).toContain("Chưa có lượt quét nào");
    expect(html).not.toContain("<svg");
  });
});

test("date ticks retain endpoints and leave space on mobile across series lengths", () => {
  for (const n of [1, 2, 7, 30, 365]) {
    for (const width of [190, 230, 500, 1200]) {
      const indices = xLabelIndices(n, width);
      expect(indices[0]).toBe(0);
      expect(indices.at(-1)).toBe(n - 1);
      expect(new Set(indices).size).toBe(indices.length);
      for (let i = 1; i < indices.length; i++) {
        expect((indices[i]! - indices[i - 1]!) * width / (n - 1)).toBeGreaterThanOrEqual(60);
      }
    }
  }
  expect(xLabelIndices(0, 230)).toEqual([]);
  expect(xLabelIndices(7, 230)).toEqual([0, 3, 6]);
});
