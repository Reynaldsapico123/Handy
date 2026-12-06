const { PDFDocument } = require("pdf-lib");

(() => {
  const fileInput = document.querySelector("#pdfFile");
  const fileName = document.querySelector("#fileName");
  const fileSummary = document.querySelector("#fileSummary");
  const levelInput = document.querySelector("#compressionLevel");
  const compressButton = document.querySelector("#compressButton");
  const clearButton = document.querySelector("#clearButton");
  const status = document.querySelector("#status");
  let selectedFile = null;
  let pageCount = 0;
  let pdfjsReady = null;
  const maxFileBytes = 50 * 1024 * 1024;
  const maxPageCount = 100;
  const levels = {
    small: { dpi: 96, quality: 0.62, label: "smaller file" },
    balanced: { dpi: 144, quality: 0.76, label: "balanced quality" },
    quality: { dpi: 180, quality: 0.84, label: "higher quality" }
  };

  const buildId = document.querySelector('meta[name="handy-build"]')?.content || "development";

  function loadPdfJs() {
    if (!pdfjsReady) {
      pdfjsReady = import(`/vendor/pdfjs.min.mjs?v=${encodeURIComponent(buildId)}`).then((pdfjsLib) => {
        pdfjsLib.GlobalWorkerOptions.workerSrc = `/vendor/pdf.worker.min.mjs?v=${encodeURIComponent(buildId)}`;
        return pdfjsLib;
      });
    }
    return pdfjsReady;
  }

  function setStatus(message, state = "") {
    status.textContent = message;
    if (state) status.dataset.state = state;
    else delete status.dataset.state;
  }

  function formatSize(bytes) {
    return bytes < 1024 * 1024
      ? `${(bytes / 1024).toFixed(0)} KB`
      : `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function getPasswordError(error) {
    return error?.name === "PasswordException"
      || /password|encrypted/i.test(error?.message || "");
  }

  fileInput.addEventListener("change", async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    selectedFile = null;
    pageCount = 0;
    compressButton.disabled = true;
    clearButton.hidden = true;
    fileName.textContent = file.name;
    fileSummary.hidden = true;
    if (file.size > maxFileBytes) {
      setStatus("Choose a PDF under 50 MB for this browser tool.", "error");
      return;
    }
    if (file.type && file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setStatus("Choose a PDF file to continue.", "error");
      return;
    }
    setStatus("Checking the PDF on this device…");
    try {
      const pdfjsLib = await loadPdfJs();
      const task = pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false });
      const pdf = await task.promise;
      pageCount = pdf.numPages;
      await task.destroy();
      if (pageCount < 1) throw new Error("This PDF does not contain any pages.");
      if (pageCount > maxPageCount) throw new Error(`This tool supports up to ${maxPageCount} pages per PDF.`);
      selectedFile = file;
      fileSummary.textContent = `${pageCount} ${pageCount === 1 ? "page" : "pages"} · ${formatSize(file.size)}`;
      fileSummary.hidden = false;
      compressButton.disabled = false;
      clearButton.hidden = false;
      setStatus("PDF ready. Choose a quality level to continue.", "success");
    } catch (error) {
      setStatus(getPasswordError(error)
        ? "This PDF is password-protected. Remove its password protection before compressing."
        : (error?.message || "This file could not be opened as a PDF."), "error");
    }
  });

  compressButton.addEventListener("click", async () => {
    if (!selectedFile || compressButton.disabled) return;
    compressButton.disabled = true;
    levelInput.disabled = true;
    fileInput.disabled = true;
    const level = levels[levelInput.value] || levels.balanced;
    try {
      const pdfjsLib = await loadPdfJs();
      setStatus(`Compressing pages at ${level.dpi} DPI…`);
      const sourceBytes = new Uint8Array(await selectedFile.arrayBuffer());
      const task = pdfjsLib.getDocument({ data: sourceBytes, isEvalSupported: false });
      const sourcePdf = await task.promise;
      const resultPdf = await PDFDocument.create();
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d", { alpha: false });
      if (!context) throw new Error("This browser could not prepare an image canvas.");

      for (let pageNumber = 1; pageNumber <= sourcePdf.numPages; pageNumber += 1) {
        setStatus(`Compressing page ${pageNumber} of ${sourcePdf.numPages}…`);
        const sourcePage = await sourcePdf.getPage(pageNumber);
        const viewport = sourcePage.getViewport({ scale: level.dpi / 72 });
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        await sourcePage.render({ canvas, canvasContext: context, viewport, background: "#ffffff" }).promise;
        const jpegBlob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", level.quality));
        if (!jpegBlob) throw new Error(`Page ${pageNumber} could not be encoded.`);
        const jpeg = await resultPdf.embedJpg(await jpegBlob.arrayBuffer());
        const pageViewport = sourcePage.getViewport({ scale: 1 });
        const outputPage = resultPdf.addPage([pageViewport.width, pageViewport.height]);
        outputPage.drawImage(jpeg, { x: 0, y: 0, width: pageViewport.width, height: pageViewport.height });
        sourcePage.cleanup();
        canvas.width = 1;
        canvas.height = 1;
      }

      await task.destroy();
      const outputBytes = await resultPdf.save({ useObjectStreams: true });
      const outputName = `${selectedFile.name.replace(/\.pdf$/i, "").replace(/[^a-z0-9_-]+/gi, "-").replace(/^-+|-+$/g, "") || "document"}-compressed.pdf`;
      const url = URL.createObjectURL(new Blob([outputBytes], { type: "application/pdf" }));
      const download = document.createElement("a");
      download.href = url;
      download.download = outputName;
      download.hidden = true;
      document.body.append(download);
      download.click();
      download.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      const change = selectedFile.size - outputBytes.length;
      const percent = Math.abs(Math.round((change / selectedFile.size) * 100));
      const sizeMessage = change > 0
        ? `Reduced by ${percent}% (${formatSize(selectedFile.size)} to ${formatSize(outputBytes.length)}).`
        : change < 0
          ? `The output is ${percent}% larger (${formatSize(selectedFile.size)} to ${formatSize(outputBytes.length)}).`
          : `The output is the same size (${formatSize(outputBytes.length)}).`;
      setStatus(`Done. ${sizeMessage} Download: ${outputName}`, change > 0 ? "success" : "warning");
    } catch (error) {
      setStatus(getPasswordError(error)
        ? "This PDF is password-protected. Remove its password protection before compressing."
        : (error?.message || "The PDF could not be compressed. Try another file."), "error");
    } finally {
      levelInput.disabled = false;
      fileInput.disabled = false;
      compressButton.disabled = !selectedFile;
    }
  });

  clearButton.addEventListener("click", () => {
    selectedFile = null;
    pageCount = 0;
    fileInput.value = "";
    fileName.textContent = "Select a file from your device";
    fileSummary.hidden = true;
    clearButton.hidden = true;
    compressButton.disabled = true;
    setStatus("Your PDF is processed only in this browser.");
  });
})();
