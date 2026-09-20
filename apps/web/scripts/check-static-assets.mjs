import assert from "node:assert/strict";
import { readdir } from "node:fs/promises";

const baseUrl = process.argv[2];
assert(baseUrl, "Usage: node apps/web/scripts/check-static-assets.mjs BASE_URL");
const files = await readdir("apps/web/.next/static/chunks", { recursive: true });
const chunks = files.filter((file) => file.endsWith(".js"));
assert(chunks.some((file) => file.includes("[id]")), "Build must include dynamic route chunks");

for (const file of chunks) {
  const path = "/_next/static/chunks/" + file.split("/").map(encodeURIComponent).join("/");
  const response = await fetch(new URL(path, baseUrl), {
    method: "HEAD",
    redirect: "error",
    signal: AbortSignal.timeout(15_000),
  });
  assert.equal(response.status, 200, `${path}: HTTP ${response.status}`);
  assert.match(response.headers.get("content-type") ?? "", /javascript/, `${path}: invalid MIME type`);
}

console.log(`Verified ${chunks.length} JavaScript chunks through ${baseUrl}`);
