"use client";

import { useDeferredValue, useMemo, useState } from "react";
import Image from "next/image";
import { Box, BookOpen, CircleHelp, Download, Package, ScanBarcode, ShoppingBag, Tag, Ticket, X, Eye } from "lucide-react";
import { useLocale } from "next-intl";
import { Switch } from "@/components/ui/switch";
import { BARCODE_FORMATS, createBarcodeSvg, type BarcodeDesign } from "@/lib/barcode";
import styles from "./home-tools.module.css";

export default function HomeBarcodeTool() {
  const vi = useLocale() === "vi";
  const [design, setDesign] = useState<BarcodeDesign>({ format: "code-128", value: "", foreground: "#222222", background: "#ffffff", margin: 8, showText: false });
  const [packaging, setPackaging] = useState(0);
  const [minimized, setMinimized] = useState(true);
  const [format, setFormat] = useState("png");
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState("");
  const deferred = useDeferredValue(design);
  const selected = BARCODE_FORMATS.find(({ id }) => id === design.format)!;
  const result = useMemo(() => {
    if (!deferred.value.trim()) return { svg: "", error: "" };
    try { return { svg: createBarcodeSvg(deferred), error: "" }; }
    catch { return { svg: "", error: vi ? `Giá trị không hợp lệ cho ${BARCODE_FORMATS.find(({ id }) => id === deferred.format)!.label}.` : `Enter a valid ${BARCODE_FORMATS.find(({ id }) => id === deferred.format)!.label} value.` }; }
  }, [deferred, vi]);
  const update = (patch: Partial<BarcodeDesign>) => { setDesign((current) => ({ ...current, ...patch })); setDownloadError(""); };

  async function download() {
    if (!result.svg || downloading) return;
    setDownloading(true);
    setDownloadError("");
    try {
      let blob = new Blob([result.svg], { type: "image/svg+xml" });
      if (format !== "svg") {
        const image = new window.Image();
        image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(result.svg)}`;
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1200, image.naturalWidth);
        canvas.height = Math.round(canvas.width * image.naturalHeight / image.naturalWidth);
        const context = canvas.getContext("2d");
        if (!context) throw new Error("canvas_unavailable");
        context.fillStyle = design.background;
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        if (format === "pdf" || format === "eps") {
          const { barcodeDocumentBlob } = await import("@/lib/barcode-document-export");
          blob = await barcodeDocumentBlob(canvas, format);
        } else blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((value) => value ? resolve(value) : reject(new Error("export_failed")), `image/${format}`, .95));
      }
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `qr-stu-${design.format}.${format === "jpeg" ? "jpg" : format}`;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { setDownloadError(vi ? "Không thể tải file. Hãy thử lại." : "Could not export the file. Please try again."); }
    finally { setDownloading(false); }
  }

  // Static scene artwork and label geometry reproduced from the authorized reference.
  const packages = [
    { icon: Box, label: vi ? "Bao bì sản phẩm" : "Product packaging", id: "product", viewBox: "-177.83 -254.38 355.65 355.65", outer: "matrix(1.1464 0.2673 0 1 -117.9895 -145.1789)", inner: "translate(0 15)", width: 176, height: 88 },
    { icon: Package, label: vi ? "Nhãn vận chuyển" : "Shipping label", id: "shipping", viewBox: "-196.47 -258.59 392.93 392.93", outer: "matrix(1.1464 0.2673 0 1 -130.8193 -99.4221)", inner: "translate(2 0)", width: 172, height: 86 },
    { icon: BookOpen, label: vi ? "Sách và in" : "Books and print", id: "book", viewBox: "-155.42 -246.28 310.84 310.84", outer: "matrix(1.1464 0.2673 0 1 -80.2417 -132.2411)", inner: "translate(0 19.5)", width: 126, height: 63 },
    { icon: ShoppingBag, label: vi ? "Màn hình bán lẻ" : "Retail display", id: "retail", viewBox: "-189.9 -273.43 379.79 379.79", outer: "matrix(1.1464 0.2673 0 1 -69.0682 -75.816)", inner: "translate(0 5.5)", width: 130, height: 65 },
    { icon: Ticket, label: vi ? "Vé và vé vào cửa" : "Tickets and passes", id: "ticket", viewBox: "-184.17 -241.72 368.35 368.35", outer: "matrix(1.1464 0.2673 0 1 -118.8809 -130.6708)", inner: "translate(0 2.5)", width: 150, height: 75 },
    { icon: Tag, label: vi ? "Thẻ tồn kho" : "Inventory tag", id: "inventory", viewBox: "-188.36 -244.74 376.72 376.72", outer: "matrix(1.1464 0.2673 0 1 -126.0792 -101.5256)", inner: "translate(0 0)", width: 164, height: 82 }
  ];
  const scene = packages[packaging]!;

  return <div className={`public-qr-editor ${styles.tool}`} data-testid="barcode-tool">
    <h2 className="sr-only">{vi ? "Công cụ tạo mã vạch" : "Barcode generator"}</h2>
    <div className="public-qr-fields">
      <section className="public-qr-block">
        <h3 className="public-qr-heading"><span>1</span>{vi ? "Chi tiết mã vạch" : "Barcode details"}</h3>
        <div className={styles.barcodeTypes} role="group" aria-label={vi ? "Loại mã vạch" : "Barcode type"}>
          {BARCODE_FORMATS.map((item) => <button type="button" key={item.id} aria-pressed={design.format === item.id} onClick={() => update({ format: item.id })}>
            <Image src={`/marketing/reference/${item.id}-barcode-generator-logo.webp`} alt="" width={32} height={32} /><span>{item.label}</span>
          </button>)}
        </div>
      </section>
      <section className="public-qr-block">
        <h3 className="public-qr-heading"><span>2</span>{vi ? "Dữ liệu được mã hóa" : "Encoded data"}</h3>
        <div className={styles.fields}>
          <label htmlFor="barcode-value">{vi ? "Giá trị" : "Value"}</label>
          <input id="barcode-value" value={design.value} maxLength={2000} placeholder={selected.example} aria-invalid={Boolean(result.error)} aria-describedby={result.error ? "barcode-error" : undefined} onChange={(event) => update({ value: event.target.value })} />
          {result.error && <p id="barcode-error" role="alert" className={styles.error}>{result.error}</p>}
        </div>
      </section>
      <section className="public-qr-block">
        <h3 className="public-qr-heading"><span>3</span>{vi ? "Giao diện" : "Appearance"}</h3>
        <fieldset className={`${styles.fields} ${styles.appearance}`} disabled={!result.svg} aria-label={vi ? "Giao diện mã vạch" : "Barcode appearance"}>
          <div className={styles.colors}>
            <label>{vi ? "Màu tiền cảnh" : "Foreground"}<input type="color" aria-label={vi ? "Màu tiền cảnh mã vạch" : "Barcode foreground"} value={design.foreground} onChange={(event) => update({ foreground: event.target.value })} /></label>
            <label>{vi ? "Nền" : "Background"}<input type="color" aria-label={vi ? "Màu nền mã vạch" : "Barcode background"} value={design.background} onChange={(event) => update({ background: event.target.value })} /></label>
          </div>
          <label className={styles.rangeLabel} htmlFor="barcode-margin">{vi ? "Lề" : "Margin"}<output>{design.margin} px</output></label>
          <input id="barcode-margin" type="range" min="0" max="40" value={design.margin} onChange={(event) => update({ margin: Number(event.target.value) })} />
          <Switch checked={design.showText} onChange={(checked) => update({ showText: checked })} label={vi ? "Hiển thị văn bản mà con người có thể đọc được" : "Show human-readable text"} />
        </fieldset>
      </section>
    </div>
    <aside className={`public-qr-preview ${styles.preview}`} data-minimized={minimized || undefined}>
      <button type="button" className="public-preview-toggle" aria-expanded={!minimized} aria-label={minimized ? (vi ? "Hiện xem trước" : "Show preview") : (vi ? "Ẩn xem trước" : "Hide preview")} onClick={() => setMinimized(!minimized)}>{minimized ? <Eye /> : <X />}</button>
      <p className={styles.previewLabel}><Box size={15} />{scene.label}</p>
      <div className={styles.packageStage}>
        <div className={styles.package} data-shape={scene.id}>
          <Image unoptimized className={styles.sceneArt} width={356} height={356} src={`/marketing/reference/barcode-scene-${scene.id}.svg`} alt="" />
          <svg className={styles.barcodeLabel} viewBox={scene.viewBox} role={result.svg ? "img" : undefined} aria-label={result.svg ? (vi ? `Bản xem trước ${selected.label}` : `${selected.label} preview`) : undefined} aria-hidden={!result.svg || undefined}>
            <g transform={scene.outer}><g transform={scene.inner}>
              <rect width={scene.width} height={scene.height} rx="3" fill={design.background} stroke="#dce0e5" strokeWidth=".5" />
              {result.svg ? <image href={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(result.svg)}`} x="6" y="6" width={scene.width - 12} height={scene.height - 12} preserveAspectRatio="xMidYMid meet" /> : <ScanBarcode x={(scene.width - 30) / 2} y={(scene.height - 30) / 2} width="30" height="30" color="#afb0b9" />}
            </g></g>
          </svg>
        </div>
      </div>
      {!result.svg && <p className={styles.emptyNote}>{vi ? "Nhập dữ liệu hợp lệ để tạo bản xem trước" : "Enter valid data to generate a preview"}</p>}
      <div className={styles.previewChoices} role="group" aria-label={vi ? "Bản xem trước bao bì" : "Packaging preview"}>
        {packages.map((item, index) => <button type="button" key={item.id} aria-label={item.label} aria-pressed={packaging === index} onClick={() => setPackaging(index)}><item.icon size={17} /></button>)}
      </div>
      <div className={styles.quality} role="status" data-barcode-status><p>{result.svg ? (vi ? "Dữ liệu hợp lệ" : "Valid barcode data") : (vi ? "Không thể quét" : "Cannot scan")}</p><div><CircleHelp size={18} /><span><i style={{ left: result.svg ? "96%" : "8%" }} /></span></div></div>
      <label className={styles.exportFormat}>PNG · JPG · PDF · WEBP · SVG · EPS<select value={format} onChange={(event) => setFormat(event.target.value)} aria-label={vi ? "Định dạng mã vạch" : "Barcode format"}><option value="png">PNG</option><option value="jpeg">JPG</option><option value="pdf">PDF</option><option value="webp">WEBP</option><option value="svg">SVG</option><option value="eps">EPS</option></select></label>
      <button className={styles.primaryButton} type="button" disabled={!result.svg || downloading} onClick={() => void download()}><Download size={18} />{downloading ? (vi ? "Đang tạo file…" : "Exporting…") : (vi ? "Tạo mã vạch" : "Create barcode")}</button>
      {downloadError && <p role="alert" className={styles.error}>{downloadError}</p>}
      {!design.value && <p className={styles.emptyNote}>{vi ? "Nhập giá trị cần mã hóa" : "Enter the value to encode"}</p>}
    </aside>
  </div>;
}
