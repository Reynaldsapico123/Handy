(() => {
  const { PDFDocument } = require("pdf-lib");
  const fileInput = document.querySelector("#pdfFile");
  const fileName = document.querySelector("#fileName");
  const fileSummary = document.querySelector("#fileSummary");
  const rangesInput = document.querySelector("#pageRanges");
  const splitButton = document.querySelector("#splitButton");
  const clearButton = document.querySelector("#clearButton");
  const status = document.querySelector("#status");
  let selectedFile = null;
  let pageCount = 0;

  function setStatus(message, state = "") {
    status.textContent = message;
    if (state) status.dataset.state = state;
    else delete status.dataset.state;
  }

  function parseRanges(input, maxPages) {
    const parts = input.split(",").map((part) => part.trim());
    if (!input.trim() || parts.some((part) => !part)) throw new Error("Enter at least one page number or range.");
    const ranges = [];
    const usedPages = new Set();
    for (const part of parts) {
      const match = part.match(/^(\d+)(?:\s*-\s*(\d+))?$/);
      if (!match) throw new Error(`“${part}” is not a valid page number or range.`);
      const start = Number(match[1]);
      const end = Number(match[2] || match[1]);
      if (start < 1 || end < 1 || start > end || end > maxPages) {
        throw new Error(`Check “${part}”. Page numbers must be between 1 and ${maxPages}.`);
      }
      const pages = [];
      for (let page = start; page <= end; page += 1) {
        if (usedPages.has(page)) throw new Error(`Page ${page} appears more than once.`);
        usedPages.add(page);
        pages.push(page - 1);
      }
      ranges.push({ label: start === end ? `${start}` : `${start}-${end}`, pages });
    }
    return ranges;
  }

  fileInput.addEventListener("change", async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    selectedFile = null;
    pageCount = 0;
    splitButton.disabled = true;
    setStatus("Checking the PDF on this device…");
    fileName.textContent = file.name;
    fileSummary.hidden = true;
    if (file.type && file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setStatus("Choose a PDF file to continue.", "error");
      return;
    }
    try {
      const bytes = await file.arrayBuffer();
      const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
      pageCount = pdf.getPageCount();
      if (!pageCount) throw new Error("This PDF does not contain any pages.");
      selectedFile = file;
      fileSummary.textContent = `${pageCount} ${pageCount === 1 ? "page" : "pages"} · ${(file.size / (1024 * 1024)).toFixed(2)} MB`;
      fileSummary.hidden = false;
      rangesInput.placeholder = `Enter pages from 1 to ${pageCount}, e.g. 1-3, 5`;
      splitButton.disabled = false;
      clearButton.hidden = false;
      setStatus("PDF ready. Your file remains on this device.", "success");
    } catch (error) {
      setStatus(error?.message?.toLowerCase().includes("encrypted")
        ? "This PDF is password-protected. Remove its password protection before splitting."
        : (error?.message || "This file could not be opened as a PDF."), "error");
    }
  });

  splitButton.addEventListener("click", async () => {
    if (!selectedFile || splitButton.disabled) return;
    splitButton.disabled = true;
    try {
      const ranges = parseRanges(rangesInput.value, pageCount);
      setStatus("Creating your PDFs locally…");
      const sourcePdf = await PDFDocument.load(await selectedFile.arrayBuffer(), { updateMetadata: false });
      const safeBaseName = selectedFile.name.replace(/\.pdf$/i, "").replace(/[^a-z0-9_-]+/gi, "-").replace(/^-+|-+$/g, "") || "document";
      const outputs = [];
      for (const range of ranges) {
        const pdf = await PDFDocument.create();
        const copiedPages = await pdf.copyPages(sourcePdf, range.pages);
        copiedPages.forEach((page) => pdf.addPage(page));
        outputs.push({ name: `${safeBaseName}-pages-${range.label}.pdf`, bytes: await pdf.save() });
      }
      for (const output of outputs) {
        const url = URL.createObjectURL(new Blob([output.bytes], { type: "application/pdf" }));
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = output.name;
        anchor.hidden = true;
        document.body.append(anchor);
        anchor.click();
        anchor.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
        await new Promise((resolve) => window.setTimeout(resolve, 250));
      }
      setStatus(`Done. Created ${outputs.length} PDF${outputs.length === 1 ? "" : "s"}. Check your downloads.`, "success");
    } catch (error) {
      setStatus(error?.message || "The PDF could not be split. Try another file.", "error");
    } finally {
      splitButton.disabled = !selectedFile;
    }
  });

  clearButton.addEventListener("click", () => {
    selectedFile = null;
    pageCount = 0;
    fileInput.value = "";
    rangesInput.value = "";
    fileName.textContent = "Select a file from your device";
    fileSummary.hidden = true;
    clearButton.hidden = true;
    splitButton.disabled = true;
    rangesInput.placeholder = "Example: 1-3, 5, 8-10";
    setStatus("Your PDF is processed only in this browser.");
  });
})();
