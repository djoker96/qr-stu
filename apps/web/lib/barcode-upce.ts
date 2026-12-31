// Đọc UPC-E từ ảnh sạch do chính công cụ vẽ ra. @zxing/library 0.23.0 không đọc được
// UPC-E: `determineNumSysAndCheckDigit` ghi kết quả vào một StringBuilder tạm rồi bỏ đi.

const DIGITS = ["3211", "2221", "2122", "1411", "1132", "1231", "1114", "1312", "1213", "3112"];
const REVERSED = DIGITS.map((pattern) => [...pattern].reverse().join(""));
/** Kiểu chẵn/lẻ của 6 chữ số cho biết số hệ thống (hàng) và số kiểm tra (cột). */
const PARITY = [
  [0x38, 0x34, 0x32, 0x31, 0x2c, 0x26, 0x23, 0x2a, 0x29, 0x25],
  [0x07, 0x0b, 0x0d, 0x0e, 0x13, 0x19, 0x1c, 0x15, 0x16, 0x1a],
];
const RUNS = 3 + 6 * 4 + 6;

/** `gray` là một hàng điểm ảnh. Trả về 8 chữ số, hoặc `null`. */
export function readUpceRow(gray: Uint8ClampedArray): string | null {
  let min = 255, max = 0;
  for (const value of gray) { min = Math.min(min, value); max = Math.max(max, value); }
  if (max - min < 32) return null;
  const threshold = (min + max) / 2;
  const runs: number[] = [];
  let dark = false;
  let length = 0;
  for (const value of gray) {
    if (value < threshold === dark) length++;
    else { runs.push(length); dark = !dark; length = 1; }
  }
  // runs[0] là lề trắng bên trái; phần đuôi là lề phải.
  const bars = runs.slice(1);
  if (dark) bars.push(length);
  if (bars.length !== RUNS) return null;
  const unit = bars.reduce((total, width) => total + width, 0) / 51;
  const widths = bars.map((width) => Math.round(width / unit)).join("");
  if (!widths.startsWith("111") || !widths.endsWith("111111")) return null;
  let digits = "";
  let parity = 0;
  for (let index = 0; index < 6; index++) {
    const pattern = widths.slice(3 + index * 4, 7 + index * 4);
    const odd = DIGITS.indexOf(pattern);
    const even = REVERSED.indexOf(pattern);
    if (odd < 0 && even < 0) return null;
    digits += odd >= 0 ? odd : even;
    if (odd < 0) parity |= 1 << (5 - index);
  }
  for (const [system, checks] of PARITY.entries()) {
    const check = checks.indexOf(parity);
    if (check >= 0) return `${system}${digits}${check}`;
  }
  return null;
}
