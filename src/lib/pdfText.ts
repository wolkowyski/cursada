/*
  Pulls the text out of a PDF inside the browser with Mozilla's pdf.js, page by page, so the
  on-device model can read it. Loaded on demand: the library is large and only needed on upload.
  A scanned PDF has no text layer and comes back as empty pages.
*/
export async function pdfPages(file: Blob): Promise<string[]> {
  const pdfjs = await import("pdfjs-dist");
  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  }
  const loading = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  const doc = await loading.promise;
  try {
    const pages: string[] = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const content = await page.getTextContent();
      const text = content.items
        .map((item) => ("str" in item ? item.str + (item.hasEOL ? "\n" : " ") : ""))
        .join("")
        .replace(/[ \t]+\n/g, "\n")
        .trim();
      pages.push(text);
    }
    return pages;
  } finally {
    await loading.destroy();
  }
}
