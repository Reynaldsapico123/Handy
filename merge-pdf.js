const { mergePdfFiles } = require("./merge-pdf-core");

const maximumPdfCount = 20;
const maximumTotalBytes = 100 * 1024 * 1024;
const fileInput = document.querySelector("#mergePdfFiles");
const dropzone = document.querySelector("#mergePdfDropzone");
const fileList = document.querySelector("#mergePdfFileList");
const mergeButton = document.querySelector("#mergePdfButton");
const downloadLink = document.querySelector("#downloadMergedPdf");
const clearButton = document.querySelector("#clearMergePdfs");
const status = document.querySelector("#mergePdfStatus");

let pdfFiles = [];
let isMerging = false;
let downloadUrl = null;

function formatFileSize(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function clearDownload() {
  if (downloadUrl) URL.revokeObjectURL(downloadUrl);
  downloadUrl = null;
  downloadLink.removeAttribute("href");
  downloadLink.hidden = true;
}

function updateControls() {
  mergeButton.disabled = isMerging || pdfFiles.length < 2;
  fileInput.disabled = isMerging;
  mergeButton.textContent = isMerging ? "Merging…" : "Merge PDFs";
  clearButton.disabled = isMerging || pdfFiles.length === 0;
}

function renderFileList() {
  fileList.replaceChildren(...pdfFiles.map(({ file }, index) => {
    const item = document.createElement("li");
    item.className = "merge-pdf-file";

    const order = document.createElement("span");
    order.className = "merge-pdf-file-order";
    order.textContent = String(index + 1);

    const details = document.createElement("span");
    details.className = "merge-pdf-file-details";
    const name = document.createElement("strong");
    name.textContent = file.name;
    const size = document.createElement("small");
    size.textContent = formatFileSize(file.size);
    details.append(name, size);

    const actions = document.createElement("span");
    actions.className = "merge-pdf-file-actions";
    const moveUp = document.createElement("button");
    moveUp.type = "button";
    moveUp.textContent = "↑";
    moveUp.setAttribute("aria-label", `Move ${file.name} up`);
    moveUp.disabled = index === 0 || isMerging;
    moveUp.addEventListener("click", () => moveFile(index, index - 1));

    const moveDown = document.createElement("button");
    moveDown.type = "button";
    moveDown.textContent = "↓";
    moveDown.setAttribute("aria-label", `Move ${file.name} down`);
    moveDown.disabled = index === pdfFiles.length - 1 || isMerging;
    moveDown.addEventListener("click", () => moveFile(index, index + 1));

    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "Remove";
    remove.setAttribute("aria-label", `Remove ${file.name}`);
    remove.disabled = isMerging;
    remove.addEventListener("click", () => removeFile(index));

    actions.append(moveUp, moveDown, remove);
    item.append(order, details, actions);
    return item;
  }));
  updateControls();
}

function setStatus(message) {
  status.textContent = message;
}

function addFiles(selectedFiles) {
  if (isMerging) return;
  const incomingFiles = [...selectedFiles];
  if (incomingFiles.length === 0) return;

  const invalidFile = incomingFiles.find((file) => !file.name.toLowerCase().endsWith(".pdf"));
  if (invalidFile) {
    setStatus(`${invalidFile.name} is not a PDF file. Choose PDF files only.`);
    return;
  }
  if (pdfFiles.length + incomingFiles.length > maximumPdfCount) {
    setStatus(`You can merge up to ${maximumPdfCount} PDF files at a time.`);
    return;
  }
  const totalBytes = [...pdfFiles.map(({ file }) => file.size), ...incomingFiles.map((file) => file.size)]
    .reduce((sum, size) => sum + size, 0);
  if (totalBytes > maximumTotalBytes) {
    setStatus("The combined file size must be 100 MB or less.");
    return;
  }

  clearDownload();
  pdfFiles.push(...incomingFiles.map((file) => ({ file })));
  renderFileList();
  setStatus(
    `${pdfFiles.length} PDF ${pdfFiles.length === 1 ? "file is" : "files are"} ready. Use the arrows to set merge order.`
  );
}

function moveFile(fromIndex, toIndex) {
  if (toIndex < 0 || toIndex >= pdfFiles.length) return;
  const [file] = pdfFiles.splice(fromIndex, 1);
  pdfFiles.splice(toIndex, 0, file);
  clearDownload();
  renderFileList();
  setStatus(`Merge order updated. ${pdfFiles[toIndex].file.name} is now number ${toIndex + 1}.`);
}

function removeFile(index) {
  const [{ file }] = pdfFiles.splice(index, 1);
  clearDownload();
  renderFileList();
  setStatus(`${file.name} removed. ${pdfFiles.length} PDF files remain.`);
}

fileInput.addEventListener("change", () => {
  addFiles(fileInput.files);
  fileInput.value = "";
});

dropzone.addEventListener("dragover", (event) => {
  event.preventDefault();
  dropzone.classList.add("is-dragging");
});
dropzone.addEventListener("dragleave", (event) => {
  if (!dropzone.contains(event.relatedTarget)) dropzone.classList.remove("is-dragging");
});
dropzone.addEventListener("drop", (event) => {
  event.preventDefault();
  dropzone.classList.remove("is-dragging");
  addFiles(event.dataTransfer.files);
});

clearButton.addEventListener("click", () => {
  clearDownload();
  pdfFiles = [];
  renderFileList();
  setStatus("PDF files cleared. Choose at least two PDF files to get started.");
});

mergeButton.addEventListener("click", async () => {
  if (pdfFiles.length < 2 || isMerging) return;
  clearDownload();
  isMerging = true;
  renderFileList();
  setStatus(`Merging ${pdfFiles.length} PDF files on this device…`);
  try {
    const mergedBytes = await mergePdfFiles(pdfFiles.map(({ file }) => file));
    const mergedPdf = new Blob([mergedBytes], { type: "application/pdf" });
    downloadUrl = URL.createObjectURL(mergedPdf);
    downloadLink.href = downloadUrl;
    downloadLink.hidden = false;
    setStatus(`Done. ${pdfFiles.length} PDFs were merged in the order shown. Download your file when ready.`);
  } catch (error) {
    console.error("Could not merge the selected PDFs.", error);
    setStatus(error.message || "Could not merge these PDFs. Check that the files are valid and try again.");
  } finally {
    isMerging = false;
    renderFileList();
  }
});

window.addEventListener("pagehide", clearDownload, { once: true });
updateControls();
