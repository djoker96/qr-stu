import jsQR from "jsqr";
import { ART_SIZE } from "./shared";

// Test the actual opaque RGBA frame destined for the lossless PNG. Area
// averaging simulates a smaller print and the 3x3 kernel simulates defocus.
export function shrink(input: Uint8ClampedArray, side: number) {
  const out = new Uint8ClampedArray(side * side * 4);
  const scale = ART_SIZE / side;
  for (let y = 0; y < side; y++) {
    const top = Math.round(y * scale), bottom = Math.round((y + 1) * scale);
    for (let x = 0; x < side; x++) {
      const left = Math.round(x * scale), right = Math.round((x + 1) * scale);
      let sum = 0;
      for (let row = top; row < bottom; row++) {
        for (let i = (row * ART_SIZE + left) * 4; i < (row * ART_SIZE + right) * 4; i += 4) {
          sum += input[i]! * .299 + input[i + 1]! * .587 + input[i + 2]! * .114;
        }
      }
      const i = (y * side + x) * 4;
      out[i] = out[i + 1] = out[i + 2] = sum / ((right - left) * (bottom - top));
      out[i + 3] = 255;
    }
  }
  return out;
}

function blur(input: Uint8ClampedArray, side: number) {
  const out = input.slice();
  const stride = side * 4;
  for (let i = stride + 4; i < input.length - stride - 4; i += 4) {
    const value = (input[i]! * 4
      + (input[i - stride]! + input[i + stride]! + input[i + 4]! + input[i - 4]!) * 2
      + input[i - stride - 4]! + input[i - stride + 4]!
      + input[i + stride - 4]! + input[i + stride + 4]!) / 16;
    out[i] = out[i + 1] = out[i + 2] = value;
  }
  return out;
}

export function verifyArtQr(pixels: Uint8ClampedArray, url: string): boolean {
  const matches = (data: Uint8ClampedArray, side: number) =>
    jsQR(data, side, side, { inversionAttempts: "dontInvert" })?.data === url;
  for (const side of [256, 512]) {
    const scaled = shrink(pixels, side);
    if (!matches(scaled, side) || !matches(blur(scaled, side), side)) return false;
  }
  // The blur works on brightness, so convert the full-size frame as well.
  return matches(pixels, ART_SIZE) && matches(blur(shrink(pixels, ART_SIZE), ART_SIZE), ART_SIZE);
}
