async function initializeQrCode() {
  const mount = document.querySelector("#qrCodeMount");
  const response = await window.handyFetchToolFragment("qr-code");
  if (!response.ok) throw new Error("Could not load the QR code maker");
  mount.innerHTML = await response.text();

  const modal = document.querySelector("#qrModal");
  const text = document.querySelector("#qrText");
  const foreground = document.querySelector("#qrForeground");
  const background = document.querySelector("#qrBackground");
  const canvas = document.querySelector("#qrCanvas");
  const preview = document.querySelector("#qrPreview");
  const creator = document.querySelector("#qrCreator");
  const scanner = document.querySelector("#qrScanner");
  const scanStatus = document.querySelector("#qrScanStatus");
  const scanResult = document.querySelector("#qrScanResult");
  const scanText = document.querySelector("#qrScanText");
  const scanHistoryList = document.querySelector("#qrScanHistoryList");
  const scanHistoryEmpty = document.querySelector("#qrScanHistoryEmpty");
  const scanHistoryStatus = document.querySelector("#qrScanHistoryStatus");
  const scanHistoryClear = document.querySelector("#qrScanHistoryClear");
  const scanHistorySearch = document.querySelector("#qrScanHistorySearch");
  const scanHistoryCopyAll = document.querySelector("#qrScanHistoryCopyAll");
  const scanHistoryExport = document.querySelector("#qrScanHistoryExport");
  const scanCanvas = document.querySelector("#qrScanCanvas");
  const scanRetry = document.querySelector("#qrScanRetry");
  const scanOpen = document.querySelector("#qrScanOpen");
  const imageInput = document.querySelector("#qrImageInput");
  const scanContext = scanCanvas.getContext("2d", { willReadFrequently: true });
  const cameraFrameElement = document.querySelector("#qrCameraFrame");
  const cameraVideo = document.querySelector("#qrCameraVideo");
  const cameraStart = document.querySelector("#qrCameraStart");
  const cameraSwitch = document.querySelector("#qrCameraSwitch");
  const flashlightToggle = document.querySelector("#qrFlashlightToggle");
  const cameraStop = document.querySelector("#qrCameraStop");
  const templateType = document.querySelector("#qrTemplateType");
  const templateFields = document.querySelector("#qrTemplateFields");
  const templateFieldOneLabel = document.querySelector("#qrTemplateFieldOneLabel");
  const templateFieldTwoLabel = document.querySelector("#qrTemplateFieldTwoLabel");
  const templateFieldOneText = document.querySelector("#qrTemplateFieldOneText");
  const templateFieldTwoText = document.querySelector("#qrTemplateFieldTwoText");
  const templateFieldOne = document.querySelector("#qrTemplateFieldOne");
  const templateFieldTwo = document.querySelector("#qrTemplateFieldTwo");
  const templateName = document.querySelector("#qrTemplateName");
  const saveTemplate = document.querySelector("#qrSaveTemplate");
  const templatesList = document.querySelector("#qrSavedTemplatesList");
  const templatesEmpty = document.querySelector("#qrSavedTemplatesEmpty");
  let lastQrDataUrl = "";
  let cameraStream = null;
  let cameraFrame = 0;
  let cameraFacingMode = "environment";
  let flashlightEnabled = false;
  let lastScanAction = "image";
  let scanHistory = [];
  const scanHistoryKey = "handy-qr-scan-history";
  const templatesKey = "handy-qr-templates";
  let templates = readQrTemplates();
  const savedQr = JSON.parse(localStorage.getItem("handy-qr-settings") || "null");
  if (savedQr) {
    text.value = savedQr.text || text.value;
    foreground.value = savedQr.foreground || foreground.value;
    background.value = savedQr.background || background.value;
  }

  function readQrTemplates() {
    try {
      const saved = JSON.parse(localStorage.getItem(templatesKey));
      return Array.isArray(saved) ? saved.filter((template) =>
        template
        && typeof template.name === "string"
        && typeof template.text === "string"
        && typeof template.foreground === "string"
        && typeof template.background === "string"
        && ["text", "wifi", "email", "phone"].includes(template.type)
      ).slice(0, 8) : [];
    } catch {
      return [];
    }
  }

  function escapeWifiValue(value) {
    return value.replace(/([\\;,])/g, "\\$1");
  }

  function updatePresetText() {
    const type = templateType.value;
    if (type === "wifi") {
      const ssid = templateFieldOne.value.trim();
      const password = templateFieldTwo.value;
      text.value = `WIFI:T=WPA;S:${escapeWifiValue(ssid)};P:${escapeWifiValue(password)};;`;
    } else if (type === "email") {
      const address = templateFieldOne.value.trim();
      const subject = templateFieldTwo.value.trim();
      text.value = subject
        ? `mailto:${address}?subject=${encodeURIComponent(subject)}`
        : `mailto:${address}`;
    } else if (type === "phone") {
      text.value = templateFieldOne.value.trim()
        ? `tel:${templateFieldOne.value.replace(/[^\d+]/g, "")}`
        : "";
    }
  }

  function renderPresetFields() {
    templateFields.hidden = templateType.value === "text";
    templateFieldOneLabel.hidden = templateType.value === "text";
    templateFieldTwoLabel.hidden = !["wifi", "email"].includes(templateType.value);
    if (templateType.value === "wifi") {
      templateFieldOneText.textContent = "Network name";
      templateFieldTwoText.textContent = "Password";
      templateFieldOne.placeholder = "My Wi-Fi";
      templateFieldTwo.placeholder = "Wi-Fi password";
      templateFieldTwo.type = "text";
    } else if (templateType.value === "email") {
      templateFieldOneLabel.hidden = false;
      templateFieldOneText.textContent = "Email address";
      templateFieldTwoText.textContent = "Subject";
      templateFieldOne.placeholder = "name@example.com";
      templateFieldTwo.placeholder = "Message subject";
    } else if (templateType.value === "phone") {
      templateFieldOneLabel.hidden = false;
      templateFieldOneText.textContent = "Phone number";
      templateFieldOne.placeholder = "+1 555 123 4567";
    }
  }

  function renderQrTemplates() {
    templatesList.replaceChildren();
    templatesEmpty.hidden = templates.length > 0;
    templates.forEach((template, index) => {
      const item = document.createElement("div");
      item.className = "qr-saved-template-item";
      const apply = document.createElement("button");
      apply.type = "button";
      apply.dataset.templateIndex = String(index);
      apply.textContent = template.name;
      apply.setAttribute("aria-label", `Apply QR template ${template.name}`);
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "qr-template-remove";
      remove.dataset.removeTemplateIndex = String(index);
      remove.textContent = "×";
      remove.setAttribute("aria-label", `Delete QR template ${template.name}`);
      item.append(apply, remove);
      templatesList.append(item);
    });
  }

  async function generateQr() {
    const value = text.value.trim();
    localStorage.setItem("handy-qr-settings", JSON.stringify({
      text: text.value,
      foreground: foreground.value,
      background: background.value
    }));
    if (!value) {
      preview.classList.remove("generated");
      lastQrDataUrl = "";
      return;
    }
    if (typeof qrcode !== "function") {
      showToast("QR library unavailable");
      return;
    }
    try {
      const qr = qrcode(0, "M");
      qr.addData(value);
      qr.make();

      const context = canvas.getContext("2d");
      const moduleCount = qr.getModuleCount();
      const quietZoneModules = 4;
      const pixelsPerModule = 8;
      const margin = quietZoneModules * pixelsPerModule;
      const size = (moduleCount + quietZoneModules * 2) * pixelsPerModule;
      canvas.width = size;
      canvas.height = size;
      context.fillStyle = background.value;
      context.fillRect(0, 0, size, size);
      context.fillStyle = foreground.value;

      for (let row = 0; row < moduleCount; row += 1) {
        for (let column = 0; column < moduleCount; column += 1) {
          if (qr.isDark(row, column)) {
            context.fillRect(
              margin + column * pixelsPerModule,
              margin + row * pixelsPerModule,
              pixelsPerModule,
              pixelsPerModule
            );
          }
        }
      }
      preview.classList.add("generated");
      lastQrDataUrl = canvas.toDataURL("image/png");
    } catch (error) {
      preview.classList.remove("generated");
      lastQrDataUrl = "";
      showToast("Could not generate this QR code");
    }
  }

  document.querySelector("#qrGenerate").addEventListener("click", generateQr);
  text.addEventListener("input", () => {
    if (!text.value.trim()) preview.classList.remove("generated");
  });
  foreground.addEventListener("input", generateQr);
  background.addEventListener("input", generateQr);
  templateType.addEventListener("change", () => {
    templateFieldOne.value = "";
    templateFieldTwo.value = "";
    renderPresetFields();
    if (templateType.value === "text") text.value = "";
    else updatePresetText();
  });
  templateFieldOne.addEventListener("input", () => {
    if (templateType.value !== "text") updatePresetText();
  });
  templateFieldTwo.addEventListener("input", () => {
    if (templateType.value !== "text") updatePresetText();
  });
  saveTemplate.addEventListener("click", () => {
    const name = templateName.value.trim();
    if (!name) {
      showToast("Enter a template name.");
      templateName.focus();
      return;
    }
    if (!text.value.trim()) {
      showToast("Enter template content first.");
      text.focus();
      return;
    }
    if (templates.length >= 8) {
      showToast("You can save up to 8 QR templates.");
      return;
    }
    templates.push({
      name,
      text: text.value,
      foreground: foreground.value,
      background: background.value,
      type: templateType.value
    });
    try {
      localStorage.setItem(templatesKey, JSON.stringify(templates));
      templateName.value = "";
      renderQrTemplates();
      showToast("QR template saved.");
    } catch (error) {
      templates.pop();
      console.error("Could not save QR templates.", error);
      showToast("Could not save the QR template.");
    }
  });
  templatesList.addEventListener("click", (event) => {
    const removeButton = event.target.closest("[data-remove-template-index]");
    if (removeButton) {
      const index = Number(removeButton.dataset.removeTemplateIndex);
      const removed = templates[index];
      if (!removed) return;
      templates.splice(index, 1);
      try {
        localStorage.setItem(templatesKey, JSON.stringify(templates));
        renderQrTemplates();
        showToast("QR template deleted.", {
          label: "Undo",
          onClick: () => {
            templates.splice(Math.min(index, templates.length), 0, removed);
            localStorage.setItem(templatesKey, JSON.stringify(templates));
            renderQrTemplates();
            showToast("QR template restored.");
          }
        });
      } catch (error) {
        templates.splice(Math.min(index, templates.length), 0, removed);
        console.error("Could not delete QR template.", error);
        showToast("Could not delete the QR template.");
      }
      return;
    }
    const applyButton = event.target.closest("[data-template-index]");
    if (!applyButton) return;
    const template = templates[Number(applyButton.dataset.templateIndex)];
    if (!template) return;
    templateType.value = template.type || "text";
    text.value = template.text;
    foreground.value = template.foreground;
    background.value = template.background;
    templateFieldOne.value = "";
    templateFieldTwo.value = "";
    renderPresetFields();
    generateQr();
  });

  document.querySelector("#qrCopy").addEventListener("click", async () => {
    if (!lastQrDataUrl) await generateQr();
    if (!lastQrDataUrl) return;
    try {
      const response = await fetch(lastQrDataUrl);
      const blob = await response.blob();
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      showToast("QR code copied");
    } catch {
      showToast("Copy unavailable in this browser");
    }
  });

  document.querySelector("#qrDownload").addEventListener("click", async () => {
    if (!lastQrDataUrl) await generateQr();
    if (!lastQrDataUrl) return;
    const link = document.createElement("a");
    link.download = "handy-qr-code.png";
    link.href = lastQrDataUrl;
    link.click();
  });

  function showScanStatus(message, isError = false) {
    scanStatus.textContent = message;
    scanStatus.classList.toggle("error", isError);
    scanRetry.hidden = !isError;
    if (isError) scanRetry.setAttribute("aria-label", "Try again, retry QR scan");
  }

  function persistScanHistory(nextHistory) {
    try {
      localStorage.setItem(scanHistoryKey, JSON.stringify(nextHistory));
      return true;
    } catch (error) {
      console.error("Could not save QR scan history.", error);
      scanHistoryStatus.textContent = "Could not save scan history on this device.";
      return false;
    }
  }

  function renderScanHistory() {
    const query = scanHistorySearch.value.trim().toLowerCase();
    const visibleEntries = scanHistory
      .map((entry, index) => ({ entry, index }))
      .filter(({ entry }) =>
        !query
        || entry.value.toLowerCase().includes(query)
        || new Date(entry.scannedAt).toLocaleString().toLowerCase().includes(query)
      );

    scanHistoryList.replaceChildren(...visibleEntries.map(({ entry, index }) => {
      const item = document.createElement("li");
      item.className = "qr-scan-history-item";
      item.dataset.historyIndex = String(index);

      const value = document.createElement("p");
      value.className = "qr-scan-history-value";
      value.textContent = entry.value;

      const timestamp = document.createElement("time");
      const scannedAt = new Date(entry.scannedAt);
      timestamp.dateTime = scannedAt.toISOString();
      timestamp.textContent = scannedAt.toLocaleString();

      const actions = document.createElement("div");
      actions.className = "qr-scan-history-actions";
      const copyButton = document.createElement("button");
      copyButton.type = "button";
      copyButton.className = "qr-secondary";
      copyButton.dataset.historyAction = "copy";
      copyButton.setAttribute("aria-label", `Copy scan ${index + 1}`);
      copyButton.textContent = "Copy";
      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.className = "qr-secondary";
      deleteButton.dataset.historyAction = "delete";
      deleteButton.setAttribute("aria-label", `Delete scan ${index + 1}`);
      deleteButton.textContent = "Delete";
      actions.append(copyButton, deleteButton);
      item.append(value, timestamp, actions);
      return item;
    }));
    scanHistoryEmpty.hidden = visibleEntries.length > 0;
    scanHistoryEmpty.textContent = scanHistory.length
      ? "No saved scans match your search."
      : "No saved scans yet.";
    scanHistoryClear.disabled = scanHistory.length === 0;
    scanHistoryCopyAll.disabled = visibleEntries.length === 0;
    scanHistoryExport.disabled = visibleEntries.length === 0;
  }

  function getFilteredScanHistory() {
    const query = scanHistorySearch.value.trim().toLowerCase();
    if (!query) return [...scanHistory];
    return scanHistory.filter((entry) =>
      entry.value.toLowerCase().includes(query)
      || new Date(entry.scannedAt).toLocaleString().toLowerCase().includes(query)
    );
  }

  function escapeCsvValue(value) {
    let text = String(value ?? "");
    if (/^[=+\-@]/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
  }

  function downloadScanHistoryCsv(entries) {
    const rows = [
      ["Scanned content", "Scanned at"],
      ...entries.map((entry) => [entry.value, new Date(entry.scannedAt).toISOString()])
    ];
    const csv = `\ufeff${rows.map((row) => row.map(escapeCsvValue).join(",")).join("\r\n")}\r\n`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.download = "handy-qr-scan-history.csv";
    link.href = url;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  function loadScanHistory() {
    try {
      const storedHistory = JSON.parse(localStorage.getItem(scanHistoryKey) || "[]");
      if (!Array.isArray(storedHistory)) throw new Error("Saved QR scan history is not a list.");
      const validHistory = storedHistory.filter((entry) =>
        entry
        && typeof entry.value === "string"
        && Number.isFinite(entry.scannedAt)
        && Number.isFinite(new Date(entry.scannedAt).getTime())
      );
      scanHistory = validHistory.slice(0, 10);
      if (scanHistory.length !== storedHistory.length) {
        if (persistScanHistory(scanHistory)) {
          scanHistoryStatus.textContent = "Showing the 10 most recent valid scans.";
        }
      }
    } catch (error) {
      console.error("Could not load QR scan history.", error);
      scanHistoryStatus.textContent = "Could not load saved scan history.";
    }
    renderScanHistory();
  }

  function addScanToHistory(value) {
    const nextHistory = [{ value, scannedAt: Date.now() }, ...scanHistory].slice(0, 10);
    if (!persistScanHistory(nextHistory)) return;
    scanHistory = nextHistory;
    renderScanHistory();
    scanHistoryStatus.textContent = "Scan saved on this device.";
  }

  scanHistoryList.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-history-action]");
    const item = button?.closest("li[data-history-index]");
    if (!button || !item) return;
    const index = Number(item.dataset.historyIndex);
    const entry = scanHistory[index];
    if (!entry) return;

    if (button.dataset.historyAction === "copy") {
      try {
        await navigator.clipboard.writeText(entry.value);
        scanHistoryStatus.textContent = `Scan ${index + 1} copied.`;
      } catch (error) {
        console.error("Could not copy a saved QR scan.", error);
        scanHistoryStatus.textContent = "Could not copy this saved scan.";
      }
      return;
    }

    if (button.dataset.historyAction === "delete") {
      const nextHistory = scanHistory.filter((_, historyIndex) => historyIndex !== index);
      if (!persistScanHistory(nextHistory)) return;
      scanHistory = nextHistory;
      renderScanHistory();
      scanHistoryStatus.textContent = "Scan deleted from this device.";
    }
  });

  scanHistoryClear.addEventListener("click", () => {
    try {
      localStorage.removeItem(scanHistoryKey);
      scanHistory = [];
      scanHistorySearch.value = "";
      renderScanHistory();
      scanHistoryStatus.textContent = "Scan history cleared from this device.";
    } catch (error) {
      console.error("Could not clear QR scan history.", error);
      scanHistoryStatus.textContent = "Could not clear saved scan history.";
    }
  });

  scanHistorySearch.addEventListener("input", renderScanHistory);

  scanHistoryCopyAll.addEventListener("click", async () => {
    const entries = getFilteredScanHistory();
    if (!entries.length) return;
    try {
      await navigator.clipboard.writeText(entries.map((entry) => entry.value).join("\n"));
      scanHistoryStatus.textContent =
        `Copied ${entries.length} saved scan${entries.length === 1 ? "" : "s"} as text.`;
    } catch (error) {
      console.error("Could not copy QR scan history.", error);
      scanHistoryStatus.textContent = "Could not copy scan history.";
    }
  });

  scanHistoryExport.addEventListener("click", () => {
    const entries = getFilteredScanHistory();
    if (!entries.length) return;
    try {
      downloadScanHistoryCsv(entries);
      scanHistoryStatus.textContent =
        `Exported ${entries.length} saved scan${entries.length === 1 ? "" : "s"} as CSV.`;
    } catch (error) {
      console.error("Could not export QR scan history.", error);
      scanHistoryStatus.textContent = "Could not export scan history.";
    }
  });

  renderPresetFields();
  renderQrTemplates();
  loadScanHistory();

  scanRetry.addEventListener("click", () => {
    if (lastScanAction === "camera") {
      cameraStart.click();
    } else {
      imageInput.click();
    }
  });

  function displayScanResult(value) {
    scanText.textContent = value;
    addScanToHistory(value);
    try {
      sessionStorage.setItem("handy-last-qr-result", value);
    } catch (error) {
      console.error("Could not remember the last QR result.", error);
    }
    let safeUrl = null;
    try {
      const parsed = new URL(value);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") safeUrl = parsed.toString();
    } catch {}
    scanOpen.hidden = !safeUrl;
    scanOpen.dataset.openUrl = safeUrl || "";
    scanResult.hidden = false;
    showScanStatus("QR code scanned successfully.");
    stopCamera();
  }

  function scanImageData(imageData) {
    if (typeof jsQR !== "function") {
      showScanStatus("QR scanning library is unavailable. Reload the page and try again.", true);
      return;
    }
    const code = jsQR(imageData.data, imageData.width, imageData.height, {
      inversionAttempts: "attemptBoth"
    });
    if (code) displayScanResult(code.data);
    else showScanStatus("No QR code found in that image. Try a clearer image.", true);
  }

  document.querySelector("#qrImageInput").addEventListener("change", async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    lastScanAction = "image";
    scanRetry.hidden = true;
    if (!file.type.startsWith("image/")) {
      showScanStatus("Choose an image file to scan.", true);
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      showScanStatus("Image is too large. Choose an image under 12 MB.", true);
      return;
    }

    try {
      showScanStatus("Scanning image…");
      scanResult.hidden = true;
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
      scanCanvas.width = Math.max(1, Math.round(bitmap.width * scale));
      scanCanvas.height = Math.max(1, Math.round(bitmap.height * scale));
      scanContext.drawImage(bitmap, 0, 0, scanCanvas.width, scanCanvas.height);
      bitmap.close();
      scanImageData(scanContext.getImageData(0, 0, scanCanvas.width, scanCanvas.height));
    } catch (error) {
      showScanStatus("Could not read that image. Try another image.", true);
    }
    event.target.value = "";
  });

  function stopCamera() {
    if (cameraFrame) cancelAnimationFrame(cameraFrame);
    cameraFrame = 0;
    if (cameraStream) {
      cameraStream.getTracks().forEach((track) => track.stop());
      cameraStream = null;
    }
    cameraVideo.pause();
    cameraVideo.srcObject = null;
    cameraFrameElement.hidden = true;
    cameraVideo.hidden = true;
    cameraStart.hidden = false;
    cameraSwitch.hidden = true;
    flashlightEnabled = false;
    flashlightToggle.hidden = true;
    flashlightToggle.textContent = "Turn flashlight on";
    flashlightToggle.setAttribute("aria-pressed", "false");
    cameraStop.hidden = true;
  }

  async function startCamera(facingMode) {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: facingMode } }
    });
    cameraStream = stream;
    cameraFacingMode = facingMode;
    cameraVideo.srcObject = stream;
    const videoTrack = stream.getVideoTracks()[0];
    const supportsFlashlight = typeof videoTrack?.getCapabilities === "function"
      && typeof videoTrack.applyConstraints === "function"
      && videoTrack.getCapabilities().torch === true;
    cameraFrameElement.hidden = false;
    cameraVideo.hidden = false;
    cameraStart.hidden = true;
    cameraSwitch.hidden = false;
    cameraSwitch.setAttribute(
      "aria-label",
      facingMode === "environment" ? "Switch to front camera" : "Switch to rear camera"
    );
    flashlightToggle.hidden = !supportsFlashlight;
    cameraStop.hidden = false;
    await cameraVideo.play();
    showScanStatus("Align the QR code inside the frame.");
    cameraFrame = requestAnimationFrame(scanCameraFrame);
  }

  function scanCameraFrame() {
    if (!cameraStream || cameraVideo.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
      cameraFrame = requestAnimationFrame(scanCameraFrame);
      return;
    }

    scanCanvas.width = cameraVideo.videoWidth;
    scanCanvas.height = cameraVideo.videoHeight;
    scanContext.drawImage(cameraVideo, 0, 0, scanCanvas.width, scanCanvas.height);
    const code = jsQR(scanContext.getImageData(0, 0, scanCanvas.width, scanCanvas.height).data, scanCanvas.width, scanCanvas.height, {
      inversionAttempts: "attemptBoth"
    });
    if (code) {
      displayScanResult(code.data);
      return;
    }
    cameraFrame = requestAnimationFrame(scanCameraFrame);
  }

  cameraStart.addEventListener("click", async () => {
    lastScanAction = "camera";
    scanRetry.hidden = true;
    if (!navigator.mediaDevices?.getUserMedia) {
      showScanStatus("Camera scanning requires HTTPS and a supported browser. Upload an image instead.", true);
      return;
    }
    try {
      showScanStatus("Requesting camera access…");
      scanResult.hidden = true;
      await startCamera(cameraFacingMode);
    } catch (error) {
      stopCamera();
      const cameraErrorMessages = {
        NotAllowedError: "Camera permission was denied. Allow camera access or upload an image.",
        NotFoundError: "No camera was found on this device. Upload an image to scan instead.",
        NotReadableError: "Camera is busy or unavailable. Close other camera apps or upload an image.",
        OverconstrainedError: "This camera cannot meet the requested settings. Upload an image to scan instead.",
        SecurityError: "Camera access is blocked. Open this site over HTTPS or upload an image."
      };
      const message = cameraErrorMessages[error.name] || "Could not access a camera. Upload an image to scan instead.";
      showScanStatus(message, true);
    }
  });

  cameraSwitch.addEventListener("click", async () => {
    if (!cameraStream) return;
    const nextFacingMode = cameraFacingMode === "environment" ? "user" : "environment";
    stopCamera();
    cameraStart.hidden = true;
    showScanStatus("Switching cameras…");
    try {
      await startCamera(nextFacingMode);
    } catch (error) {
      stopCamera();
      showScanStatus("Could not switch cameras. Restart the camera or upload an image.", true);
    }
  });

  flashlightToggle.addEventListener("click", async () => {
    const videoTrack = cameraStream?.getVideoTracks()[0];
    if (!videoTrack || flashlightToggle.hidden) return;
    const nextState = !flashlightEnabled;
    try {
      await videoTrack.applyConstraints({ advanced: [{ torch: nextState }] });
      flashlightEnabled = nextState;
      flashlightToggle.textContent = nextState ? "Turn flashlight off" : "Turn flashlight on";
      flashlightToggle.setAttribute("aria-pressed", nextState.toString());
      showScanStatus(
        `${nextState ? "Flashlight on" : "Flashlight off"}. Align the QR code inside the frame.`
      );
    } catch (error) {
      showScanStatus("Could not change the flashlight setting on this camera.", true);
    }
  });

  cameraStop.addEventListener("click", () => {
    stopCamera();
    showScanStatus("Camera stopped. Choose an image or start the camera again.");
  });

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden || !cameraStream) return;
    stopCamera();
    showScanStatus("Camera stopped because you left this tab. Choose Use camera to restart.");
  });

  document.querySelector("#qrGenerateTab").addEventListener("click", () => {
    creator.hidden = false;
    scanner.hidden = true;
    document.querySelector("#qrGenerateTab").classList.add("active");
    document.querySelector("#qrGenerateTab").setAttribute("aria-selected", "true");
    document.querySelector("#qrScanTab").classList.remove("active");
    document.querySelector("#qrScanTab").setAttribute("aria-selected", "false");
    stopCamera();
  });

  document.querySelector("#qrScanTab").addEventListener("click", () => {
    creator.hidden = true;
    scanner.hidden = false;
    document.querySelector("#qrScanTab").classList.add("active");
    document.querySelector("#qrScanTab").setAttribute("aria-selected", "true");
    document.querySelector("#qrGenerateTab").classList.remove("active");
    document.querySelector("#qrGenerateTab").setAttribute("aria-selected", "false");
    showScanStatus("Choose a QR image or start the camera.");
  });

  document.querySelector("#qrScanCopy").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(scanText.textContent);
      showToast("Scanned text copied");
    } catch {
      showToast("Clipboard is unavailable in this browser");
    }
  });

  scanOpen.addEventListener("click", () => {
    const url = scanOpen.dataset.openUrl;
    if (!url) return;
    window.open(url, "_blank", "noopener,noreferrer");
  });

  window.openQrCode = function (mode = "create", preset) {
    if (typeof preset?.qrText === "string") text.value = preset.qrText;
    window.openAccessibleModal(modal);
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    if (mode === "scan") {
      document.querySelector("#qrScanTab").click();
      cameraStart.focus();
    } else {
      document.querySelector("#qrGenerateTab").click();
      text.focus();
      generateQr();
    }
  };

  function close() {
    stopCamera();
    modal.hidden = true;
    document.body.style.overflow = "";
  }

  modal.querySelectorAll("[data-close-qr]").forEach((element) => {
    element.addEventListener("click", close);
  });
  document.addEventListener("keydown", (event) => {
    if (!modal.hidden && event.key === "Escape") close();
  });
}

const qrCodeInitialization = initializeQrCode();
window.handyToolInitialization.set("qr", qrCodeInitialization);
qrCodeInitialization.catch((error) => console.error(error));
