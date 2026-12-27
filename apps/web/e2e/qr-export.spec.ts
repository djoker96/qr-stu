import { expect, test, type Download, type Page, type Route } from "@playwright/test";
import type { QrCornerDotStyle, QrCornerSquareStyle, QrDotStyle, QrFrameStyle } from "@qr/qr-core";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { downloadStyledQr } from "../lib/qr-renderer.ts";
import { createQrVectorExport } from "../lib/qr-export.ts";

declare global {
  interface Window {
    qrExport: typeof import("../lib/qr-renderer.ts");
    qrPrintSource?: Blob;
  }
}

type ExportArgs = Parameters<typeof downloadStyledQr>[0] & {
  workspaceId?: string;
  qrId?: string;
};

const origin = "http://qr-export.test";
const endpoint = `${origin}/api/workspaces/export-workspace/qr/export-qr/export`;
const webRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const logoPath = "M0 0H40V40H0Z";
const cssLogo = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><style>path { fill: #bb205d; } #mark { fill: #e3396d; }</style><path id="mark" d="${logoPath}"/></svg>`;
const inlineLogo = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><path id="mark" fill="#e3396d" d="${logoPath}"/></svg>`;
const args: ExportArgs = {
  data: "https://example.com/export-regression",
  name: "Đặc sản Cà phê #1",
  format: "svg",
  tier: "enterprise",
  size: 512,
  workspaceId: "export-workspace",
  qrId: "export-qr",
};
let bundle: Buffer;
let temporaryDirectory: string;

// Exercise the real browser renderer without a Next server, database, or auth fixture.
test.beforeAll(() => {
  temporaryDirectory = mkdtempSync(join(tmpdir(), "qr-export-e2e-"));
  const output = join(temporaryDirectory, "qr-renderer.js");
  execFileSync("bun", ["build", join(webRoot, "lib/qr-renderer.ts"), "--target", "browser", "--format", "esm", "--outfile", output], { cwd: webRoot });
  bundle = readFileSync(output);
});

test.afterAll(() => {
  if (temporaryDirectory) rmSync(temporaryDirectory, { recursive: true, force: true });
});

async function openHarness(page: Page) {
  await page.route(`${origin}/**`, async (route) => {
    const pathname = new URL(route.request().url()).pathname;
    if (pathname === "/qr-renderer.js") {
      await route.fulfill({ contentType: "application/javascript", body: bundle });
    } else if (pathname === "/fonts/NotoSans-Bold.ttf") {
      await route.fulfill({ contentType: "font/ttf", body: readFileSync(join(webRoot, "public", pathname)) });
    } else if (pathname === "/marketing/home/gallery/aurora.webp") {
      await route.fulfill({ contentType: "image/webp", body: readFileSync(join(webRoot, "public", pathname)) });
    } else if (pathname === "/logo-css.svg" || pathname === "/logo-inline.svg") {
      await route.fulfill({ contentType: "image/svg+xml", body: pathname === "/logo-css.svg" ? cssLogo : inlineLogo });
    } else if (pathname === "/logo-opacity.svg") {
      await route.fulfill({ contentType: "image/svg+xml", body: inlineLogo.replace("<svg ", '<svg opacity="0.85" ') });
    } else if (pathname === "/") {
      await route.fulfill({ contentType: "text/html", body: '<!doctype html><html><body><script type="module">import * as renderer from "/qr-renderer.js"; window.qrExport = renderer;</script></body></html>' });
    } else {
      await route.fulfill({ status: 404, body: "Not found" });
    }
  });
  await page.goto(origin);
  await page.waitForFunction(() => !!window.qrExport);
}

test.beforeEach(async ({ page }) => openHarness(page));

async function download(page: Page, input: ExportArgs) {
  const [file, warning] = await Promise.all([
    page.waitForEvent("download"),
    page.evaluate((options) => window.qrExport.downloadStyledQr(options), input),
  ]);
  return { file, warning, bytes: await downloadedBytes(file) };
}

async function downloadedBytes(file: Download): Promise<Buffer> {
  const stream = await file.createReadStream();
  if (!stream) throw new Error("Download has no readable data");
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks);
}

async function canonicalSvg(page: Page, source: string) {
  return page.evaluate((svg) => {
    const document = new DOMParser().parseFromString(svg, "image/svg+xml");
    const ids = new Map([...document.querySelectorAll("[id]")].map((node, index) => [node.id, `canonical-${index}`]));
    for (const node of document.querySelectorAll("*")) {
      for (const attribute of [...node.attributes]) {
        let value = attribute.value;
        if (attribute.name === "id") value = ids.get(value) ?? value;
        else if (attribute.localName === "href" && value.startsWith("#")) value = `#${ids.get(value.slice(1)) ?? value.slice(1)}`;
        else value = value.replace(/url\(\s*(['"]?)#([^\s)'";]+)\1\s*\)/g, (reference, quote, id) => ids.has(id) ? `url(${quote}#${ids.get(id)}${quote})` : reference);
        node.setAttributeNS(attribute.namespaceURI, attribute.name, value);
      }
    }
    return new XMLSerializer().serializeToString(document.documentElement);
  }, source);
}

async function rasterPixels(page: Page, bytes: Buffer, mime: string) {
  return page.evaluate(async (dataUrl) => {
    const image = new Image();
    image.src = dataUrl;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d")!;
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const center = (Math.floor(canvas.height / 2) * canvas.width + Math.floor(canvas.width / 2)) * 4;
    let pixelHash = 2166136261;
    for (const value of pixels) pixelHash = Math.imul(pixelHash ^ value, 16777619);
    return { width: canvas.width, height: canvas.height, corner: [...pixels.slice(0, 4)], center: [...pixels.slice(center, center + 4)], pixelHash };
  }, `data:${mime};base64,${bytes.toString("base64")}`);
}

async function svgBounds(page: Page, source: string, label: string) {
  return page.evaluate(({ source, label }) => {
    const parsed = new DOMParser().parseFromString(source, "image/svg+xml");
    const svg = document.importNode(parsed.documentElement, true) as unknown as SVGSVGElement;
    const holder = document.createElement("div");
    holder.style.cssText = "position:fixed;top:0;left:0;visibility:hidden";
    holder.appendChild(svg);
    document.body.appendChild(holder);
    try {
      const viewBox = svg.viewBox.baseVal;
      const content = svg.getBBox();
      const bounds = svg.getBoundingClientRect();
      const cta = svg.querySelector(`[aria-label="${label}"]`);
      const text = cta?.getBoundingClientRect();
      const image = svg.querySelector("image");
      const tolerance = 0.01;
      const cornerRegions = [...svg.querySelectorAll('clipPath[id*="corners-square"] path')].map((element) => {
        const path = element as SVGGraphicsElement;
        const box = path.getBBox();
        const matrix = path.getScreenCTM()!;
        const points = [[box.x, box.y], [box.x + box.width, box.y], [box.x, box.y + box.height], [box.x + box.width, box.y + box.height]].map(([x, y]) => new DOMPoint(x, y).matrixTransform(matrix));
        const left = Math.min(...points.map((point) => point.x));
        const top = Math.min(...points.map((point) => point.y));
        return { x: left - bounds.left, y: top - bounds.top, width: Math.max(...points.map((point) => point.x)) - left, height: Math.max(...points.map((point) => point.y)) - top };
      });
      return {
        width: svg.getAttribute("width"),
        height: svg.getAttribute("height"),
        squareViewBox: viewBox.width === viewBox.height,
        contentInside: content.x >= viewBox.x - tolerance && content.y >= viewBox.y - tolerance && content.x + content.width <= viewBox.x + viewBox.width + tolerance && content.y + content.height <= viewBox.y + viewBox.height + tolerance,
        ctaInside: !!text && text.width > 0 && text.height > 0 && text.left >= bounds.left - tolerance && text.top >= bounds.top - tolerance && text.right <= bounds.right + tolerance && text.bottom <= bounds.bottom + tolerance,
        ctaPaths: svg.querySelectorAll(`[aria-label="${label}"] path, path[aria-label="${label}"]`).length,
        textElements: svg.querySelectorAll("text").length,
        imageHref: image?.getAttribute("href") ?? image?.getAttributeNS("http://www.w3.org/1999/xlink", "href"),
        gradient: svg.querySelector("radialGradient") ? "radial" : "linear",
        gradientStops: [...svg.querySelectorAll("linearGradient, radialGradient")].map((gradient) => [...gradient.children].filter((child) => child.localName === "stop").map((stop) => stop.outerHTML)),
        cornerRegions,
      };
    } finally {
      holder.remove();
    }
  }, { source, label });
}

async function compareNativeImage(page: Page, reference: Buffer, png: Buffer, corners: Array<{ x: number; y: number; width: number; height: number }>) {
  return page.evaluate(async ({ svg, png, corners }) => {
    const images = [new Image(), new Image()];
    images[0]!.src = svg;
    images[1]!.src = png;
    await Promise.all(images.map((image) => image.decode()));
    const pixels = images.map((image) => {
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext("2d")!;
      context.fillStyle = "white";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0);
      return context.getImageData(0, 0, canvas.width, canvas.height).data;
    });
    const expected = pixels[0]!;
    const actual = pixels[1]!;
    let difference = 0;
    let largeDifferences = 0;
    let expectedLogo = 0;
    let actualLogo = 0;
    const expectedLogoRgb = [0, 0, 0];
    const actualLogoRgb = [0, 0, 0];
    for (let index = 0; index < expected.length; index += 4) {
      const red = Math.abs(expected[index]! - actual[index]!);
      const green = Math.abs(expected[index + 1]! - actual[index + 1]!);
      const blue = Math.abs(expected[index + 2]! - actual[index + 2]!);
      difference += red + green + blue;
      if (Math.max(red, green, blue) > 64) largeDifferences++;
      if (expected[index]! > 170 && expected[index + 1]! < 105 && expected[index + 2]! > 75) {
        expectedLogo++;
        for (let channel = 0; channel < 3; channel++) expectedLogoRgb[channel] = expectedLogoRgb[channel]! + expected[index + channel]!;
      }
      if (actual[index]! > 170 && actual[index + 1]! < 105 && actual[index + 2]! > 75) {
        actualLogo++;
        for (let channel = 0; channel < 3; channel++) actualLogoRgb[channel] = actualLogoRgb[channel]! + actual[index + channel]!;
      }
    }
    const count = expected.length / 4;
    const logoColorDifference = Math.max(...expectedLogoRgb.map((value, channel) => Math.abs(value / expectedLogo - actualLogoRgb[channel]! / actualLogo)));
    const cornerChecks = corners.map((region) => {
      let whitePixels = 0;
      let retainedWhitePixels = 0;
      let difference = 0;
      let count = 0;
      for (let y = Math.max(0, Math.floor(region.y)); y < Math.min(images[0]!.naturalHeight, Math.ceil(region.y + region.height)); y++) {
        for (let x = Math.max(0, Math.floor(region.x)); x < Math.min(images[0]!.naturalWidth, Math.ceil(region.x + region.width)); x++) {
          const index = (y * images[0]!.naturalWidth + x) * 4;
          count++;
          for (let channel = 0; channel < 3; channel++) difference += Math.abs(expected[index + channel]! - actual[index + channel]!);
          if (expected[index]! >= 245 && expected[index + 1]! >= 245 && expected[index + 2]! >= 245) {
            whitePixels++;
            if (actual[index]! >= 220 && actual[index + 1]! >= 220 && actual[index + 2]! >= 220) retainedWhitePixels++;
          }
        }
      }
      return { ...region, whitePixels, whiteRetention: retainedWhitePixels / whitePixels, meanAbsoluteError: difference / (3 * count) };
    });
    return { width: images[1]!.naturalWidth, height: images[1]!.naturalHeight, meanAbsoluteError: difference / (3 * count), largeDifferenceFraction: largeDifferences / count, expectedLogo, actualLogo, logoColorDifference, cornerChecks };
  }, { svg: `data:image/png;base64,${reference.toString("base64")}`, png: `data:image/png;base64,${png.toString("base64")}`, corners });
}

async function downsamplePng(page: Page, png: Buffer, size: number) {
  const data = await page.evaluate(async ({ source, size }) => {
    const image = new Image();
    image.src = source;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const context = canvas.getContext("2d")!;
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, size, size);
    return canvas.toDataURL("image/png").split(",")[1]!;
  }, { source: `data:image/png;base64,${png.toString("base64")}`, size });
  return Buffer.from(data, "base64");
}

async function svgReferencePng(page: Page, svg: string, size: number) {
  const data = await page.evaluate(async ({ source, size }) => {
    const image = new Image();
    image.src = source;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size * 4;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "white";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/png").split(",")[1]!;
  }, { source: `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`, size });
  return downsamplePng(page, Buffer.from(data, "base64"), size);
}

test("PDF and EPS convert the same styled SVG, retaining logo, gradient, frame and outlined Vietnamese CTA", async ({ page }) => {
  const requests: Array<{ format: string; size: number; svg: string }> = [];
  await page.route(endpoint, async (route) => {
    const body = route.request().postDataJSON();
    requests.push(body);
    expect(route.request().method()).toBe("POST");
    await route.fulfill({
      contentType: body.format === "pdf" ? "application/pdf" : "application/postscript",
      headers: body.format === "eps" ? { "X-QR-Export-Warning": "eps_transparency_flattened" } : {},
      body: body.format === "pdf" ? "%PDF-1.4\n%converter-fixture\n%%EOF" : "%!PS-Adobe-3.0 EPSF-3.0\n%%converter-fixture",
    });
  });
  const styled: ExportArgs = {
    ...args,
    logoUrl: `${origin}/logo-css.svg`,
    design: { foreground: "#17202a", background: "transparent", dots: "sparkle", cornerSquare: "classy-rounded", cornerDot: "heart", gradient: { type: "linear", color: "#087b85", rotation: 35 }, frame: "ribbon", frameText: "QUÉT MÃ CÀ PHÊ" },
  };
  const svg = await download(page, styled);
  const pdf = await download(page, { ...styled, format: "pdf" });
  const eps = await download(page, { ...styled, format: "eps" });
  expect(requests.map((request) => request.format)).toEqual(["pdf", "eps"]);
  expect(pdf.file.suggestedFilename()).toBe("QR-STU_Dac_san_Ca_phe_1.pdf");
  expect(eps.file.suggestedFilename()).toBe("QR-STU_Dac_san_Ca_phe_1.eps");
  expect(pdf.bytes.toString()).toContain("converter-fixture");
  expect(eps.bytes.toString()).toContain("converter-fixture");
  expect(pdf.warning).toBeUndefined();
  expect(eps.warning).toBe("eps_transparency_flattened");
  for (const request of requests) {
    expect(request.size).toBe(512);
    expect(await canonicalSvg(page, request.svg)).toBe(await canonicalSvg(page, svg.bytes.toString()));
    const structure = await page.evaluate((source) => {
      const svg = new DOMParser().parseFromString(source, "image/svg+xml").documentElement;
      return { width: svg.getAttribute("width"), height: svg.getAttribute("height"), frame: svg.getAttribute("data-qr-frame"), gradients: svg.querySelectorAll("linearGradient").length, logo: svg.querySelector("svg")?.querySelector("path")?.getAttribute("d"), styles: svg.querySelectorAll("style").length, ctaPaths: svg.querySelectorAll('[aria-label="QUÉT MÃ CÀ PHÊ"] path, path[aria-label="QUÉT MÃ CÀ PHÊ"]').length, text: svg.querySelectorAll("text").length };
    }, request.svg);
    expect(structure).toMatchObject({ width: "512", height: "512", frame: "ribbon", logo: logoPath, styles: 0, text: 0 });
    expect(structure.gradients).toBeGreaterThan(0);
    expect(structure.ctaPaths).toBeGreaterThan(0);
  }
});

test("template opacity changes only the embedded background and flattens it for EPS", async ({ page }) => {
  const design = { background: "transparent", backgroundTemplate: "aurora", backgroundOpacity: 37 };
  const svg = (await download(page, { ...args, design })).bytes.toString();
  expect(svg).toContain('data-qr-background="aurora"');
  expect(svg).toMatch(/<image [^>]*opacity="0\.37"/);
  expect(svg).toContain("data:image/jpeg;base64,");
  expect(svg).not.toContain("/marketing/home/gallery/");
  const hidden = (await download(page, { ...args, design: { ...design, backgroundOpacity: 0 } })).bytes.toString();
  expect(hidden).not.toContain("<image");
  expect(await canonicalSvg(page, svg.replace(/<image\b[^>]*\/>/, ""))).toBe(await canonicalSvg(page, hidden));
  let epsSource = "";
  await page.route(endpoint, async (route) => {
    epsSource = route.request().postDataJSON().svg;
    await route.fulfill({ contentType: "application/postscript", body: "%!PS-Adobe-3.0 EPSF-3.0" });
  });
  await download(page, { ...args, design, format: "eps" });
  expect(epsSource).toMatch(/<image [^>]*opacity="1"/);
  expect(epsSource).toContain("data:image/jpeg;base64,");
});

test("custom backgrounds keep transparent pixels in SVG and PNG and flatten them in EPS", async ({ page }) => {
  const backgroundFileId = "cf5d1ab4-649e-4562-9664-6f1224d7652b";
  const design = { background: "transparent", backgroundFileId, backgroundOpacity: 48 };
  const source = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 64;
    canvas.getContext("2d")!.fillRect(0, 0, 32, 64);
    return canvas.toDataURL("image/png").split(",")[1]!;
  });
  await page.route(`${origin}/api/files/${backgroundFileId}`, route =>
    route.fulfill({ contentType: "image/png", body: Buffer.from(source, "base64") }));
  const svg = (await download(page, { ...args, design })).bytes.toString();
  expect(svg).toContain("data:image/png;base64,");
  expect(svg).not.toContain("/api/files/");
  const png = await download(page, { ...args, design, format: "png" });
  const alpha = await page.evaluate(async src => {
    const image = new Image();
    image.src = src;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 512;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(image, 0, 0);
    return [5, 507].map(x => ctx.getImageData(x, 5, 1, 1).data[3]);
  }, "data:image/png;base64," + png.bytes.toString("base64"));
  expect(alpha[0]).toBeCloseTo(122, -1);
  expect(alpha[1]).toBe(0);
  let eps = "";
  await page.route(endpoint, async route => {
    eps = route.request().postDataJSON().svg;
    await route.fulfill({ contentType: "application/postscript", body: "%!PS-Adobe-3.0 EPSF-3.0" });
  });
  await download(page, { ...args, design, format: "eps" });
  expect(eps).toContain("data:image/jpeg;base64,");
  expect(eps).not.toContain('opacity="0.48"');
});

test("saved SVG logos served as private attachments keep their vectors even after long whitespace", async ({ page }) => {
  const logoUrl = `${origin}/api/files/padded-logo`;
  await page.route(logoUrl, route => route.fulfill({
    contentType: "application/octet-stream",
    body: " ".repeat(300) + inlineLogo,
  }));
  const svg = await download(page, { ...args, format: "svg", logoUrl });
  expect(svg.bytes.toString()).toContain(logoPath);
});

test("logo CSS id colors survive namespacing and element selectors cannot recolor QR modules", async ({ page }) => {
  const options: ExportArgs = { ...args, format: "png", design: { foreground: "#17202a", background: "#ffffff", dots: "sparkle", cornerSquare: "classy-rounded", cornerDot: "heart" } };
  const expected = await rasterPixels(page, (await download(page, { ...options, logoUrl: `${origin}/logo-inline.svg` })).bytes, "image/png");
  const actual = await rasterPixels(page, (await download(page, { ...options, logoUrl: `${origin}/logo-css.svg` })).bytes, "image/png");
  expect(actual.center).toEqual([227, 57, 109, 255]);
  expect(actual.pixelHash).toBe(expected.pixelHash);
  const svg = await download(page, { ...options, format: "svg", logoUrl: `${origin}/logo-css.svg` });
  expect(svg.bytes.toString()).not.toContain("<style");
});

test("PNG preserves alpha while JPEG and JPG flatten the same logo to white at the requested sizes", async ({ page }) => {
  for (const [format, size] of [["png", 512], ["jpeg", 1024], ["jpg", 4096]] as const) {
    const result = await download(page, { ...args, format, size, design: { foreground: "#17202a", background: "transparent" }, logoUrl: `${origin}/logo-inline.svg` });
    expect(result.file.suggestedFilename()).toBe(`QR-STU_Dac_san_Ca_phe_1.${format}`);
    const image = await rasterPixels(page, result.bytes, format === "png" ? "image/png" : "image/jpeg");
    expect([image.width, image.height]).toEqual([size, size]);
    expect(image.corner).toEqual(format === "png" ? [0, 0, 0, 0] : [255, 255, 255, 255]);
    expect(image.center[0]).toBeGreaterThan(220);
    expect(image.center[1]).toBeLessThan(65);
    expect(image.center[2]).toBeGreaterThan(100);
  }
});

test("conversion failures surface the server error without a download and allow retry", async ({ page }) => {
  let requests = 0;
  const files: Download[] = [];
  page.on("download", (file) => files.push(file));
  await page.route(endpoint, async (route) => {
    requests++;
    await route.fulfill(requests === 1
      ? { status: 503, contentType: "application/json", body: JSON.stringify({ error: "qr_export_converter_unavailable" }) }
      : { contentType: "application/pdf", body: "%PDF-1.4\n%retry-success\n%%EOF" });
  });
  const error = await page.evaluate(async (options) => {
    try { await window.qrExport.downloadStyledQr(options); return null; }
    catch (error) { return error instanceof Error ? error.message : String(error); }
  }, { ...args, format: "pdf" as const });
  expect(error).toBe("qr_export_converter_unavailable");
  expect(files).toHaveLength(0);
  const retry = await download(page, { ...args, format: "pdf" });
  expect(requests).toBe(2);
  expect(retry.bytes.toString()).toContain("retry-success");
});

test("missing logos reject PDF, EPS and PNG instead of silently exporting without the logo", async ({ page }) => {
  const files: Download[] = [];
  page.on("download", (file) => files.push(file));
  const errors = await page.evaluate(async (options) => {
    const failures = [];
    for (const format of ["pdf", "eps", "png"] as const) {
      try { await window.qrExport.downloadStyledQr({ ...options, format }); failures.push(null); }
      catch (error) { failures.push(error instanceof Error ? error.message : String(error)); }
    }
    return failures;
  }, { ...args, logoUrl: `${origin}/missing-logo.svg` });
  expect(errors).toEqual(["qr_logo_unavailable", "qr_logo_unavailable", "qr_logo_unavailable"]);
  expect(files).toHaveLength(0);
});

test("all dot, corner and frame styles retain embedded PNG/JPEG logos and fit square exports from 512 to 4096", async ({ page }) => {
  test.setTimeout(60_000);
  const dots = ["square", "rounded", "dots", "classy", "classy-rounded", "extra-rounded", "diamond", "cross", "mosaic", "plus", "star", "heart", "sparkle", "small-square"] as const satisfies readonly QrDotStyle[];
  const squares = ["square", "dot", "rounded", "classy", "classy-rounded", "extra-rounded"] as const satisfies readonly QrCornerSquareStyle[];
  const corners = ["square", "dot", "star", "diamond", "cross", "flower", "plus", "club", "heart"] as const satisfies readonly QrCornerDotStyle[];
  const frames = ["none", "caption", "badge", "speech", "banner", "tote-bag", "ribbon", "pin-footer", "phone", "pointer-caption", "detached-caption", "beer-mug"] as const satisfies readonly QrFrameStyle[];
  const sizes = [512, 1024, 2048, 4096] as const;
  const rasterLogos = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 40;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#e3396d";
    context.fillRect(4, 4, 32, 32);
    const png = canvas.toDataURL("image/png");
    context.globalCompositeOperation = "destination-over";
    context.fillStyle = "white";
    context.fillRect(0, 0, 40, 40);
    return { png, jpeg: canvas.toDataURL("image/jpeg") };
  });
  const requests: Array<{ format: string; size: number; svg: string }> = [];
  const convert = async (route: Route) => {
    const input = route.request().postDataJSON();
    requests.push(input);
    await route.fulfill({ contentType: input.format === "pdf" ? "application/pdf" : "application/postscript", body: input.format === "pdf" ? "%PDF-1.4\n%%EOF" : "%!PS-Adobe-3.0 EPSF-3.0\n%%EOF" });
  };

  // Pair the enums instead of multiplying them: every supported choice gets exercised.
  for (const [index, style] of dots.entries()) {
    const frame = frames[index % frames.length]!;
    const size = sizes[index % sizes.length]!;
    const gradient = index % 2 ? "radial" : "linear";
    const mime = index % 2 ? "jpeg" : "png";
    const label = ["badge", "ribbon", "beer-mug"].includes(frame) ? "NHẬN NGAY KHUYẾN MÃI TẠI CÀ PHÊ SÀI GÒN!" : "QUÉT MÃ CÀ PHÊ";
    await test.step(`${style}, ${frame}, ${gradient}, ${mime}, ${size}px`, async () => {
      // Chrome limits automatic downloads per tab; each sample exports three files.
      const samplePage = await page.context().newPage();
      await openHarness(samplePage);
      await samplePage.route(endpoint, convert);
      try {
        const input: ExportArgs = {
          ...args,
          size,
          logoUrl: rasterLogos[mime],
          design: { foreground: "#17202a", background: "transparent", dots: style, cornerSquare: squares[index % squares.length]!, cornerDot: corners[index % corners.length]!, gradient: { type: gradient, color: "#087b85", rotation: 35 }, frame, frameText: label },
        };
        const rendered = await download(samplePage, input);
        const source = rendered.bytes.toString();
        const bounds = await svgBounds(samplePage, source, label);
        expect(bounds).toMatchObject({ width: String(size), height: String(size), squareViewBox: true, contentInside: true, textElements: 0, gradient });
        expect(bounds.gradientStops.length).toBeGreaterThan(0);
        for (const stops of bounds.gradientStops) {
          expect(stops).toHaveLength(3);
          expect(stops[0]).toBe(stops[1]);
        }
        expect(bounds.imageHref).toMatch(new RegExp(`^data:image/${mime};base64,`));
        if (frame !== "none") {
          expect(bounds.ctaInside).toBe(true);
          expect(bounds.ctaPaths).toBeGreaterThan(0);
        }
        requests.length = 0;
        const canonical = await canonicalSvg(samplePage, source);
        for (const format of ["pdf", "eps"] as const) {
          const converted = await download(samplePage, { ...input, format });
          expect(converted.file.suggestedFilename()).toBe(`QR-STU_Dac_san_Ca_phe_1.${format}`);
        }
        expect(requests.map((request) => [request.format, request.size])).toEqual([["pdf", size], ["eps", size]]);
        for (const request of requests) expect(await canonicalSvg(samplePage, request.svg)).toBe(canonical);
      } finally {
        await samplePage.close();
      }
    });
  }
});

test("print opens the normalized vector SVG as an image with an unclipped outlined CTA", async ({ page }) => {
  await page.evaluate(() => {
    const createObjectURL = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (blob) => {
      if (blob instanceof Blob && blob.type.startsWith("image/svg+xml")) window.qrPrintSource = blob;
      return createObjectURL(blob);
    };
    const open = window.open;
    window.open = (url, target, features) => {
      const popup = open.call(window, url, target, features);
      if (popup) popup.print = () => popup.document.documentElement.setAttribute("data-print-called", "true");
      return popup;
    };
  });
  const popupPromise = page.waitForEvent("popup");
  const completion = page.evaluate((input) => window.qrExport.downloadStyledQr(input), {
    ...args,
    format: "print" as const,
    logoUrl: `${origin}/logo-css.svg`,
    design: { foreground: "#17202a", background: "transparent", dots: "heart" as const, cornerSquare: "classy" as const, cornerDot: "flower" as const, gradient: { type: "radial" as const, color: "#087b85", rotation: 0 }, frame: "phone" as const, frameText: "QUÉT MÃ CÀ PHÊ" },
  });
  const popup = await popupPromise;
  await completion;
  const printTitle = "QR-STU_Dac_san_Ca_phe_1";
  await expect(popup).toHaveTitle(printTitle);
  await expect(popup.locator("html")).toHaveAttribute("data-print-called", "true");
  await expect(popup.locator("img")).toHaveAttribute("alt", printTitle);
  await expect(popup.locator("img")).toHaveAttribute("src", /^blob:/);
  const printed = await popup.locator("img").evaluate((element) => {
    const image = element as HTMLImageElement;
    return { complete: image.complete, width: image.naturalWidth, height: image.naturalHeight, opener: window.opener };
  });
  expect(printed).toEqual({ complete: true, width: 512, height: 512, opener: null });
  const source = await page.evaluate(() => window.qrPrintSource!.text());
  const bounds = await svgBounds(page, source, "QUÉT MÃ CÀ PHÊ");
  expect(bounds).toMatchObject({ width: "512", height: "512", squareViewBox: true, contentInside: true, ctaInside: true, textElements: 0, gradient: "radial" });
  expect(bounds.ctaPaths).toBeGreaterThan(0);
  await popup.close();
});

test("native PDF/EPS retain vectors and visually match styled SVG with SVG/PNG logos", async ({ page }, testInfo) => {
  let nativeTools = false;
  try {
    execFileSync("which", ["inkscape", "gs", "pdftoppm"], { stdio: "ignore" });
    nativeTools = true;
  } catch { /* Native converters are optional for local browser-only runs. */ }
  test.skip(!nativeTools, "Requires inkscape, gs and pdftoppm on PATH");
  test.setTimeout(120_000);
  const directory = mkdtempSync(join(tmpdir(), "qr-export-visual-"));
  try {
    const pngLogo = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 40;
      const context = canvas.getContext("2d")!;
      context.fillStyle = "#e3396d";
      context.fillRect(4, 4, 32, 32);
      return canvas.toDataURL("image/png");
    });
    for (const sample of [
      { frame: "ribbon", gradient: "linear", cornerSquare: "classy-rounded", logoUrl: `${origin}/logo-css.svg`, rasterLogo: false },
      { frame: "phone", gradient: "radial", cornerSquare: "rounded", logoUrl: pngLogo, rasterLogo: true },
      { frame: "badge", gradient: "linear", cornerSquare: "classy", logoUrl: `${origin}/logo-opacity.svg`, rasterLogo: false },
    ] as const) {
      await test.step(`${sample.frame}: ${sample.gradient}, ${sample.rasterLogo ? "PNG" : "SVG"} logo`, async () => {
        const rendered = await download(page, {
          ...args,
          logoUrl: sample.logoUrl,
          design: { foreground: "#17202a", background: "transparent", dots: "heart", cornerSquare: sample.cornerSquare, cornerDot: "flower", gradient: { type: sample.gradient, color: "#087b85", rotation: 35 }, frame: sample.frame, frameText: "QUÉT MÃ CÀ PHÊ" },
        });
        const svg = rendered.bytes.toString();
        expect(svg).not.toMatch(/\b(?:fill|stroke)=["']transparent["']/);
        const { cornerRegions, gradientStops } = await svgBounds(page, svg, "QUÉT MÃ CÀ PHÊ");
        expect(cornerRegions).toHaveLength(3);
        expect(gradientStops.length).toBeGreaterThan(0);
        for (const stops of gradientStops) {
          expect(stops).toHaveLength(3);
          expect(stops[0]).toBe(stops[1]);
        }
        const svgArtifact = testInfo.outputPath(`${sample.frame}.svg`);
        writeFileSync(svgArtifact, svg);
        await testInfo.attach(`${sample.frame}.svg`, { path: svgArtifact, contentType: "image/svg+xml" });
        const reference = await svgReferencePng(page, svg, 512);
        const referenceArtifact = testInfo.outputPath(`${sample.frame}-reference.png`);
        writeFileSync(referenceArtifact, reference);
        await testInfo.attach(`${sample.frame}-reference.png`, { path: referenceArtifact, contentType: "image/png" });
        for (const format of ["pdf", "eps"] as const) {
          const converted = await createQrVectorExport({ svg, format, size: 512, background: "transparent" });
          const input = join(directory, `${sample.frame}.${format}`);
          writeFileSync(input, converted.bytes);
          const artifact = testInfo.outputPath(`${sample.frame}.${format}`);
          writeFileSync(artifact, converted.bytes);
          await testInfo.attach(`${sample.frame}.${format}`, { path: artifact, contentType: format === "pdf" ? "application/pdf" : "application/postscript" });
          const text = converted.bytes.toString("latin1");
          if (format === "pdf") {
            const images = [...text.matchAll(/\b\d+\s+\d+\s+obj\b([\s\S]*?)endobj/g)].filter((object) => /\/Subtype\s*\/Image\b/.test(object[1]!)).map((image) => ({ width: Number(image[1]!.match(/\/Width\s+(\d+)/)?.[1]), height: Number(image[1]!.match(/\/Height\s+(\d+)/)?.[1]) }));
            expect(images.some((image) => image.width >= 460 && image.height >= 460), "PDF contains a full-page bitmap").toBe(false);
            if (sample.rasterLogo) expect(images.length).toBeGreaterThan(0);
            else expect(images).toHaveLength(0);
            expect(text).toContain("/ShadingType");
            expect(text, `${sample.frame}: ${sample.gradient} shading uses an Illustrator-compatible stitched function`).toMatch(/\/FunctionType\s+3\b/);
            execFileSync("pdftoppm", ["-png", "-r", "288", "-singlefile", input, join(directory, `${sample.frame}-${format}`)], { timeout: 15_000 });
          } else {
            const pageBody = text.slice(text.indexOf("%%EndProlog"));
            expect([...pageBody.matchAll(/\b-?\d+(?:\.\d+)?\s+-?\d+(?:\.\d+)?\s+(?:m|l|moveto|lineto)\b/g)].length, "EPS lost vector QR geometry").toBeGreaterThan(100);
            const fallbackImages = [...text.matchAll(/% Fallback Image: x=(-?[\d.]+) y=(-?[\d.]+) w=([\d.]+) h=([\d.]+)/g)];
            expect(fallbackImages.some((image) => Number(image[3]) >= 460 && Number(image[4]) >= 460), "EPS contains a full-page bitmap").toBe(false);
            expect(text).toContain("shfill");
            execFileSync("gs", ["-dSAFER", "-dBATCH", "-dNOPAUSE", "-dEPSCrop", "-sDEVICE=png16m", "-r288", `-sOutputFile=${join(directory, `${sample.frame}-${format}.png`)}`, input], { timeout: 15_000 });
          }
          const renderedPng = readFileSync(join(directory, `${sample.frame}-${format}.png`));
          // Compare vector inputs after the same 4x render and downsampling filter.
          const png = await downsamplePng(page, renderedPng, 512);
          const pngArtifact = testInfo.outputPath(`${sample.frame}-${format}.png`);
          writeFileSync(pngArtifact, png);
          await testInfo.attach(`${sample.frame}-${format}.png`, { path: pngArtifact, contentType: "image/png" });
          const comparison = await compareNativeImage(page, reference, png, cornerRegions);
          const metricsArtifact = testInfo.outputPath(`${sample.frame}-${format}-comparison.json`);
          writeFileSync(metricsArtifact, JSON.stringify(comparison, null, 2));
          await testInfo.attach(`${sample.frame}-${format}-comparison.json`, { path: metricsArtifact, contentType: "application/json" });
          expect([comparison.width, comparison.height]).toEqual([512, 512]);
          for (const [index, corner] of comparison.cornerChecks.entries()) {
            expect(corner.whitePixels, `${sample.frame} ${format}: corner ${index} reference hole`).toBeGreaterThan(20);
            expect(corner.whiteRetention, `${sample.frame} ${format}: corner ${index} lost its hole`).toBeGreaterThan(0.9);
          }
          // Different rasterizers antialias edges differently; missing style/logo must still fail.
          expect(comparison.meanAbsoluteError, `${sample.frame} ${format}: mean RGB difference`).toBeLessThan(6);
          expect(comparison.largeDifferenceFraction, `${sample.frame} ${format}: pixels differing by >64`).toBeLessThan(0.06);
          expect(comparison.expectedLogo).toBeGreaterThan(100);
          expect(comparison.actualLogo).toBeGreaterThan(comparison.expectedLogo * 0.8);
          expect(comparison.actualLogo).toBeLessThan(comparison.expectedLogo * 1.2);
          expect(comparison.logoColorDifference, `${sample.frame} ${format}: local logo alpha/color`).toBeLessThan(4);
        }
      });
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
