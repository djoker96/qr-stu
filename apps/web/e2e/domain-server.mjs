import { createServer } from "node:https";
import { randomBytes } from "node:crypto";
import { request as httpRequest } from "node:http";
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import worker from "../../redirect/src/index";
if (!/qr_saas_test(?:\?|$)/.test(process.env.DATABASE_URL ?? "") || process.env.QRSTU_DOMAIN_E2E !== "1")
  throw new Error("Requires isolated domain E2E environment");
const dir = mkdtempSync(join(tmpdir(), "qrstu-domains-"));
execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", join(dir, "key.pem"), "-out", join(dir, "cert.pem"), "-days", "1", "-subj", "/CN=*.qr.test"], { stdio: "ignore" });
const child = spawn("node", ["--import", "./e2e/mock-auth-providers.mjs", "./node_modules/next/dist/bin/next", "start", "-p", "4400", "-H", "0.0.0.0"], { stdio: "inherit", env: { ...process.env, NODE_ENV: "test", QRSTU_AUTH_E2E: "1", QR_ART_MASTER_KEY: randomBytes(32).toString("hex") } });
const cache = new Map;
const server = createServer({ key: readFileSync(join(dir, "key.pem")), cert: readFileSync(join(dir, "cert.pem")) }, async (req, res) => {
  const origin = `https://${req.headers.host}`;
  const forward = (request) => new Promise((resolve, reject) => {
    const url = new URL(request.url);
    const headers = Object.fromEntries(request.headers);
    delete headers["content-length"];
    const upstream = httpRequest({ hostname: "127.0.0.1", port: 4400, path: url.pathname + url.search, method: request.method, headers: { ...headers, host: url.host, "x-forwarded-host": url.host, "x-forwarded-proto": "https" } }, (reply) => {
      const responseHeaders = new Headers;
      for (let i = 0;i < reply.rawHeaders.length; i += 2)
        responseHeaders.append(reply.rawHeaders[i], reply.rawHeaders[i + 1]);
      const chunks = [];
      reply.on("data", (chunk) => chunks.push(chunk));
      reply.on("end", () => resolve(new Response([204, 304].includes(reply.statusCode) || request.method === "HEAD" ? null : Buffer.concat(chunks), { status: reply.statusCode, headers: responseHeaders })));
    });
    upstream.on("error", reject);
    request.arrayBuffer().then((body) => upstream.end(Buffer.from(body)));
  });
  try {
    const chunks = [];
    for await (const chunk of req)
      chunks.push(Buffer.from(chunk));
    const request = new Request(new URL(req.url, origin), { method: req.method, headers: req.headers, body: ["GET", "HEAD"].includes(req.method) ? undefined : Buffer.concat(chunks) });
    const waits = [];
    const response = origin.includes("scan.qr.test") ? await worker.fetch(request, {
      QR_CACHE: { get: async (key) => cache.get(key) ?? null, put: async (key, value) => {
        cache.set(key, value);
      }, delete: async (key) => {
        cache.delete(key);
      } },
      SCAN_QUEUE: { send: async () => {} },
      PASSWORD_LIMITER: {
        idFromName: name => name,
        get: () => ({ fetch: async () => new Response(null, { status: 204 }) }),
      },
      ORIGIN_BASE_URL: "https://site.qr.test:4443",
      INTERNAL_SECRET: process.env.INTERNAL_SECRET,
      fetcher: (input, init) => forward(input instanceof Request ? input : new Request(input, init))
    }, { waitUntil: (p) => waits.push(p) }) : await forward(request);
    response.headers.delete("transfer-encoding");
    response.headers.delete("content-length");
    response.headers.delete("connection");
    res.writeHead(response.status, { ...Object.fromEntries(response.headers), "set-cookie": response.headers.getSetCookie() });
    res.end(Buffer.from(await response.arrayBuffer()));
    await Promise.all(waits);
  } catch (error) {
    console.error(error);
    res.writeHead(502);
    res.end();
  }
});
server.listen(4443, "127.0.0.1");
function stop() {
  child.kill();
  server.close();
  rmSync(dir, { recursive: true, force: true });
  process.exit();
}
process.on("SIGTERM", stop);
process.on("SIGINT", stop);
