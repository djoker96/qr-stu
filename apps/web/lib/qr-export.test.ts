import { describe, expect, test } from "bun:test";
import { chmod, mkdtemp, readdir, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createQrVectorExport, readQrExportRequest, MAX_QR_EXPORT_BYTES } from "./qr-export.ts";

const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><path d="M10 10h40v40H10z" fill="#17202a"/></svg>';

describe("QR export request", () => {
  test("accepts only PDF/EPS and published sizes", async () => {
    for (const format of ["pdf", "eps"] as const) {
      const body = { format, size: 512, svg };
      expect(await readQrExportRequest(new Request("http://localhost", { method: "POST", body: JSON.stringify(body) }))).toEqual(body);
    }
    for (const body of [{ format: "png", size: 512, svg }, { format: "eps", size: 513, svg }, { format: "pdf", size: 512, svg: 123 }, null])
      await expect(readQrExportRequest(new Request("http://localhost", { method: "POST", body: JSON.stringify(body) }))).rejects.toMatchObject({ code: "qr_export_invalid", status: 400 });
  });

  test("limits actual streamed bytes without trusting Content-Length", async () => {
    const request = new Request("http://localhost", { method: "POST", body: "x".repeat(MAX_QR_EXPORT_BYTES + 1) });
    await expect(readQrExportRequest(request)).rejects.toMatchObject({ code: "qr_export_too_large", status: 413 });
  });
});

describe("SVG converter trust boundary", () => {
  test("rejects malformed XML, active content, styles and external resources", async () => {
    const contents = [
      '<path>',
      '<script>alert(1)</script>',
      '<foreignObject/>',
      '<animate attributeName="href" to="file:///etc/passwd"/>',
      '<style>path{fill:red}</style>',
      '<path style="fill:red"/>',
      '<path onload="alert(1)"/>',
      '<image href="file:///etc/passwd"/>',
      '<image href="&#104;ttps://example.com/logo.png"/>',
      '<image href="../logo.png"/>',
      '<image href="data:image/svg+xml;base64,PHN2Zy8+"/>',
      '<image href="data:image/png;base64,PHN2Zy8+"/>',
      '<path fill="url(file:///etc/passwd)"/>',
      '<path fill="url(\\66 ile:///etc/passwd)"/>',
      '<g xml:base="file:///etc/"/>',
      '<image xmlns:s="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd" href="#logo" s:absref="file:///etc/passwd"/>',
      '<x:script xmlns:x="http://www.w3.org/2000/svg"/>',
    ];
    for (const content of contents)
      await expect(createQrVectorExport({ format: "pdf", size: 512, svg: svg.replace('<path d="M10 10h40v40H10z" fill="#17202a"/>', content) })).rejects.toMatchObject({ code: "qr_export_invalid" });
    await expect(createQrVectorExport({ format: "eps", size: 512, svg: '<!DOCTYPE svg [<!ENTITY x SYSTEM "file:///etc/passwd">]>' + svg })).rejects.toMatchObject({ code: "qr_export_invalid" });
  });
});

describe.skipIf(!Bun.which("inkscape"))("native PDF/EPS exports", () => {
  test("preserves vector shapes, page size and gradients in both formats", async () => {
    const styled = svg.replace("<path", '<defs><linearGradient id="a"><stop offset="0" stop-color="#17202a"/><stop offset="1" stop-color="#2255aa"/></linearGradient></defs><path aria-label="Quét url(https://example.com) \\ QR"').replace('fill="#17202a"', 'fill="url(#a)"');
    const pdf = await createQrVectorExport({ format: "pdf", size: 512, svg: styled });
    const text = pdf.bytes.toString("latin1");
    expect(text.startsWith("%PDF-1.4")).toBe(true);
    expect(text).not.toContain("/Type /ObjStm");
    expect(text).toMatch(/\/MediaBox\s*\[\s*0\s+0\s+512\s+512\s*\]/);
    expect(text).not.toContain("/Subtype /Image");
    expect(text).toContain("/ShadingType");

    const eps = await createQrVectorExport({ format: "eps", size: 512, svg: styled });
    expect(eps.bytes.toString()).toContain("EPSF");
    expect(eps.bytes.toString()).toContain("%%BoundingBox: 0 0 512 512");
    expect(eps.bytes.toString()).toContain("shfill");
    expect(eps.warning).toBeUndefined();
  });

  test("PDF retains alpha; EPS warns and flattens locally without rasterizing the QR", async () => {
    const translucent = svg.replace("</svg>", '<circle cx="200" cy="200" r="20" fill-opacity="0.5" fill="#2255aa"/></svg>');
    const pdf = await createQrVectorExport({ format: "pdf", size: 512, svg: translucent });
    expect(pdf.bytes.toString("latin1")).toMatch(/\/ca\s+0\.5/);
    expect(pdf.bytes.toString("latin1")).not.toContain("/Subtype /Image");
    const eps = await createQrVectorExport({ format: "eps", size: 512, svg: translucent, background: "#ffffff" });
    expect(eps.warning).toBe("eps_transparency_flattened");
    expect(eps.bytes.toString()).toContain("%%BoundingBox: 0 0 512 512");
    expect(eps.bytes.toString()).toContain("10 10");
    // An unbounded opacity group makes Cairo rasterize the entire page. Refuse
    // that output instead of returning a silently rasterized QR.
    await expect(createQrVectorExport({ format: "eps", size: 512, svg: translucent.replace('fill-opacity="0.5"', 'opacity="0.5"') })).rejects.toMatchObject({ code: "qr_export_failed", status: 500 });
  });

  test("keeps the requested page with transparent margins and all published sizes", async () => {
    for (const size of [512, 1024, 2048, 4096]) {
      const pdf = await createQrVectorExport({ format: "pdf", size, svg });
      expect(pdf.bytes.toString("latin1")).toContain(`/MediaBox [ 0 0 ${size} ${size} ]`);
      const eps = await createQrVectorExport({ format: "eps", size, svg, background: "transparent" });
      expect(eps.bytes.toString()).toContain(`%%BoundingBox: 0 0 ${size} ${size}`);
      expect(eps.warning).toBe("eps_transparency_flattened");
    }
  });
});

describe("converter failures and cleanup", () => {
  test("reports a missing engine without leaving temporary files", async () => {
    const directory = await mkdtemp(join(tmpdir(), "qr-cli-test-"));
    const originalPath = process.env.PATH;
    const originalTmpdir = process.env.TMPDIR;
    try {
      await symlink(Bun.which("xmllint")!, join(directory, "xmllint"));
      process.env.PATH = directory;
      process.env.TMPDIR = directory;
      await expect(createQrVectorExport({ format: "pdf", size: 512, svg })).rejects.toMatchObject({ code: "qr_export_converter_unavailable", status: 503 });
      expect(await readdir(directory)).toEqual(["xmllint"]);
    } finally {
      process.env.PATH = originalPath;
      if (originalTmpdir === undefined) delete process.env.TMPDIR;
      else process.env.TMPDIR = originalTmpdir;
      await rm(directory, { recursive: true, force: true });
    }
  });

  test("times out and caps conversions at two per process, then permits retry", async () => {
    const directory = await mkdtemp(join(tmpdir(), "qr-cli-test-"));
    const originalPath = process.env.PATH;
    const originalTmpdir = process.env.TMPDIR;
    try {
      await symlink(Bun.which("xmllint")!, join(directory, "xmllint"));
      const engine = join(directory, "inkscape");
      await writeFile(engine, "#!/bin/sh\nexec /bin/sleep 30\n");
      await chmod(engine, 0o700);
      process.env.PATH = directory;
      process.env.TMPDIR = directory;
      const first = createQrVectorExport({ format: "pdf", size: 512, svg });
      const second = createQrVectorExport({ format: "eps", size: 512, svg });
      await expect(createQrVectorExport({ format: "pdf", size: 512, svg })).rejects.toMatchObject({ code: "qr_export_busy", status: 429 });
      for (const result of await Promise.allSettled([first, second])) {
        expect(result.status).toBe("rejected");
        if (result.status === "rejected") expect(result.reason).toMatchObject({ code: "qr_export_timeout", status: 504 });
      }
      await writeFile(engine, "#!/bin/sh\nexit 1\n");
      await expect(createQrVectorExport({ format: "pdf", size: 512, svg })).rejects.toMatchObject({ code: "qr_export_failed", status: 500 });
      await writeFile(engine, "#!/bin/sh\nexit 0\n");
      await expect(createQrVectorExport({ format: "eps", size: 512, svg })).rejects.toMatchObject({ code: "qr_export_failed", status: 500 });
      expect((await readdir(directory)).sort()).toEqual(["inkscape", "xmllint"]);
    } finally {
      process.env.PATH = originalPath;
      if (originalTmpdir === undefined) delete process.env.TMPDIR;
      else process.env.TMPDIR = originalTmpdir;
      await rm(directory, { recursive: true, force: true });
    }
  }, 20_000);
});
