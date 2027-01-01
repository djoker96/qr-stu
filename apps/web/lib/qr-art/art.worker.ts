import { renderArtQr } from "./render";
import type { ArtInput } from "./shared";

self.onmessage = ({ data }: MessageEvent<ArtInput>) => {
  const result = renderArtQr(data);
  self.postMessage(result, { transfer: result.ok ? [result.pixels.buffer] : [] });
};
