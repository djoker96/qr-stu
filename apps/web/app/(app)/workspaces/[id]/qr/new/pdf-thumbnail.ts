export async function createPdfThumbnail(file: File): Promise<File> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/build/pdf.worker.min.mjs",
    import.meta.url,
  ).toString();

  const pdf = await pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
  }).promise;

  try {
    const page = await pdf.getPage(1);
    const sourceViewport = page.getViewport({ scale: 1 });
    const scale = Math.min(278 / sourceViewport.width, 344 / sourceViewport.height);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = 278;
    canvas.height = 344;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("canvas_unavailable");

    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({
      canvas,
      canvasContext: context,
      viewport,
      transform: [
        1,
        0,
        0,
        1,
        (canvas.width - viewport.width) / 2,
        (canvas.height - viewport.height) / 2,
      ],
    }).promise;

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((value) => {
        if (value) resolve(value);
        else reject(new Error("thumbnail_unavailable"));
      }, "image/png");
    });

    return new File(
      [blob],
      `${file.name.replace(/\.pdf$/i, "") || "document"}-thumbnail.png`,
      { type: "image/png" },
    );
  } finally {
    await pdf.destroy();
  }
}
