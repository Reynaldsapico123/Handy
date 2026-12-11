window.handyToolInitialization = new Map();

if (new URLSearchParams(window.location.search).has("embed")) {
  document.body.classList.add("handy-embedded-app");
}

const themeToggle = document.querySelector("#themeToggle");
const searchForm = document.querySelector("#searchForm");
const searchInput = document.querySelector("#searchInput");
const toolGrid = document.querySelector("#toolGrid");
toolGrid?.querySelectorAll(":scope > a.tool-item").forEach((link) => {
  const entry = document.createElement("article");
  entry.className = "tool-entry";
  entry.dataset.category = link.dataset.category;
  entry.dataset.name = link.dataset.name;
  link.removeAttribute("data-category");
  link.removeAttribute("data-name");
  link.before(entry);
  entry.append(link);
});
const toolCards = [...(toolGrid?.querySelectorAll(":scope > .tool-entry") || [])];
const legacyToolNameAliases = {
  "Currency Exchange": "Currency Converter",
  "QR Code Maker": "QR Code Generator"
};
function canonicalToolName(name) {
  return typeof name === "string" && Object.hasOwn(legacyToolNameAliases, name)
    ? legacyToolNameAliases[name]
    : name;
}
const toast = document.querySelector("#toast");
const searchSuggestions = document.querySelector("#searchSuggestions");
const searchSuggestionList = document.querySelector("#searchSuggestionList");
const searchNoResults = document.querySelector("#searchNoResults");
const searchSuggestionStatus = document.querySelector("#searchSuggestionStatus");
const connectionStatus = document.querySelector("#connectionStatus");
const connectionStatusText = document.querySelector("#connectionStatusText");
const offlineNotice = document.querySelector("#offlineNotice");
const offlineNoticeText = document.querySelector("#offlineNoticeText");
const dismissOfflineNotice = document.querySelector("#dismissOfflineNotice");
const installAppContainer = document.querySelector("#installAppContainer");
const installAppButton = document.querySelector("#installApp");
const installAppInstructions = document.querySelector("#installAppInstructions");
const updateNotice = document.querySelector("#updateNotice");
const updateNowButton = document.querySelector("#updateNow");
const updateLaterButton = document.querySelector("#updateLater");
const exportSettingsBackupButton = document.querySelector("#exportSettingsBackup");
const importSettingsBackupButton = document.querySelector("#importSettingsBackup");
const settingsBackupFile = document.querySelector("#settingsBackupFile");
const backupStatus = document.querySelector("#backupStatus");
const backupPreview = document.querySelector("#backupPreview");
const backupChangeSummary = document.querySelector("#backupChangeSummary");
const backupChangeList = document.querySelector("#backupChangeList");
const selectAllBackupChanges = document.querySelector("#selectAllBackupChanges");
const confirmBackupRestore = document.querySelector("#confirmBackupRestore");
const cancelBackupRestore = document.querySelector("#cancelBackupRestore");
const backupUndoPanel = document.querySelector("#backupUndoPanel");
const backupUndoStatus = document.querySelector("#backupUndoStatus");
const undoBackupRestoreButton = document.querySelector("#undoBackupRestore");
let pendingBackupData = null;
let pendingBackupCurrentData = null;
let pendingBackupChanges = [];
let pendingBackupUndo = null;
let selectedSuggestionIndex = -1;
const favoritesKey = "handy-favorite-tools";
const recentKey = "handy-recent-tools";
const toolLayoutKey = "handy-tool-layout";
const toolUsageKey = "handy-tool-usage";
const recentSearchesKey = "handy-recent-searches";
const personalizationPresetKey = "handy-personalization-preset";
const mobileQuickActionsKey = "handy-mobile-quick-actions";
const feedbackDraftKey = "handy-feedback-draft";
const backupFormat = "handy-settings-backup";
const lastRestoreUndoKey = "handy-last-restore-undo";
const restoreUndoRetentionMs = 7 * 24 * 60 * 60 * 1000;
const travelKitStorageKey = "handy-travel-kit";
const personalPackingTemplatesKey = "handy-packing-templates";
const personalPackingTemplatesChangedAtKey = "handy-packing-templates-changed-at";
const savedArrivalCardStorageKey = "handy-saved-arrival-card";
const travelKitAccountStoragePrefix = `${travelKitStorageKey}:account:`;
const backupKeys = [
  favoritesKey,
  recentKey,
  toolLayoutKey,
  toolUsageKey,
  personalizationPresetKey,
  mobileQuickActionsKey,
  travelKitStorageKey,
  personalPackingTemplatesKey,
  "handy-theme",
  "handy-currency-pair",
  "handy-currency-live-rates",
  "handy-currency-favorites",
  "handy-currency-recent",
  "handy-world-clock",
  "handy-world-clock-meeting",
  "handy-unit-converter",
  "handy-unit-converter-favorites",
  "handy-unit-converter-recent",
  "handy-timer-duration"
];

const handySyncPendingKey = "handy-cloud-sync-pending";
const handySettingsMutationEvent = "handy:settings-changed";

function getSettingsStorageKey(key) {
  if (key === travelKitStorageKey) return activeTravelKitStorageKey;
  if (key === personalPackingTemplatesKey) return `${activeTravelKitStorageKey}:packing-templates`;
  if (key === personalPackingTemplatesChangedAtKey) return `${activeTravelKitStorageKey}:packing-templates-changed-at`;
  return key;
}

if (!window.__handySettingsStoragePatched) {
  window.__handySettingsStoragePatched = true;
  const backupKeySet = new Set(backupKeys);
  const originalSetItem = Storage.prototype.setItem;
  const originalRemoveItem = Storage.prototype.removeItem;
  const notifySettingsChanged = (key) => {
    const normalizedStorageKey = String(key);
    if (normalizedStorageKey.endsWith(":packing-templates-changed-at")) return;
    const normalizedKey = normalizedStorageKey.endsWith(":packing-templates")
      ? personalPackingTemplatesKey
      : normalizedStorageKey;
    if (!backupKeySet.has(normalizedKey)) return;
    const suppressNotification = window.__handyApplyingSyncState === true;
    window.setTimeout(() => {
      if (suppressNotification) return;
      window.dispatchEvent(new CustomEvent(handySettingsMutationEvent, { detail: { key: normalizedKey } }));
    }, 0);
  };
  Storage.prototype.setItem = function setHandyStorageItem(key, value) {
    originalSetItem.call(this, key, value);
    notifySettingsChanged(key);
  };
  Storage.prototype.removeItem = function removeHandyStorageItem(key) {
    originalRemoveItem.call(this, key);
    notifySettingsChanged(key);
  };
}
let installPrompt = null;
let updateRegistration = null;
let reloadAfterUpdate = false;
const updateHistoryKey = "handy-update-history";
const welcomeDismissedKey = "handy-welcome-dismissed";
const toolModalObservers = new WeakSet();
const toolLinks = {
  calculator: { opener: "openCalculator", script: "calculator.js", styles: ["calculator.css"], modal: "#calculatorModal", name: "Calculator" },
  "unit-converter": { opener: "openUnitConverter", script: "unit-converter.js", styles: ["unit-converter.css"], modal: "#unitConverterModal", name: "Unit Converter" },
  "bill-splitter": { opener: "openBillSplitter", script: "bill-splitter.js", modal: "#billSplitterModal", name: "Bill Splitter" },
  "recipe-scaler": { opener: "openRecipeScaler", script: "recipe-scaler.js", modal: "#recipeScalerModal", name: "Recipe Scaler" },
  timer: { opener: "openTimer", script: "timer.js", styles: ["timer.css"], modal: "#timerModal", name: "Timer & Stopwatch" },
  "world-clock": { opener: "openWorldClock", script: "world-clock.js", styles: ["world-clock.css"], modal: "#worldClockModal", name: "World Clock" },
  currency: { opener: "openCurrency", script: "currency.js", styles: ["currency.css"], modal: "#currencyModal", name: "Currency Exchange" },
  qr: { opener: "openQrCode", script: "qr-code.js", styles: ["qr-code.css"], modal: "#qrModal", name: "QR Code Maker" },
  guides: { opener: "openGuides", script: "guides.js", styles: ["guides.css"], modal: "#guidesModal", name: "Helpful guides" },
  password: { opener: "openPasswordGenerator", script: "password-generator.js", styles: ["password-generator.css"], modal: "#passwordModal", name: "Password Generator" },
  color: { opener: "openColorConverter", script: "color-converter.js", styles: ["color-converter.css"], modal: "#colorModal", name: "Color Converter" }
};
const toolIdsByName = Object.fromEntries(
  Object.entries(toolLinks).map(([id, tool]) => [tool.name, id])
);
const toolSlugById = {
  calculator: "calculator",
  "unit-converter": "unit-converter",
  "bill-splitter": "bill-splitter",
  "recipe-scaler": "recipe-scaler",
  timer: "timer",
  "world-clock": "world-clock",
  currency: "currency-converter",
  qr: "qr-code-generator",
  password: "password-generator",
  color: "color-converter"
};
const toolScriptLoads = new Map();
const scriptLoads = new Map();
const stylesheetLoads = new Map();

const handyPages = ["home", "tools", "travelKit", "savedTools", "learn", "about", "feedback"];

function getCurrentHandyPage() {
  const hash = decodeURIComponent(window.location.hash.slice(1).trim());
  return handyPages.includes(hash) ? hash : "home";
}

function navigateHandyPage(pageId, updateHistory = true) {
  const page = handyPages.includes(pageId) ? pageId : "home";
  document.body.classList.add("handy-page-mode");
  document.body.classList.toggle("handy-home-page", page === "home");
  const privacyPanel = document.querySelector("#privacyPanel");
  const aboutPrivacyMount = document.querySelector("#aboutPrivacyMount");
  const keyboardShortcuts = document.querySelector("#keyboardShortcuts");
  const footer = document.querySelector("footer");
  if (page === "savedTools") {
    document.querySelector("#savedTools")?.append(privacyPanel, keyboardShortcuts);
  } else if (page === "about") {
    if (privacyPanel && aboutPrivacyMount) aboutPrivacyMount.append(privacyPanel);
    if (keyboardShortcuts && footer) footer.append(keyboardShortcuts);
  } else {
    if (privacyPanel && footer) footer.append(privacyPanel);
    if (keyboardShortcuts && footer) footer.append(keyboardShortcuts);
  }
  document.querySelectorAll("[data-handy-page]").forEach((section) => {
    const active = section.dataset.handyPage === page;
    section.classList.toggle("active", active);
  });
  document.querySelectorAll("[data-handy-page-link]").forEach((link) => {
    const active = link.dataset.handyPageLink === page;
    link.classList.toggle("active", active);
    if (active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  if (updateHistory && window.location.hash !== `#${page}`) {
    window.history.pushState({ handyPage: page }, "", `#${page}`);
  }
  if (page === "travelKit") {
    loadScript("itinerary-notes.js").catch((error) => {
      console.error("Could not load Travel Kit planning tools.", error);
      showToast("Travel Kit planning tools could not be loaded.");
    });
  }
  if (page === "feedback") refreshHandyFeedbackAuth();
  window.scrollTo(0, 0);
}

document.querySelectorAll("[data-handy-page-link], .feedback-back").forEach((link) => {
  link.addEventListener("click", (event) => {
    const page = link.dataset.handyPageLink ||
      (link.getAttribute("href") === "#home" ? "home" : null);
    if (!page) return;
    event.preventDefault();
    navigateHandyPage(page);
  });
});

window.addEventListener("hashchange", () => navigateHandyPage(getCurrentHandyPage(), false));
window.addEventListener("load", () => navigateHandyPage(getCurrentHandyPage(), false));
window.navigateHandyPage = navigateHandyPage;

window.handyFetchToolFragment = async function (name) {
  // Fragments use a dedicated path to avoid collision with clean SEO routes.
  const buildId = document.querySelector('meta[name="handy-build"]')?.content || "development";
  const fragmentUrl = new URL(`/fragments/${encodeURIComponent(name)}.html`, window.location.href);
  fragmentUrl.searchParams.set("v", buildId);
  let response;
  // The build ID makes the precached fragment immutable for this release.
  if ("caches" in window) {
    try {
      response = await caches.match(fragmentUrl);
    } catch (error) {
      console.warn(`Could not read the cached ${name} tool panel.`, error);
    }
  }
  if (!response?.ok) response = await fetch(fragmentUrl);
  if (!response.ok) throw new Error(`Could not load the ${name} tool panel.`);
  return response;
};

function loadScript(source) {
  const buildId = document.querySelector('meta[name="handy-build"]')?.content || "development";
  const url = new URL(source, window.location.href);
  url.searchParams.set("v", buildId);
  const src = url.toString();
  if (scriptLoads.has(src)) return scriptLoads.get(src);

  const loading = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.onload = resolve;
    script.onerror = () => {
      scriptLoads.delete(src);
      script.remove();
      reject(new Error(`Could not load ${source}`));
    };
    document.head.append(script);
  });
  scriptLoads.set(src, loading);
  return loading;
}

function loadStylesheet(source) {
  const buildId = document.querySelector('meta[name="handy-build"]')?.content || "development";
  const url = new URL(source, window.location.href);
  url.searchParams.set("v", buildId);
  const href = url.toString();
  if (stylesheetLoads.has(href)) return stylesheetLoads.get(href);

  const loading = new Promise((resolve, reject) => {
    const stylesheet = document.createElement("link");
    stylesheet.rel = "stylesheet";
    stylesheet.href = href;
    stylesheet.onload = resolve;
    stylesheet.onerror = () => {
      stylesheetLoads.delete(href);
      stylesheet.remove();
      reject(new Error(`Could not load ${source}`));
    };
    document.head.append(stylesheet);
  });
  stylesheetLoads.set(href, loading);
  return loading;
}

function loadToolModule(toolId) {
  if (toolScriptLoads.has(toolId)) return toolScriptLoads.get(toolId);
  const tool = toolLinks[toolId];
  const loading = (async () => {
    const prerequisites = (tool.styles || []).map(loadStylesheet);
    if (toolId === "qr") {
      prerequisites.push(
        loadScript("node_modules/qrcode-generator/dist/qrcode.js"),
        loadScript("node_modules/jsqr/dist/jsQR.js")
      );
    }
    await Promise.all(prerequisites);
    await loadScript(tool.script);
    const initialization = window.handyToolInitialization.get(toolId);
    if (!initialization) throw new Error(`${tool.name} did not register its initialization.`);
    await initialization;
  })();
  toolScriptLoads.set(toolId, loading);
  return loading;
}

function updateConnectionStatus() {
  const isOnline = navigator.onLine;
  connectionStatus.dataset.state = isOnline ? "online" : "offline";
  connectionStatusText.textContent = isOnline ? "Online" : "Offline";
  connectionStatus.title = isOnline
    ? "Online. Live features can connect to their services."
    : "Offline. Saved tools work; currency exchange uses reference rates.";
  if (isOnline) {
    offlineNotice.hidden = true;
  } else {
    offlineNotice.hidden = false;
    offlineNoticeText.textContent = "You're offline. Recipe Scaler, Bill Splitter, QR, guides, and saved tools remain available.";
  }
}

window.addEventListener("online", updateConnectionStatus);
window.addEventListener("offline", updateConnectionStatus);
dismissOfflineNotice.addEventListener("click", () => {
  offlineNotice.hidden = true;
});
updateConnectionStatus();

function updateToolUrl(toolId, mode) {
  const url = new URL(window.location.href);
  const previous = `${url.searchParams.get("tool") || ""}:${url.searchParams.get("mode") || ""}`;
  url.searchParams.set("tool", toolId);
  if (toolId === "qr" && mode === "scan") url.searchParams.set("mode", "scan");
  else url.searchParams.delete("mode");
  const next = `${toolId}:${mode === "scan" ? "scan" : ""}`;
  if (previous !== next) window.history.pushState({ handyTool: toolId }, "", url);
}

function canonicalToolUrl(toolId, mode) {
  const url = new URL(window.location.origin);
  url.pathname = "/";
  url.searchParams.set("tool", toolId);
  if (toolId === "qr" && mode === "scan") {
    url.searchParams.set("mode", "scan");
  }
  return url.toString();
}

async function shareToolLink(toolId, modal) {
  const tool = toolLinks[toolId];
  const mode = toolId === "qr" && modal.querySelector("#qrScanTab").getAttribute("aria-selected") === "true"
    ? "scan"
    : undefined;
  updateToolUrl(toolId, mode);
  const url = canonicalToolUrl(toolId, mode);
  const shareData = { title: `Handy · ${tool.name}`, text: `Open ${tool.name} in Handy`, url };

  if (typeof navigator.share === "function") {
    try {
      await navigator.share(shareData);
      return;
    } catch (error) {
      if (error.name === "AbortError") return;
      console.error("Could not share the Handy tool link.", error);
    }
  }

  try {
    if (!navigator.clipboard?.writeText) throw new Error("Clipboard access is unavailable.");
    await navigator.clipboard.writeText(url);
    showToast("Tool link copied.");
  } catch (error) {
    console.error("Could not copy the Handy tool link.", error);
    showToast("Could not copy the link. Copy it from the address bar.");
  }
}

function addToolShareButton(toolId) {
  const modal = document.querySelector(toolLinks[toolId].modal);
  const closeButton = modal?.querySelector(".modal-close");
  if (!modal || !closeButton || modal.querySelector(".tool-share")) return;

  const button = document.createElement("button");
  button.type = "button";
  button.className = "tool-share";
  button.textContent = "Share";
  button.setAttribute("aria-label", `Share link to ${toolLinks[toolId].name}`);
  button.addEventListener("click", () => shareToolLink(toolId, modal));
  closeButton.before(button);

  if (toolId === "qr") {
    modal.querySelector("#qrScanTab").addEventListener("click", () => updateToolUrl("qr", "scan"));
    modal.querySelector("#qrGenerateTab").addEventListener("click", () => updateToolUrl("qr"));
  }
}

function clearToolUrl(toolId) {
  const url = new URL(window.location.href);
  if (url.searchParams.get("tool") !== toolId) return;
  url.searchParams.delete("tool");
  url.searchParams.delete("mode");
  window.history.replaceState(window.history.state, "", url);
}

window.addEventListener("popstate", () => {
  const url = new URL(window.location.href);
  const toolId = url.searchParams.get("tool");
  const mode = toolId === "qr" && url.searchParams.get("mode") === "scan" ? "scan" : undefined;
  if (toolId && toolLinks[toolId]) {
    openLinkedTool(toolId, mode);
    return;
  }
  Object.values(toolLinks).forEach((tool) => {
    const modal = document.querySelector(tool.modal);
    if (modal) modal.hidden = true;
  });
});

function observeToolModal(toolId) {
  const modal = document.querySelector(toolLinks[toolId].modal);
  if (!modal || toolModalObservers.has(modal)) return;
  toolModalObservers.add(modal);
  new MutationObserver(() => {
    if (modal.hidden) clearToolUrl(toolId);
  }).observe(modal, { attributes: true, attributeFilter: ["hidden"] });
}

function showRecoveryReload(recoveryKey, message) {
  showToast(message, {
    label: "Reload",
    onClick: () => {
      try {
        sessionStorage.removeItem(recoveryKey);
      } catch (error) {
        console.error("Could not reset the Handy recovery state.", error);
      }
      window.location.reload();
    }
  });
}

async function openLinkedTool(toolId, mode, settings) {
  const tool = toolLinks[toolId];
  if (!tool) return false;
  try {
    await loadToolModule(toolId);
  } catch (error) {
    console.error(`Could not load ${tool.name}.`, error);
    showToast(`${tool.name} could not be loaded.`);
    return false;
  }
  const open = tool && window[tool.opener];
  if (typeof open !== "function") {
    console.error(`${tool.name} did not provide its open function.`);
    const recoveryKey = "handy-open-recovery";
    updateToolUrl(toolId, mode);
    let recoveredForBuild = null;
    try {
      recoveredForBuild = sessionStorage.getItem(recoveryKey);
    } catch {}
    const buildId = document.querySelector('meta[name="handy-build"]')?.content || "unknown";
    if (recoveredForBuild !== buildId) {
      try {
        sessionStorage.setItem(recoveryKey, buildId);
        if ("serviceWorker" in navigator) {
          const registrations = await navigator.serviceWorker.getRegistrations();
          await Promise.all(registrations
            .filter((registration) => new URL(registration.scope).origin === location.origin)
            .map((registration) => registration.unregister()));
        }
        if ("caches" in window) {
          const cacheNames = await caches.keys();
          await Promise.all(cacheNames
            .filter((name) => name.startsWith("handy-"))
            .map((name) => caches.delete(name)));
        }
        showToast("Refreshing Handy to restore tools…");
        const url = new URL(location.href);
        url.searchParams.set("recovered", buildId);
        location.replace(url);
      } catch (error) {
        console.error("Could not recover the stale Handy app.", error);
        showRecoveryReload(recoveryKey, "Handy could not restore this tool. Try reloading.");
      }
    } else {
      showRecoveryReload(recoveryKey, "This tool still could not start. Try reloading Handy.");
    }
    return false;
  }
  observeToolModal(toolId);
  addToolShareButton(toolId);
  updateToolUrl(toolId, mode);
  if (toolId === "qr") open(mode, settings);
  else open(settings);
  return true;
}

window.addEventListener("load", async () => {
  const url = new URL(window.location.href);
  const rawToolId = url.searchParams.get("tool");
  const toolId = rawToolId?.trim().toLowerCase() || null;
  if (!toolId) {
    if (url.searchParams.has("mode")) {
      url.searchParams.delete("mode");
      window.history.replaceState(window.history.state, "", url);
    }
    return;
  }
  if (!toolLinks[toolId]) {
    url.searchParams.delete("tool");
    url.searchParams.delete("mode");
    window.history.replaceState(window.history.state, "", url);
    showToast("This Handy tool link is not recognized.");
    return;
  }

  const mode = toolId === "qr" && url.searchParams.get("mode") === "scan" ? "scan" : undefined;
  const normalizedMode = mode === "scan" ? "scan" : null;
  if (
    url.searchParams.getAll("tool").length !== 1
    || rawToolId !== toolId
    || url.searchParams.get("mode") !== normalizedMode
    || url.searchParams.getAll("mode").length > (normalizedMode ? 1 : 0)
  ) {
    url.searchParams.set("tool", toolId);
    if (normalizedMode) url.searchParams.set("mode", normalizedMode);
    else url.searchParams.delete("mode");
    window.history.replaceState(window.history.state, "", url);
  }

  await openLinkedTool(toolId, mode);
});

function isInstalledApp() {
  return window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
}

function showManualInstallInstructions() {
  const isAppleMobile = /iPhone|iPad|iPod/i.test(navigator.userAgent)
    || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  installAppInstructions.textContent = isAppleMobile
    ? "In Safari, tap Share, then choose Add to Home Screen."
    : "Open your browser menu and choose Install app or Add to Home screen.";
  installAppInstructions.hidden = false;
}

if (isInstalledApp()) installAppContainer.hidden = true;

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt = event;
  installAppInstructions.hidden = true;
});

installAppButton.addEventListener("click", async () => {
  if (!installPrompt) {
    showManualInstallInstructions();
    return;
  }

  const prompt = installPrompt;
  installPrompt = null;
  try {
    await prompt.prompt();
    const choice = await prompt.userChoice;
    if (choice.outcome === "accepted") showToast("Handy is being installed.");
    else showManualInstallInstructions();
  } catch (error) {
    console.error("Could not open the app install prompt.", error);
    showManualInstallInstructions();
  }
});

window.addEventListener("appinstalled", () => {
  installPrompt = null;
  installAppContainer.hidden = true;
  showToast("Handy was installed.");
});

function showUpdateNotice(registration) {
  if (!registration.waiting || !navigator.serviceWorker.controller) return;
  if (sessionStorage.getItem("handy-update-dismissed") === "true") return;
  updateRegistration = registration;
  updateNotice.hidden = false;
}

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  window.addEventListener("load", async () => {
    try {
      const registration = await navigator.serviceWorker.register("/sw.js");
      window.dispatchEvent(new CustomEvent("handy-cache-recovery", {
        detail: { state: "ready", message: "Offline recovery ready." }
      }));
      if (registration.waiting) showUpdateNotice(registration);
      registration.addEventListener("updatefound", () => {
        const installing = registration.installing;
        if (!installing) return;
        installing.addEventListener("statechange", () => {
          if (installing.state === "installed") showUpdateNotice(registration);
        });
      });
    } catch (error) {
      console.error("Could not register the Handy service worker.", error);
      window.dispatchEvent(new CustomEvent("handy-cache-recovery", {
        detail: { state: "blocked", message: "Offline recovery unavailable. Online tools may still work." }
      }));
    }
  });

  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!reloadAfterUpdate) return;
    reloadAfterUpdate = false;
    window.location.reload();
  });
}

updateLaterButton.addEventListener("click", () => {
  updateNotice.hidden = true;
  sessionStorage.setItem("handy-update-dismissed", "true");
});

updateNowButton.addEventListener("click", () => {
  const waitingWorker = updateRegistration?.waiting;
  if (!waitingWorker) {
    updateNotice.hidden = true;
    return;
  }

  reloadAfterUpdate = true;
  updateNowButton.disabled = true;
  updateLaterButton.disabled = true;
  updateNowButton.textContent = "Updating…";
  try {
    const incomingBuild =
      document.querySelector('meta[name="handy-build"]')?.content || "unknown";
    let history = [];
    try {
      const saved = JSON.parse(localStorage.getItem(updateHistoryKey) || "[]");
      history = Array.isArray(saved) ? saved : [];
    } catch {
      history = [];
    }
    history.unshift({
      build: incomingBuild,
      at: new Date().toISOString()
    });
    localStorage.setItem(updateHistoryKey, JSON.stringify(history.slice(0, 5)));
    sessionStorage.removeItem("handy-update-dismissed");
    waitingWorker.postMessage("SKIP_WAITING");
  } catch (error) {
    reloadAfterUpdate = false;
    updateNowButton.disabled = false;
    updateLaterButton.disabled = false;
    updateNowButton.textContent = "Refresh";
    console.error("Could not activate the Handy update.", error);
    showToast("Could not apply the update. Please try again.");
  }
});

function readStoredList(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    if (!Array.isArray(value)) return [];
    return key === favoritesKey || key === recentKey
      ? value.map(canonicalToolName)
      : value;
  } catch {
    return [];
  }
}

let activeToolCategory = "all";

function readRecentSearches() {
  return readStoredList(recentSearchesKey)
    .filter((query) => typeof query === "string" && query.trim())
    .slice(0, 5);
}

function saveRecentSearch(query) {
  const normalized = query.trim();
  if (!normalized) return;
  const searches = [normalized, ...readRecentSearches().filter((item) =>
    item.toLowerCase() !== normalized.toLowerCase()
  )].slice(0, 5);
  try {
    localStorage.setItem(recentSearchesKey, JSON.stringify(searches));
  } catch (error) {
    console.error("Could not save recent searches.", error);
  }
}

function escapeSearchHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function applyToolFilters() {
  const query = searchInput.value.trim().toLowerCase();
  let matches = 0;
  toolCards.forEach((card) => {
    card.classList.remove("hidden");
    const categoryMatches = activeToolCategory === "all"
      || card.dataset.category === activeToolCategory;
    const queryMatches = !query
      || card.dataset.name.includes(query)
      || card.textContent.toLowerCase().includes(query);
    const isMatch = categoryMatches && queryMatches;
    card.style.display = isMatch ? "" : "none";
    if (isMatch) matches += 1;
  });
  return matches;
}

function saveFavoriteTools() {
  const favorites = toolCards
    .filter((card) => card.querySelector(".favorite-tool")?.classList.contains("active"))
    .map((card) => card.querySelector("h3").textContent);
  localStorage.setItem(favoritesKey, JSON.stringify(favorites));
  renderSavedTools();
  renderDashboardInsights();
  renderDashboardInsights();
}

function saveRecentTool(name) {
  const recent = readStoredList(recentKey).filter((item) => item !== name);
  recent.unshift(name);
  localStorage.setItem(recentKey, JSON.stringify(recent.slice(0, 4)));
  renderSavedTools();
}

const savedFavorites = readStoredList(favoritesKey);
const toolLayoutStorageKey = "handy-tool-layout";
toolCards.forEach((card) => {
  const title = card.querySelector("h3").textContent;
  const favorite = document.createElement("button");
  favorite.type = "button";
  favorite.className = "favorite-tool";
  favorite.setAttribute("aria-label", `Favorite ${title}`);
  favorite.setAttribute("aria-pressed", savedFavorites.includes(title).toString());
  favorite.textContent = "★";
  if (savedFavorites.includes(title)) favorite.classList.add("active");
  favorite.addEventListener("click", (event) => {
    event.stopPropagation();
    favorite.classList.toggle("active");
    favorite.setAttribute("aria-pressed", favorite.classList.contains("active").toString());
    saveFavoriteTools();
  });
  card.prepend(favorite);
});

const customizableToolNames = toolCards.map((card) => card.querySelector("h3").textContent);
const toolLayoutKeySet = new Set(customizableToolNames);

function readToolLayout() {
  try {
    const stored = JSON.parse(localStorage.getItem(toolLayoutStorageKey) || "null");
    if (!stored || !Array.isArray(stored.order) || !Array.isArray(stored.hidden)) return null;
    const order = [...new Set(stored.order.map(canonicalToolName))]
      .filter((name) => toolLayoutKeySet.has(name));
    const hidden = [...new Set(stored.hidden.map(canonicalToolName))]
      .filter((name) => toolLayoutKeySet.has(name));
    const completeOrder = [
      ...order,
      ...customizableToolNames.filter((name) => !order.includes(name))
    ];
    return {
      order: completeOrder,
      hidden: [...new Set(hidden)]
    };
  } catch {
    return null;
  }
}

let toolLayout = readToolLayout() || {
  order: customizableToolNames,
  hidden: []
};

const personalizationPresets = {
  work: ["Calculator", "Unit Converter", "Timer & Stopwatch"],
  travel: ["Currency Converter", "World Clock", "QR Code Generator", "Unit Converter"],
  study: ["Calculator", "Timer & Stopwatch", "World Clock"]
};
const personalizationPresetStatus = document.querySelector("#personalizationPresetStatus");

function readPersonalizationPreset() {
  const preset = localStorage.getItem(personalizationPresetKey);
  return Object.hasOwn(personalizationPresets, preset) ? preset : null;
}

function updatePersonalizationPresetUi() {
  const preset = readPersonalizationPreset();
  document.querySelectorAll("[data-personalization-preset]").forEach((button) => {
    const active = button.dataset.personalizationPreset === preset;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", active.toString());
  });
  if (personalizationPresetStatus) {
    personalizationPresetStatus.textContent = preset
      ? `${preset[0].toUpperCase()}${preset.slice(1)} preset is active.`
      : "Using your custom layout.";
  }
  if (typeof renderDashboardInsights === "function") renderDashboardInsights();
}

function applyPersonalizationPreset(presetName) {
  const presetNames = personalizationPresets[presetName];
  if (!presetNames) return;
  toolLayout = {
    order: [
      ...presetNames,
      ...customizableToolNames.filter((name) => !presetNames.includes(name))
    ],
    hidden: customizableToolNames.filter((name) => !presetNames.includes(name))
  };
  try {
    localStorage.setItem(personalizationPresetKey, presetName);
  } catch (error) {
    console.error("Could not save the personalization preset.", error);
  }
  saveToolLayout();
  updatePersonalizationPresetUi();
  showToast(`${presetName[0].toUpperCase()}${presetName.slice(1)} preset applied.`);
}

function saveToolLayout() {
  localStorage.setItem(toolLayoutStorageKey, JSON.stringify(toolLayout));
  applyToolLayout();
  renderToolCustomizer();
  showToast("Tool layout saved.");
}

function applyToolLayout() {
  const grid = document.querySelector("#toolGrid");
  toolLayout.order.forEach((name) => {
    const card = toolCards.find((item) => item.querySelector("h3").textContent === name);
    if (card) grid.appendChild(card);
  });
  toolCards.forEach((card) => {
    const name = card.querySelector("h3").textContent;
    card.hidden = toolLayout.hidden.includes(name);
  });
}

function recordToolUsage(name) {
  let usage = {};
  try {
    const stored = JSON.parse(localStorage.getItem(toolUsageKey) || "{}");
    if (stored && typeof stored === "object" && !Array.isArray(stored)) usage = stored;
  } catch {
    usage = {};
  }
  if (!toolLayoutKeySet.has(name)) return;
  const count = Number.isFinite(usage[name]) ? usage[name] : 0;
  usage[name] = count + 1;
  localStorage.setItem(toolUsageKey, JSON.stringify(usage));
  renderDashboardInsights();
}

function renderToolCustomizer() {
  const list = document.querySelector("#toolCustomizerList");
  list.replaceChildren();
  toolLayout.order.forEach((name, index) => {
    const row = document.createElement("div");
    row.className = "tool-customizer-row";
    row.dataset.toolName = name;

    const visibility = document.createElement("button");
    visibility.type = "button";
    visibility.className = "tool-visibility";
    const hidden = toolLayout.hidden.includes(name);
    visibility.setAttribute("aria-pressed", (!hidden).toString());
    visibility.setAttribute("aria-label", `${hidden ? "Show" : "Hide"} ${name}`);
    visibility.textContent = hidden ? "Hidden" : "Visible";
    visibility.addEventListener("click", () => {
      toolLayout.hidden = hidden
        ? toolLayout.hidden.filter((item) => item !== name)
        : [...toolLayout.hidden, name];
      saveToolLayout();
    });

    const label = document.createElement("span");
    label.className = "tool-customizer-name";
    label.textContent = name;

    const moveUp = document.createElement("button");
    moveUp.type = "button";
    moveUp.className = "tool-order-button";
    moveUp.textContent = "↑";
    moveUp.setAttribute("aria-label", `Move ${name} earlier`);
    moveUp.disabled = index === 0;
    moveUp.addEventListener("click", () => moveTool(name, -1));

    const moveDown = document.createElement("button");
    moveDown.type = "button";
    moveDown.className = "tool-order-button";
    moveDown.textContent = "↓";
    moveDown.setAttribute("aria-label", `Move ${name} later`);
    moveDown.disabled = index === toolLayout.order.length - 1;
    moveDown.addEventListener("click", () => moveTool(name, 1));

    row.append(visibility, label, moveUp, moveDown);
    list.appendChild(row);
  });
}

function moveTool(name, offset) {
  const index = toolLayout.order.indexOf(name);
  const nextIndex = index + offset;
  if (nextIndex < 0 || nextIndex >= toolLayout.order.length) return;
  [toolLayout.order[index], toolLayout.order[nextIndex]] =
    [toolLayout.order[nextIndex], toolLayout.order[index]];
  saveToolLayout();
}

document.querySelector("#resetToolLayout").addEventListener("click", () => {
  const previousToolLayout = {
    order: [...toolLayout.order],
    hidden: [...toolLayout.hidden]
  };
  const previousPreset = localStorage.getItem(personalizationPresetKey);
  toolLayout = { order: [...customizableToolNames], hidden: [] };
  localStorage.removeItem(personalizationPresetKey);
  saveToolLayout();
  updatePersonalizationPresetUi();
  showToast("Tool layout reset.", {
    label: "Undo",
    onClick: () => {
      toolLayout = {
        order: [...previousToolLayout.order],
        hidden: [...previousToolLayout.hidden]
      };
      if (previousPreset === null) localStorage.removeItem(personalizationPresetKey);
      else localStorage.setItem(personalizationPresetKey, previousPreset);
      saveToolLayout();
      updatePersonalizationPresetUi();
      showToast("Tool layout restored.");
    }
  });
});

document.querySelectorAll("[data-personalization-preset]").forEach((button) => {
  button.addEventListener("click", () => {
    applyPersonalizationPreset(button.dataset.personalizationPreset);
  });
});

updatePersonalizationPresetUi();

applyToolLayout();
renderToolCustomizer();

const savedToolsGrid = document.querySelector("#savedToolsGrid");

function renderDashboardInsights() {
  const topToolElement = document.querySelector("#insightTopTool");
  const topToolDetail = document.querySelector("#insightTopToolDetail");
  const tripCountElement = document.querySelector("#insightTripCount");
  const tripDetailElement = document.querySelector("#insightTripDetail");
  const presetElement = document.querySelector("#insightPreset");
  const presetDetailElement = document.querySelector("#insightPresetDetail");
  if (!topToolElement || !tripCountElement || !presetElement) return;

  let usage = {};
  try {
    usage = JSON.parse(localStorage.getItem(toolUsageKey) || "{}") || {};
  } catch {
    usage = {};
  }
  const rankedTools = Object.entries(usage)
    .filter(([name, count]) => toolLayoutKeySet.has(name) && Number.isInteger(count) && count > 0)
    .sort(([, countA], [, countB]) => countB - countA);
  if (rankedTools.length) {
    const [[topName, topCount]] = rankedTools;
    topToolElement.textContent = topName;
    topToolDetail.textContent = `${topCount} open${topCount === 1 ? "" : "s"} recorded on this device`;
  } else {
    topToolElement.textContent = "Start exploring";
    topToolDetail.textContent = "Open a tool to build your usage summary";
  }

  let tripCount = 0;
  let nextTripName = "";
  try {
    const travelStore = JSON.parse(localStorage.getItem(activeTravelKitStorageKey) || "null");
    if (travelStore && Array.isArray(travelStore.trips)) {
      tripCount = travelStore.trips.length;
      nextTripName = travelStore.trips.find((trip) =>
        typeof trip.name === "string" && trip.name.trim()
      )?.name || "";
    }
  } catch {
    tripCount = 0;
  }
  tripCountElement.textContent = `${tripCount} trip${tripCount === 1 ? "" : "s"} saved`;
  tripDetailElement.textContent = nextTripName
    ? `Latest kit: ${nextTripName}`
    : "Your travel workspace is ready";

  const preset = readPersonalizationPreset();
  if (preset) {
    const label = preset[0].toUpperCase() + preset.slice(1);
    presetElement.textContent = `${label} mode`;
    presetDetailElement.textContent = `${personalizationPresets[preset].length} tools in this preset`;
  } else {
    presetElement.textContent = "Custom layout";
    presetDetailElement.textContent = "Choose a preset in Customize tools";
  }
}

function renderSavedTools() {
  const favorites = readStoredList(favoritesKey);
  const recent = readStoredList(recentKey);
  let usage = {};
  try {
    usage = JSON.parse(localStorage.getItem(toolUsageKey) || "{}") || {};
  } catch {
    usage = {};
  }
  const names = [...new Set([
    ...favorites,
    ...recent,
    ...toolLayout.order
      .filter((name) => Number.isFinite(usage[name]) && usage[name] > 0)
      .sort((a, b) => usage[b] - usage[a])
  ])];

  if (!names.length) {
    savedToolsGrid.innerHTML = '<div class="saved-tools-empty">Star a tool or open one to create your shortcuts.</div>';
    return;
  }

  const icons = {
    "Calculator": "±",
    "Unit Converter": "⇄",
    "World Clock": "◷",
    "Currency Exchange": "$",
    "Timer & Stopwatch": "◴",
    "QR Code Maker": "▦"
  };

  savedToolsGrid.innerHTML = names.slice(0, 8).map((name) => {
    const isFavorite = favorites.includes(name);
    const isRecent = recent.includes(name);
    const label = isFavorite ? "Favorite" : isRecent ? "Recent" : "Saved";
    return `
      <button type="button" class="saved-tool" data-open-tool="${name}" aria-label="Open ${name}">
        <span class="saved-tool-icon" aria-hidden="true">${icons[name] || "•"}</span>
        <span class="saved-tool-copy">
          <strong>${name}</strong>
          <span>${label}</span>
        </span>
      </button>
    `;
  }).join("");

  savedToolsGrid.querySelectorAll("[data-open-tool]").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      const name = button.dataset.openTool;
      const slugMap = {
        Calculator: "calculator",
        "Unit Converter": "unit-converter",
        "Bill Splitter": "bill-splitter",
        "Recipe Scaler": "recipe-scaler",
        "World Clock": "world-clock",
        "Currency Exchange": "currency-converter",
        "Timer & Stopwatch": "timer",
        "QR Code Generator": "qr-code-generator",
        "QR Code Scanner": "qr-code-scanner",
        "Password Generator": "password-generator",
        "Color Converter": "color-converter"
      };
      const slug = slugMap[name];
      if (slug) {
        window.location.href = `/${slug}/`;
      }
    });
  });

}

document.querySelector("#clearRecent").addEventListener("click", () => {
  const previousRecentTools = localStorage.getItem(recentKey);
  localStorage.removeItem(recentKey);
  renderSavedTools();
  showToast("Recent tools cleared.", {
    label: "Undo",
    onClick: () => {
      if (previousRecentTools === null) localStorage.removeItem(recentKey);
      else localStorage.setItem(recentKey, previousRecentTools);
      renderSavedTools();
      showToast("Recent tools restored.");
    }
  });
});

document.querySelector("#resetPersonalization").addEventListener("click", () => {
  if (!window.confirm("Reset smart shortcut usage and recent searches? Favorites and tool layout will stay unchanged.")) return;
  try {
    const previousValues = new Map([
      [toolUsageKey, localStorage.getItem(toolUsageKey)],
      [recentSearchesKey, localStorage.getItem(recentSearchesKey)],
      [recentKey, localStorage.getItem(recentKey)],
      [personalizationPresetKey, localStorage.getItem(personalizationPresetKey)]
    ]);
    localStorage.removeItem(toolUsageKey);
    localStorage.removeItem(recentSearchesKey);
    localStorage.removeItem(recentKey);
    localStorage.removeItem(personalizationPresetKey);
    renderSavedTools();
    closeSearchSuggestions();
    showToast("Smart shortcut personalization reset.", {
      label: "Undo",
      onClick: () => {
        previousValues.forEach((value, key) => {
          if (value === null) localStorage.removeItem(key);
          else localStorage.setItem(key, value);
        });
        renderSavedTools();
        updatePersonalizationPresetUi();
        showToast("Smart shortcut personalization restored.");
      }
    });
  } catch (error) {
    console.error("Could not reset smart shortcut personalization.", error);
    showToast("Could not reset smart shortcuts.");
  }
});

renderSavedTools();
renderDashboardInsights();

const savedTheme = localStorage.getItem("handy-theme");
if (savedTheme === "dark") {
  document.body.classList.add("dark");
  themeToggle.setAttribute("aria-label", "Switch to light mode");
}

function toggleTheme() {
  const isDark = document.body.classList.toggle("dark");
  localStorage.setItem("handy-theme", isDark ? "dark" : "light");
  themeToggle.setAttribute("aria-label", isDark ? "Switch to light mode" : "Switch to dark mode");
  showToast(isDark ? "Dark mode on." : "Light mode on.");
}

themeToggle.addEventListener("click", toggleTheme);

const menuToggle = document.querySelector("#menuToggle");
const mobileMenu = document.querySelector("#mobileMenu");

function closeMobileMenu() {
  mobileMenu.hidden = true;
  menuToggle.classList.remove("open");
  menuToggle.setAttribute("aria-expanded", "false");
  menuToggle.setAttribute("aria-label", "Open navigation menu");
}

menuToggle.addEventListener("click", () => {
  const isOpen = mobileMenu.hidden;
  mobileMenu.hidden = !isOpen;
  menuToggle.classList.toggle("open", isOpen);
  menuToggle.setAttribute("aria-expanded", isOpen.toString());
  menuToggle.setAttribute("aria-label", isOpen ? "Close navigation menu" : "Open navigation menu");
});

mobileMenu.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", closeMobileMenu);
});

document.addEventListener("click", (event) => {
  if (!event.target.closest(".nav-actions") && !event.target.closest(".mobile-menu")) {
    closeMobileMenu();
  }
});

window.addEventListener("resize", () => {
  if (window.innerWidth > 640) closeMobileMenu();
});

const commandPalette = document.querySelector("#commandPalette");
const commandPaletteInput = document.querySelector("#commandPaletteInput");
const commandPaletteList = document.querySelector("#commandPaletteList");
let commandPaletteIndex = 0;
let commandPaletteActions = [];

function openCommandPalette() {
  if (!commandPalette) return;
  commandPalette.hidden = false;
  commandPaletteInput.value = "";
  commandPaletteIndex = 0;
  renderCommandPalette();
  window.openAccessibleModal(commandPalette);
  requestAnimationFrame(() => commandPaletteInput.focus());
}

function closeCommandPalette() {
  if (!commandPalette) return;
  commandPalette.hidden = true;
}

function getCommandPaletteActions(query = "") {
  const normalized = query.trim().toLowerCase();
  const toolActions = Object.entries(toolLinks)
    .filter(([toolId]) => toolId !== "guides")
    .map(([toolId, tool]) => ({
      id: `open:${toolId}`,
      title: tool.name,
      description: toolId === "qr" ? "Create or scan a QR code" : `Open ${tool.name}`,
      icon: toolIdsByName[tool.name]?.slice(0, 1).toUpperCase() || "•",
      key: toolId === "qr" ? "Scan" : "",
      run: () => openLinkedTool(toolId)
    }));
  toolActions.push({
    id: "scan:qr",
    title: "Scan QR code",
    description: "Open the camera/image QR scanner",
    icon: "QR",
    key: "Scan",
    run: () => openLinkedTool("qr", "scan")
  });
  toolActions.push({
    id: "open:guides",
    title: "Helpful guides",
    description: "Open everyday guides",
    icon: "G",
    key: "",
    run: () => openLinkedTool("guides")
  });
  const utilityActions = [
    {
      id: "toggle-theme",
      title: document.body.classList.contains("dark") ? "Switch to light mode" : "Switch to dark mode",
      description: "Change the Handy appearance",
      icon: "◐",
      key: "Ctrl/Cmd+Shift+D",
      run: toggleTheme
    },
    {
      id: "open-backup",
      title: "Open backup and restore",
      description: "View or restore Handy settings",
      icon: "↓",
      key: "Ctrl/Cmd+Shift+B",
      run: () => {
        const backupDetails = document.querySelector(".backup-settings");
        if (!backupDetails) return;
        backupDetails.open = true;
        backupDetails.scrollIntoView({ behavior: "smooth", block: "center" });
        document.querySelector("#exportSettingsBackup")?.focus();
      }
    },
    {
      id: "clear-recent",
      title: "Clear recent tools",
      description: "Remove recent tool shortcuts",
      icon: "×",
      key: "Ctrl/Cmd+Shift+R",
      run: () => document.querySelector("#clearRecent")?.click()
    },
    {
      id: "open-shortcuts",
      title: "Keyboard shortcuts",
      description: "View the Handy shortcut reference",
      icon: "?",
      key: "",
      run: () => {
        const details = document.querySelector("#keyboardShortcuts");
        if (!details) return;
        details.open = true;
        details.scrollIntoView({ behavior: "smooth", block: "center" });
        details.querySelector("summary")?.focus();
      }
    }
  ];
  toolActions.push(...utilityActions);
  return toolActions.filter((action) =>
    `${action.title} ${action.description}`.toLowerCase().includes(normalized)
  );
}

function renderCommandPalette() {
  commandPaletteActions = getCommandPaletteActions(commandPaletteInput.value);
  if (commandPaletteIndex >= commandPaletteActions.length) {
    commandPaletteIndex = Math.max(0, commandPaletteActions.length - 1);
  }
  commandPaletteList.innerHTML = commandPaletteActions.length
    ? commandPaletteActions.map((action, index) => `
      <button type="button"
        class="command-palette-action${index === commandPaletteIndex ? " selected" : ""}"
        role="option"
        aria-selected="${index === commandPaletteIndex}"
        data-command-index="${index}">
        <span class="command-palette-action-icon" aria-hidden="true">${action.icon}</span>
        <span class="command-palette-action-copy">
          <strong>${action.title}</strong>
          <span>${action.description}</span>
        </span>
        <span class="command-palette-action-key">${action.key}</span>
      </button>
    `).join("")
    : '<p class="search-no-results">No Handy actions found.</p>';

  commandPaletteList.querySelectorAll("[data-command-index]").forEach((button) => {
    button.addEventListener("click", () => {
      const action = commandPaletteActions[Number(button.dataset.commandIndex)];
      closeCommandPalette();
      action?.run();
    });
  });
}

commandPaletteInput.addEventListener("input", () => {
  commandPaletteIndex = 0;
  renderCommandPalette();
});

commandPaletteInput.addEventListener("keydown", (event) => {
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    if (!commandPaletteActions.length) return;
    const direction = event.key === "ArrowDown" ? 1 : -1;
    commandPaletteIndex = (commandPaletteIndex + direction + commandPaletteActions.length) % commandPaletteActions.length;
    renderCommandPalette();
  } else if (event.key === "Enter") {
    event.preventDefault();
    const action = commandPaletteActions[commandPaletteIndex];
    if (!action) return;
    closeCommandPalette();
    action.run();
  } else if (event.key === "Escape") {
    event.preventDefault();
    closeCommandPalette();
  }
});

commandPalette.querySelectorAll("[data-close-command]").forEach((button) => {
  button.addEventListener("click", closeCommandPalette);
});

document.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    openCommandPalette();
    return;
  }
  if ((event.ctrlKey || event.metaKey) && event.shiftKey
    && event.key.toLowerCase() === "d") {
    event.preventDefault();
    toggleTheme();
    return;
  }
  if ((event.ctrlKey || event.metaKey) && event.shiftKey
    && event.key.toLowerCase() === "b") {
    event.preventDefault();
    const backupDetails = document.querySelector(".backup-settings");
    if (backupDetails) {
      backupDetails.open = true;
      backupDetails.scrollIntoView({ behavior: "smooth", block: "center" });
      document.querySelector("#exportSettingsBackup")?.focus();
    }
    return;
  }
  if ((event.ctrlKey || event.metaKey) && event.shiftKey
    && event.key.toLowerCase() === "r") {
    event.preventDefault();
    document.querySelector("#clearRecent")?.click();
    return;
  }
  if (event.key === "/" && !event.ctrlKey && !event.metaKey && !event.altKey
    && !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) {
    event.preventDefault();
    openCommandPalette();
    return;
  }
  if (event.key === "Escape" && !mobileMenu.hidden) {
    closeMobileMenu();
    menuToggle.focus();
  }
});

searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  closeSearchSuggestions();
  const query = searchInput.value.trim();
  if (query) saveRecentSearch(query);
  navigateHandyPage("tools");
  const matches = applyToolFilters();

  showToast(query ? `${matches} tool${matches === 1 ? "" : "s"} found` : "Showing all tools");
  document.querySelector("#tools").scrollIntoView({ behavior: "smooth", block: "start" });
});

searchInput.addEventListener("input", () => {
  const query = searchInput.value.trim().toLowerCase();
  if (!query) {
    applyToolFilters();
    const recentSearches = readRecentSearches();
    if (recentSearches.length) {
      searchSuggestionList.innerHTML = recentSearches.map((search, index) => `
        <div
          class="suggestion-button"
          id="recent-search-${index}"
          role="option"
          aria-selected="false"
          data-recent-search="${escapeSearchHtml(search)}"
        ><span>${escapeSearchHtml(search)}</span><span>Recent search</span></div>
      `).join("");
      searchSuggestionList.querySelectorAll("[data-recent-search]").forEach((suggestion) => {
        suggestion.addEventListener("click", () => {
          searchInput.value = suggestion.dataset.recentSearch;
          searchInput.dispatchEvent(new Event("input"));
        });
      });
      searchSuggestions.hidden = false;
      searchInput.setAttribute("aria-expanded", "true");
      searchSuggestionStatus.textContent = "Recent searches.";
    } else {
      closeSearchSuggestions();
    }
    return;
  }

  const matches = toolCards.filter((card) => {
    const categoryMatches = activeToolCategory === "all"
      || card.dataset.category === activeToolCategory;
    return categoryMatches
      && (card.dataset.name.includes(query) || card.textContent.toLowerCase().includes(query));
  });
  renderSearchSuggestions(matches, query);
});

searchInput.addEventListener("keydown", (event) => {
  const suggestions = [...searchSuggestions.querySelectorAll(".suggestion-button[data-suggestion]")];
  if (searchSuggestions.hidden) return;

  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    if (!suggestions.length) return;
    const direction = event.key === "ArrowDown" ? 1 : -1;
    if (selectedSuggestionIndex < 0) {
      selectedSuggestionIndex = direction > 0 ? 0 : suggestions.length - 1;
    } else {
      selectedSuggestionIndex = (selectedSuggestionIndex + direction + suggestions.length) % suggestions.length;
    }
    updateSuggestionSelection(suggestions);
  } else if (event.key === "Enter" && selectedSuggestionIndex >= 0) {
    event.preventDefault();
    suggestions[selectedSuggestionIndex].click();
  } else if (event.key === "Escape") {
    closeSearchSuggestions();
  }
});

function closeSearchSuggestions({ clearStatus = true } = {}) {
  searchSuggestions.hidden = true;
  searchInput.setAttribute("aria-expanded", "false");
  searchInput.removeAttribute("aria-activedescendant");
  selectedSuggestionIndex = -1;
  if (clearStatus) searchSuggestionStatus.textContent = "";
}

function updateSuggestionSelection(suggestions) {
  suggestions.forEach((suggestion, index) => {
    const selected = index === selectedSuggestionIndex;
    suggestion.classList.toggle("selected", selected);
    suggestion.setAttribute("aria-selected", selected.toString());
  });
  const selected = suggestions[selectedSuggestionIndex];
  if (selected) {
    searchInput.setAttribute("aria-activedescendant", selected.id);
    selected.scrollIntoView({ block: "nearest" });
  } else {
    searchInput.removeAttribute("aria-activedescendant");
  }
}

toolCards.forEach((card) => {
  const link = card.querySelector("a.tool-item");
  const nameEl = card.querySelector("h3");
  const name = nameEl ? nameEl.textContent : "";
  if (!link) return;
  link.addEventListener("click", () => {
    saveRecentTool(name);
    recordToolUsage(name);
  });
});

document.querySelector(".view-all").addEventListener("click", () => {
  searchInput.value = "";
  activeToolCategory = "all";
  document.querySelectorAll(".tool-category-filter").forEach((button) => {
    const active = button.dataset.toolCategory === "all";
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", active.toString());
  });
  closeSearchSuggestions();
  applyToolFilters();
  showToast("Showing all popular tools");
});

document.querySelectorAll(".tool-category-filter").forEach((button) => {
  button.addEventListener("click", () => {
    activeToolCategory = button.dataset.toolCategory;
    document.querySelectorAll(".tool-category-filter").forEach((filter) => {
      const active = filter === button;
      filter.classList.toggle("active", active);
      filter.setAttribute("aria-pressed", active.toString());
    });
    applyToolFilters();
  });
});

function renderSearchSuggestions(matches, query) {
  selectedSuggestionIndex = -1;
  let usage = {};
  try {
    usage = JSON.parse(localStorage.getItem(toolUsageKey) || "{}") || {};
  } catch {
    usage = {};
  }
  matches = [...matches].sort((a, b) => {
    const aName = a.querySelector("h3").textContent;
    const bName = b.querySelector("h3").textContent;
    return (Number(usage[bName]) || 0) - (Number(usage[aName]) || 0);
  });
  searchInput.removeAttribute("aria-activedescendant");
  searchSuggestionList.innerHTML = matches.map((card, index) => {
    const title = card.querySelector("h3").textContent;
    const description = card.querySelector("p").textContent;
    return `<div
      class="suggestion-button"
      id="tool-suggestion-${index}"
      role="option"
      aria-selected="false"
      data-suggestion="${title}"
    ><span>${title}</span><span>${description}</span></div>`;
  }).join("");
  searchNoResults.hidden = matches.length > 0;
  searchNoResults.textContent = matches.length ? "" : `No tools found for "${query}". Try another search.`;

  const searchRect = document.querySelector(".search-bar").getBoundingClientRect();
  searchSuggestions.style.left = `${searchRect.left}px`;
  searchSuggestions.style.top = `${searchRect.bottom + 8}px`;
  searchSuggestions.hidden = false;
  searchInput.setAttribute("aria-expanded", "true");
  searchSuggestionStatus.textContent = matches.length
    ? `${matches.length} tool suggestion${matches.length === 1 ? "" : "s"} available. Use the up and down arrow keys to navigate.`
    : `No tools found for "${query}". Try another search.`;

  searchSuggestionList.querySelectorAll("[data-suggestion]").forEach((suggestion) => {
    suggestion.addEventListener("click", () => {
      const selectedName = suggestion.dataset.suggestion;
      searchInput.value = selectedName;
      closeSearchSuggestions({ clearStatus: false });
      searchSuggestionStatus.textContent = `${selectedName} selected.`;
      const card = toolCards.find((item) =>
        item.querySelector("h3").textContent === selectedName
      );
      toolCards.forEach((item) => item.classList.toggle("hidden", item !== card));
      navigateHandyPage("tools");
      document.querySelector("#tools").scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });
}

document.addEventListener("click", (event) => {
  if (!event.target.closest(".search-bar") && !event.target.closest(".search-suggestions")) {
    closeSearchSuggestions();
  }
});

let toastTimer;
function showToast(message, action) {
  toast.replaceChildren();
  const text = document.createElement("span");
  text.textContent = message;
  toast.append(text);
  if (action) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "toast-action";
    button.textContent = action.label;
    button.addEventListener("click", action.onClick, { once: true });
    toast.append(button);
  }
  toast.classList.toggle("has-action", Boolean(action));
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), action ? 10000 : 2200);
}

const travelKitForm = document.querySelector("#travelKitForm");
const travelKitPanel = document.querySelector(".travel-kit-panel");
const travelKitOpenPanel = document.querySelector(".travel-kit-open");
const travelKitRegionalDetails = document.querySelector("#travelKitRegionalDetails");
const travelKitPlanningDetails = document.querySelector("#travelKitPlanningDetails");
const travelKitStatus = document.querySelector("#travelKitStatus");
const travelKitCloudStatus = document.querySelector("#travelKitCloudStatus");
const travelKitSelector = document.querySelector("#travelKitSelector");
const travelKitViewFilter = document.querySelector("#travelKitViewFilter");
const travelKitFilterStatus = document.querySelector("#travelKitFilterStatus");
const travelKitQuickActions = document.querySelector("#travelKitQuickActions");
const quickShareTripButton = document.querySelector("#quickShareTrip");
const quickPrintTripButton = document.querySelector("#quickPrintTrip");
const saveTravelKitButton = document.querySelector("#saveTravelKit");
const newTravelKitButton = document.querySelector("#newTravelKit");
const duplicateTravelKitButton = document.querySelector("#duplicateTravelKit");
const completeTravelKitButton = document.querySelector("#completeTravelKit");
const newTravelKitFromTemplateButton = document.querySelector("#newTravelKitFromTemplate");
const duplicateWithTemplateButton = document.querySelector("#duplicateWithTemplate");
const tripTemplateDialog = document.querySelector("#tripTemplateDialog");
const tripTemplateItems = document.querySelector("#tripTemplateItems");
const tripTemplatePreviewName = document.querySelector("#tripTemplatePreviewName");
const tripTemplatePreviewDescription = document.querySelector("#tripTemplatePreviewDescription");
const tripTemplateItemCount = document.querySelector("#tripTemplateItemCount");
const tripTemplateEmpty = document.querySelector("#tripTemplateEmpty");
const applyTripTemplateNewButton = document.querySelector("#applyTripTemplateNew");
const applyTripTemplateDuplicateButton = document.querySelector("#applyTripTemplateDuplicate");
const deleteTravelKitButton = document.querySelector("#deleteTravelKit");
const mobileTravelSave = document.querySelector("#mobileTravelSave");
const travelKitEmpty = document.querySelector("#travelKitEmpty");
const startFirstTravelKit = document.querySelector("#startFirstTravelKit");
const travelDateSummary = document.querySelector("#travelDateSummary");
const travelPlanningSuggestion = document.querySelector("#travelPlanningSuggestion");
const travelPlanningSuggestionTitle = document.querySelector("#travelPlanningSuggestionTitle");
const travelPlanningSuggestionText = document.querySelector("#travelPlanningSuggestionText");
const applyTravelPlanningSuggestion = document.querySelector("#applyTravelPlanningSuggestion");
const travelKitActionButtons = [...document.querySelectorAll("[data-travel-action]")];
const copySharedTripButton = document.querySelector("#copySharedTrip");
const shareSharedTripButton = document.querySelector("#shareSharedTrip");
const qrSharedTripButton = document.querySelector("#qrSharedTrip");
const printSharedTripButton = document.querySelector("#printSharedTrip");
const printTripNotes = document.querySelector("#printTripNotes");
const travelShareStatus = document.querySelector("#travelShareStatus");
const secureTripExpiry = document.querySelector("#secureTripExpiry");
const secureTripLinkSummary = document.querySelector("#secureTripLinkSummary");
const shareActivityNotes = document.querySelector("#shareActivityNotes");
const previewTripShareButton = document.querySelector("#previewTripShare");
const travelSharePreview = document.querySelector("#travelSharePreview");
const createSecureTripLinkButton = document.querySelector("#createSecureTripLink");
const revokeSecureTripLinkButton = document.querySelector("#revokeSecureTripLink");
const secureTripLinkRow = document.querySelector("#secureTripLinkRow");
const secureTripLinkUrl = document.querySelector("#secureTripLinkUrl");
const copySecureTripLinkButton = document.querySelector("#copySecureTripLink");
const tripReadiness = document.querySelector("#tripReadiness");
const arrivalModeToggle = document.querySelector("#arrivalModeToggle");
const arrivalModeAvailability = document.querySelector("#arrivalModeAvailability");
const arrivalMode = document.querySelector("#arrivalMode");
const arrivalModeClock = document.querySelector("#arrivalModeClock");
const arrivalModeDate = document.querySelector("#arrivalModeDate");
const arrivalModeTimeZone = document.querySelector("#arrivalModeTimeZone");
const arrivalModeNextEvent = document.querySelector("#arrivalModeNextEvent");
const arrivalModeEventWhen = document.querySelector("#arrivalModeEventWhen");
const arrivalModeLocationRow = document.querySelector("#arrivalModeLocationRow");
const arrivalModeEventLocation = document.querySelector("#arrivalModeEventLocation");
const arrivalModeEventNoteRow = document.querySelector("#arrivalModeEventNoteRow");
const arrivalModeEventNote = document.querySelector("#arrivalModeEventNote");
const arrivalModeCopyLocation = document.querySelector("#arrivalModeCopyLocation");
const arrivalModeClose = document.querySelector("#arrivalModeClose");
const arrivalModeDirections = document.querySelector("#arrivalModeDirections");
const arrivalModeEditNextEvent = document.querySelector("#arrivalModeEditNextEvent");
const arrivalModeShareCard = document.querySelector("#arrivalModeShareCard");
const openSavedArrivalCardFromKit = document.querySelector("#openSavedArrivalCardFromKit");
const removeSavedArrivalCardFromKit = document.querySelector("#removeSavedArrivalCardFromKit");
const savedArrivalOfflineSummary = document.querySelector("#savedArrivalOfflineSummary");
const savedArrivalOfflineTitle = document.querySelector("#savedArrivalOfflineTitle");
const savedArrivalOfflineMeta = document.querySelector("#savedArrivalOfflineMeta");
const savedArrivalOfflineReadiness = document.querySelector("#savedArrivalOfflineReadiness");
const checkSavedArrivalOfflineReadinessButton = document.querySelector("#checkSavedArrivalOfflineReadiness");
const arrivalModeChecklist = document.querySelector("#arrivalModeChecklist");
const arrivalModeNote = document.querySelector("#arrivalModeNote");
const arrivalModeEditChecklist = document.querySelector("#arrivalModeEditChecklist");
const tripReadinessCountdown = document.querySelector("#tripReadinessCountdown");
const tripReadinessDestination = document.querySelector("#tripReadinessDestination");
const tripReadinessPacking = document.querySelector("#tripReadinessPacking");
const tripReadinessProgress = document.querySelector("#tripReadinessProgress");
const tripReadinessNextEvent = document.querySelector("#tripReadinessNextEvent");
const tripReadinessBudget = document.querySelector("#tripReadinessBudget");
const tripToday = document.querySelector("#tripToday");
const tripTodayDate = document.querySelector("#tripTodayDate");
const tripTodayEventTitle = document.querySelector("#tripTodayEventTitle");
const tripTodayEventDetails = document.querySelector("#tripTodayEventDetails");
const tripTodayPackingSummary = document.querySelector("#tripTodayPackingSummary");
const tripTodayPackingList = document.querySelector("#tripTodayPackingList");
const tripTodayNote = document.querySelector("#tripTodayNote");
const tripTodayOpenTimeline = document.querySelector("#tripTodayOpenTimeline");
const tripTodayOpenChecklist = document.querySelector("#tripTodayOpenChecklist");
const tripPreflightDate = document.querySelector("#tripPreflightDate");
const tripPreflightStatus = document.querySelector("#tripPreflightStatus");
const tripPreflightChecklist = document.querySelector("#tripPreflightChecklist");
const clearTripPreflightDateButton = document.querySelector("#clearTripPreflightDate");
const saveSharedArrivalOfflineButton = document.querySelector("#saveSharedArrivalOffline");
const openSavedArrivalOfflineButton = document.querySelector("#openSavedArrivalOffline");
const checkSavedArrivalUpdatesButton = document.querySelector("#checkSavedArrivalUpdates");
const replaceSavedArrivalOfflineButton = document.querySelector("#replaceSavedArrivalOffline");
const sharedArrivalOfflineStatus = document.querySelector("#sharedArrivalOfflineStatus");
const sharedArrivalOfflineReadiness = document.querySelector("#sharedArrivalOfflineReadiness");
const editSavedArrivalCardButton = document.querySelector("#editSavedArrivalCard");
const savedArrivalEditDialog = document.querySelector("#savedArrivalEditDialog");
const savedArrivalAddressEdit = document.querySelector("#savedArrivalAddressEdit");
const savedArrivalNoteEdit = document.querySelector("#savedArrivalNoteEdit");
const savedArrivalEditStatus = document.querySelector("#savedArrivalEditStatus");
const resetSavedArrivalEditsButton = document.querySelector("#resetSavedArrivalEdits");
const saveArrivalOfflinePreview = document.querySelector("#saveArrivalOfflinePreview");
const includeArrivalTripNoteOffline = document.querySelector("#includeArrivalTripNoteOffline");
const saveArrivalOfflineNotePreviewSection = document.querySelector("#saveArrivalOfflineNotePreviewSection");
const saveArrivalOfflineNotePreview = document.querySelector("#saveArrivalOfflineNotePreview");
const saveArrivalOfflinePrivacy = document.querySelector("#saveArrivalOfflinePrivacy");
const shareArrivalCardFromPreview = document.querySelector("#shareArrivalCardFromPreview");
const tripSetupGuide = document.querySelector("#tripSetupGuide");
const tripSetupGuideTitle = document.querySelector("#tripSetupGuideTitle");
const tripSetupReminders = document.querySelector("#tripSetupReminders");
const tripSetupGuideDismiss = document.querySelector("#tripSetupGuideDismiss");
const travelChecklistList = document.querySelector("#travelChecklistList");
const travelChecklistProgress = document.querySelector("#travelChecklistProgress");
const travelChecklistProgressBar = document.querySelector("#travelChecklistProgressBar");
const travelChecklistRemaining = document.querySelector("#travelChecklistRemaining");
const travelChecklistEssentialsFirstButton = document.querySelector("#travelChecklistEssentialsFirst");
const travelChecklistStatus = document.querySelector("#travelChecklistStatus");
const packingChecklistFeedbackButton = document.querySelector("#packingChecklistFeedback");
const travelChecklistItem = document.querySelector("#travelChecklistItem");
const addTravelChecklistItem = document.querySelector("#addTravelChecklistItem");
const travelChecklistTemplateButtons = [...document.querySelectorAll("[data-checklist-template]")];
const resetTravelChecklistButton = document.querySelector("#resetTravelChecklist");
const markTravelChecklistCompleteButton = document.querySelector("#markTravelChecklistComplete");
const clearTravelChecklistCompleteButton = document.querySelector("#clearTravelChecklistComplete");
const copyTravelChecklistButton = document.querySelector("#copyTravelChecklist");
const savePackingTemplateButton = document.querySelector("#savePackingTemplate");
const managePackingTemplatesButton = document.querySelector("#managePackingTemplates");
const myPackingTemplatesDialog = document.querySelector("#myPackingTemplatesDialog");
const newPackingTemplateName = document.querySelector("#newPackingTemplateName");
const personalPackingTemplateList = document.querySelector("#personalPackingTemplateList");
const noPersonalPackingTemplates = document.querySelector("#noPersonalPackingTemplates");
const personalTemplateStatus = document.querySelector("#personalTemplateStatus");
const personalTemplateSyncStatus = document.querySelector("#personalTemplateSyncStatus");
const openPersonalTemplateAccountButton = document.querySelector("#openPersonalTemplateAccount");
const exportPersonalPackingTemplatesButton = document.querySelector("#exportPersonalPackingTemplates");
const importPersonalPackingTemplatesButton = document.querySelector("#importPersonalPackingTemplates");
const personalPackingTemplatesFile = document.querySelector("#personalPackingTemplatesFile");
const personalTemplateImportPreview = document.querySelector("#personalTemplateImportPreview");
const personalTemplateImportSummary = document.querySelector("#personalTemplateImportSummary");
const personalTemplateImportList = document.querySelector("#personalTemplateImportList");
const travelTimeline = document.querySelector("#travelTimeline");
const travelItineraryStatus = document.querySelector("#travelItineraryStatus");
const travelEventTitle = document.querySelector("#travelEventTitle");
const travelEventDateTime = document.querySelector("#travelEventDateTime");
const travelEventLocation = document.querySelector("#travelEventLocation");
const travelEventNotes = document.querySelector("#travelEventNotes");
const addTravelEvent = document.querySelector("#addTravelEvent");
const cancelTravelEventEdit = document.querySelector("#cancelTravelEventEdit");
const exportTravelCalendarButton = document.querySelector("#exportTravelCalendar");
const travelBudgetLimit = document.querySelector("#travelBudgetLimit");
const travelBudgetCurrency = document.querySelector("#travelBudgetCurrency");
const travelBudgetTravelers = document.querySelector("#travelBudgetTravelers");
const travelBudgetTravelerNames = document.querySelector("#travelBudgetTravelerNames");
const travelBudgetEstimated = document.querySelector("#travelBudgetEstimated");
const travelBudgetSpent = document.querySelector("#travelBudgetSpent");
const travelBudgetRemaining = document.querySelector("#travelBudgetRemaining");
const travelBudgetEstimatedPerTraveler = document.querySelector("#travelBudgetEstimatedPerTraveler");
const travelBudgetSpentPerTraveler = document.querySelector("#travelBudgetSpentPerTraveler");
const travelBudgetVariance = document.querySelector("#travelBudgetVariance");
const travelBudgetVarianceDetail = document.querySelector("#travelBudgetVarianceDetail");
const travelBudgetVarianceCard = document.querySelector("#travelBudgetVarianceCard");
const travelBudgetTravelerBreakdown = document.querySelector("#travelBudgetTravelerBreakdown");
const travelBudgetSettlementStatus = document.querySelector("#travelBudgetSettlementStatus");
const copyTravelSettlementSummaryButton = document.querySelector("#copyTravelSettlementSummary");
const travelBudgetSettlementCopyStatus = document.querySelector("#travelBudgetSettlementCopyStatus");
const travelBudgetSettlementList = document.querySelector("#travelBudgetSettlementList");
const travelBudgetCompletedHeading = document.querySelector("#travelBudgetCompletedHeading");
const travelBudgetCompletedSettlements = document.querySelector("#travelBudgetCompletedSettlements");
const travelBudgetStatus = document.querySelector("#travelBudgetStatus");
const exportTravelExpensesButton = document.querySelector("#exportTravelExpenses");
const travelExpenseTitle = document.querySelector("#travelExpenseTitle");
const travelExpenseDate = document.querySelector("#travelExpenseDate");
const travelExpenseEstimate = document.querySelector("#travelExpenseEstimate");
const travelExpenseAmount = document.querySelector("#travelExpenseAmount");
const travelExpenseCategory = document.querySelector("#travelExpenseCategory");
const travelExpenseTransportType = document.querySelector("#travelExpenseTransportType");
const travelCarEstimator = document.querySelector("#travelCarEstimator");
const travelCarDistance = document.querySelector("#travelCarDistance");
const travelCarEfficiency = document.querySelector("#travelCarEfficiency");
const travelCarFuelPrice = document.querySelector("#travelCarFuelPrice");
const travelCarExtras = document.querySelector("#travelCarExtras");
const travelCarEstimateStatus = document.querySelector("#travelCarEstimateStatus");
const travelExpenseParticipantOptions = document.querySelector("#travelExpenseParticipantOptions");
const addTravelExpense = document.querySelector("#addTravelExpense");
const travelExpenseList = document.querySelector("#travelExpenseList");
const travelExpenseBreakdownEmpty = document.querySelector("#travelExpenseBreakdownEmpty");
const travelExpenseCategoryList = document.querySelector("#travelExpenseCategoryList");
const travelExpenseDailyEmpty = document.querySelector("#travelExpenseDailyEmpty");
const travelExpenseDailyList = document.querySelector("#travelExpenseDailyList");
const travelBudgetProgress = document.querySelector("#travelBudgetProgress");
const travelBudgetProgressBar = document.querySelector("#travelBudgetProgressBar");
const travelCategoryLimitCategory = document.querySelector("#travelCategoryLimitCategory");
const travelCategoryLimitAmount = document.querySelector("#travelCategoryLimitAmount");
const saveTravelCategoryLimitButton = document.querySelector("#saveTravelCategoryLimit");
const travelCategoryLimitStatus = document.querySelector("#travelCategoryLimitStatus");
const travelCategoryLimitList = document.querySelector("#travelCategoryLimitList");
const maximumFreeTravelKits = 10;
const maximumTravelKits = 50;
const maximumChecklistItems = 40;
const maximumItineraryEvents = 30;
const maximumBudgetExpenses = 100;
let previousTravelKitFilter = "active";
let travelKitStore = { activeId: null, trips: [] };
let activeTravelKitId = null;
let activeTravelKitStorageKey = travelKitStorageKey;
let activeTravelKitAccountId = null;
let pendingTravelKitImportAccountId = null;
let travelKitDraftChecklist = [];
let travelKitDraftDirty = false;
let travelKitDraftSaveTimer = null;
let travelKitDraftSaveState = "idle";
let travelKitDraftRecovered = false;
let travelKitLoadError = "";
let activeTravelPlanningSuggestion = null;
let travelPlanningManualChoices = { timeZone: false, destinationCurrency: false };
let dismissedTripPrepReminders = new Set();
let tripPreflightRenderId = 0;
let travelChecklistEssentialsFirst = false;
let arrivalModeOpen = false;
let arrivalModeClockTimer = null;
let editingTravelEventId = null;
let currentSharedArrivalOfflineRecord = null;
let pendingSavedArrivalUpdate = null;

const travelChecklistTemplates = {
  essentials: ["Passport", "Travel tickets", "Wallet and cards", "Phone charger", "Medication"],
  documents: ["Passport copies", "Insurance details", "Booking confirmations", "Emergency contacts"],
  electronics: ["Phone", "Travel adapter", "Power bank", "Headphones", "Camera"],
  weekend: ["Two outfit changes", "Sleepwear", "Toothbrush", "Compact toiletries", "Light jacket"],
  beach: ["Swimsuit", "Beach towel", "Sunscreen", "Sunglasses", "Hat", "Water bottle"],
  international: ["Passport", "Visa documents", "Foreign currency", "Travel insurance", "International adapter", "Translation app"]
};

const tripTemplateCatalog = {
  weekend: {
    name: "Weekend getaway",
    description: "A light two- or three-day packing starter.",
    items: [...travelChecklistTemplates.weekend, ...travelChecklistTemplates.essentials.slice(1, 3)]
  },
  international: {
    name: "International trip",
    description: "Documents, connectivity, and travel essentials.",
    items: [...travelChecklistTemplates.international, ...travelChecklistTemplates.electronics]
  },
  beach: {
    name: "Beach holiday",
    description: "Sun, swim, and everyday travel basics.",
    items: [...travelChecklistTemplates.beach, ...travelChecklistTemplates.essentials.slice(1, 3)]
  }
};
let selectedTripTemplate = "weekend";
let tripTemplateMode = "new";
const tripTemplateSelections = new Map();
let pendingPersonalPackingTemplateImport = [];

const travelDestinationProfiles = [
  { terms: ["tokyo", "japan"], timeZone: "Asia/Tokyo", currency: "JPY", label: "Tokyo, Japan" },
  { terms: ["osaka", "kyoto", "sapporo", "fukuoka", "naha"], timeZone: "Asia/Tokyo", currency: "JPY", label: "Japan" },
  { terms: ["manila", "philippines"], timeZone: "Asia/Manila", currency: "PHP", label: "Philippines" },
  { terms: ["singapore"], timeZone: "Asia/Singapore", currency: "SGD", label: "Singapore" },
  { terms: ["dubai", "united arab emirates", "uae"], timeZone: "Asia/Dubai", currency: "AED", label: "Dubai" },
  { terms: ["new delhi", "delhi", "india"], timeZone: "Asia/Kolkata", currency: "INR", label: "India" },
  { terms: ["mumbai", "bengaluru", "chennai", "kolkata", "hyderabad"], timeZone: "Asia/Kolkata", currency: "INR", label: "India" },
  { terms: ["london", "united kingdom", "uk", "england"], timeZone: "Europe/London", currency: "GBP", label: "United Kingdom" },
  { terms: ["paris", "france"], timeZone: "Europe/Paris", currency: "EUR", label: "France" },
  { terms: ["new york"], timeZone: "America/New_York", currency: "USD", label: "New York" },
  { terms: ["los angeles", "san francisco"], timeZone: "America/Los_Angeles", currency: "USD", label: "California" },
  { terms: ["chicago"], timeZone: "America/Chicago", currency: "USD", label: "Chicago, United States" },
  { terms: ["houston", "dallas", "austin"], timeZone: "America/Chicago", currency: "USD", label: "United States" },
  { terms: ["miami"], timeZone: "America/New_York", currency: "USD", label: "Miami, United States" },
  { terms: ["atlanta"], timeZone: "America/New_York", currency: "USD", label: "Atlanta, United States" },
  { terms: ["seattle"], timeZone: "America/Los_Angeles", currency: "USD", label: "Seattle, United States" },
  { terms: ["denver"], timeZone: "America/Denver", currency: "USD", label: "Denver, United States" },
  { terms: ["las vegas", "phoenix"], timeZone: "America/Phoenix", currency: "USD", label: "United States" },
  { terms: ["boston"], timeZone: "America/New_York", currency: "USD", label: "Boston, United States" },
  { terms: ["honolulu"], timeZone: "Pacific/Honolulu", currency: "USD", label: "Honolulu, United States" },
  { terms: ["united states", "usa", "america"], timeZone: null, currency: "USD", label: "United States" },
  { terms: ["sydney"], timeZone: "Australia/Sydney", currency: "AUD", label: "Sydney, Australia" },
  { terms: ["melbourne"], timeZone: "Australia/Melbourne", currency: "AUD", label: "Melbourne, Australia" },
  { terms: ["canberra"], timeZone: "Australia/Sydney", currency: "AUD", label: "Canberra, Australia" },
  { terms: ["brisbane"], timeZone: "Australia/Brisbane", currency: "AUD", label: "Brisbane, Australia" },
  { terms: ["perth"], timeZone: "Australia/Perth", currency: "AUD", label: "Perth, Australia" },
  { terms: ["adelaide"], timeZone: "Australia/Adelaide", currency: "AUD", label: "Adelaide, Australia" },
  { terms: ["darwin"], timeZone: "Australia/Darwin", currency: "AUD", label: "Darwin, Australia" },
  { terms: ["hobart"], timeZone: "Australia/Hobart", currency: "AUD", label: "Hobart, Australia" },
  { terms: ["australia"], timeZone: null, currency: "AUD", label: "Australia" },
  { terms: ["auckland", "new zealand"], timeZone: "Pacific/Auckland", currency: "NZD", label: "New Zealand" },
  { terms: ["toronto", "montreal", "ottawa"], timeZone: "America/Toronto", currency: "CAD", label: "Canada" },
  { terms: ["vancouver"], timeZone: "America/Vancouver", currency: "CAD", label: "Canada" },
  { terms: ["calgary", "edmonton"], timeZone: "America/Edmonton", currency: "CAD", label: "Canada" },
  { terms: ["canada"], timeZone: null, currency: "CAD", label: "Canada" },
  { terms: ["johannesburg", "south africa"], timeZone: "Africa/Johannesburg", currency: null, label: "South Africa" },
  { terms: ["são paulo", "sao paulo"], timeZone: "America/Sao_Paulo", currency: null, label: "São Paulo, Brazil" },
  { terms: ["brazil"], timeZone: null, currency: null, label: "Brazil" },
  { terms: ["beijing", "shanghai", "china"], timeZone: "Asia/Shanghai", currency: "CNY", label: "China" },
  { terms: ["berlin", "germany"], timeZone: "Europe/Berlin", currency: "EUR", label: "Germany" },
  { terms: ["rome", "italy"], timeZone: "Europe/Rome", currency: "EUR", label: "Italy" },
  { terms: ["madrid", "spain"], timeZone: "Europe/Madrid", currency: "EUR", label: "Spain" },
  { terms: ["amsterdam", "netherlands"], timeZone: "Europe/Amsterdam", currency: "EUR", label: "Netherlands" },
  { terms: ["zurich", "switzerland"], timeZone: "Europe/Zurich", currency: "CHF", label: "Switzerland" },
  { terms: ["dublin", "ireland"], timeZone: "Europe/Dublin", currency: "EUR", label: "Ireland" },
  { terms: ["lisbon", "portugal"], timeZone: "Europe/Lisbon", currency: "EUR", label: "Portugal" },
  { terms: ["south korea", "seoul"], timeZone: "Asia/Seoul", currency: null, label: "South Korea" },
  { terms: ["thailand", "bangkok"], timeZone: "Asia/Bangkok", currency: null, label: "Thailand" },
  { terms: ["vietnam", "ho chi minh", "hanoi"], timeZone: "Asia/Ho_Chi_Minh", currency: null, label: "Vietnam" },
  { terms: ["taiwan", "taipei"], timeZone: "Asia/Taipei", currency: null, label: "Taiwan" },
  { terms: ["malaysia", "kuala lumpur"], timeZone: "Asia/Kuala_Lumpur", currency: null, label: "Malaysia" },
];

const travelCountrySuggestions = [
  "Australia", "Brazil", "Canada", "China", "France", "Germany", "India", "Indonesia",
  "Ireland", "Italy", "Japan", "Malaysia", "Mexico", "Netherlands", "New Zealand", "Philippines", "Portugal",
  "Singapore", "South Africa", "South Korea", "Spain", "Switzerland", "Taiwan", "Thailand",
  "United Arab Emirates", "United Kingdom", "United States", "Vietnam"
];

// Philippine province names follow the PSA Philippine Standard Geographic Code (PSGC).
// Metro Manila is included as a region choice because NCR has no provinces.
const philippineRegionSuggestions = [
  "Abra", "Agusan del Norte", "Agusan del Sur", "Aklan", "Albay", "Antique", "Apayao",
  "Aurora", "Basilan", "Bataan", "Batanes", "Batangas", "Benguet", "Biliran", "Bohol",
  "Bukidnon", "Bulacan", "Cagayan", "Camarines Norte", "Camarines Sur", "Camiguin",
  "Capiz", "Catanduanes", "Cavite", "Cebu", "Cotabato", "Davao de Oro", "Davao del Norte",
  "Davao del Sur", "Davao Occidental", "Davao Oriental", "Dinagat Islands", "Eastern Samar",
  "Guimaras", "Ifugao", "Ilocos Norte", "Ilocos Sur", "Iloilo", "Isabela", "Kalinga",
  "La Union", "Laguna", "Lanao del Norte", "Lanao del Sur", "Leyte", "Maguindanao del Norte",
  "Maguindanao del Sur", "Marinduque", "Masbate", "Misamis Occidental", "Misamis Oriental",
  "Mountain Province", "Negros Occidental", "Negros Oriental", "Northern Samar", "Nueva Ecija",
  "Nueva Vizcaya", "Occidental Mindoro", "Oriental Mindoro", "Palawan", "Pampanga", "Pangasinan",
  "Quezon", "Quirino", "Rizal", "Romblon", "Samar", "Sarangani", "Siquijor", "Sorsogon",
  "South Cotabato", "Southern Leyte", "Sulu", "Surigao del Norte", "Surigao del Sur",
  "Tarlac", "Tawi-Tawi", "Zambales", "Zamboanga del Norte", "Zamboanga del Sur",
  "Zamboanga Sibugay", "Metro Manila (NCR)"
];

const philippinesRegionList = document.querySelector("#travelKitPhilippineProvinces");
philippineRegionSuggestions.forEach((name) => {
  const option = document.createElement("option");
  option.value = name;
  philippinesRegionList.append(option);
});

// Starter region lists for destinations with current, authoritative subdivisions.
// Other countries keep free-text region entry rather than presenting an incomplete world list.
const travelRegionSuggestionsByCountry = {
  canada: [
    "Alberta", "British Columbia", "Manitoba", "New Brunswick", "Newfoundland and Labrador",
    "Northwest Territories", "Nova Scotia", "Nunavut", "Ontario", "Prince Edward Island",
    "Quebec", "Saskatchewan", "Yukon"
  ],
  australia: [
    "New South Wales", "Victoria", "Queensland", "South Australia", "Western Australia",
    "Tasmania", "Northern Territory", "Australian Capital Territory", "Other Territories"
  ],
  "united states": [
    "Alabama", "Alaska", "Arizona", "Arkansas", "California", "Colorado", "Connecticut",
    "Delaware", "District of Columbia", "Florida", "Georgia", "Hawaii", "Idaho", "Illinois",
    "Indiana", "Iowa", "Kansas", "Kentucky", "Louisiana", "Maine", "Maryland", "Massachusetts",
    "Michigan", "Minnesota", "Mississippi", "Missouri", "Montana", "Nebraska", "Nevada",
    "New Hampshire", "New Jersey", "New Mexico", "New York", "North Carolina", "North Dakota",
    "Ohio", "Oklahoma", "Oregon", "Pennsylvania", "Rhode Island", "South Carolina", "South Dakota",
    "Tennessee", "Texas", "Utah", "Vermont", "Virginia", "Washington", "West Virginia", "Wisconsin",
    "Wyoming"
  ],
  japan: [
    "Aichi", "Akita", "Aomori", "Chiba", "Ehime", "Fukui", "Fukuoka", "Fukushima", "Gifu",
    "Gunma", "Hiroshima", "Hokkaido", "Hyogo", "Ibaraki", "Ishikawa", "Iwate", "Kagawa",
    "Kagoshima", "Kanagawa", "Kochi", "Kumamoto", "Kyoto", "Mie", "Miyagi", "Miyazaki",
    "Nagano", "Nagasaki", "Nara", "Niigata", "Oita", "Okayama", "Okinawa", "Osaka", "Saga",
    "Saitama", "Shiga", "Shimane", "Shizuoka", "Tochigi", "Tokushima", "Tokyo", "Tottori",
    "Toyama", "Wakayama", "Yamagata", "Yamaguchi", "Yamanashi"
  ]
};

const travelCitySuggestionsByCountry = {
  philippines: [
    { city: "Manila", region: "Metro Manila (NCR)" }, { city: "Quezon City", region: "Metro Manila (NCR)" },
    { city: "Makati", region: "Metro Manila (NCR)" }, { city: "Taguig", region: "Metro Manila (NCR)" },
    { city: "Cebu City", region: "Cebu" }, { city: "Lapu-Lapu City", region: "Cebu" },
    { city: "Mandaue City", region: "Cebu" }, { city: "Davao City", region: "Davao del Sur" },
    { city: "Cagayan de Oro", region: "Misamis Oriental" }, { city: "Iloilo City", region: "Iloilo" },
    { city: "Baguio", region: "Benguet" }, { city: "Bacolod", region: "Negros Occidental" },
    { city: "Puerto Princesa", region: "Palawan" }, { city: "Zamboanga City", region: "Zamboanga del Sur" },
    { city: "Tagbilaran", region: "Bohol" }, { city: "Legazpi", region: "Albay" }
  ],
  "united states": [
    { city: "New York", region: "New York" }, { city: "Los Angeles", region: "California" },
    { city: "San Francisco", region: "California" }, { city: "Chicago", region: "Illinois" },
    { city: "Miami", region: "Florida" }, { city: "Seattle", region: "Washington" },
    { city: "Boston", region: "Massachusetts" }, { city: "Honolulu", region: "Hawaii" },
    { city: "Houston", region: "Texas" }, { city: "Dallas", region: "Texas" },
    { city: "Austin", region: "Texas" }, { city: "Atlanta", region: "Georgia" },
    { city: "Denver", region: "Colorado" }, { city: "Las Vegas", region: "Nevada" },
    { city: "Phoenix", region: "Arizona" }
  ],
  canada: [
    { city: "Toronto", region: "Ontario" }, { city: "Ottawa", region: "Ontario" },
    { city: "Vancouver", region: "British Columbia" }, { city: "Montreal", region: "Quebec" },
    { city: "Calgary", region: "Alberta" }, { city: "Edmonton", region: "Alberta" },
    { city: "Quebec City", region: "Quebec" }, { city: "Winnipeg", region: "Manitoba" },
    { city: "Halifax", region: "Nova Scotia" }
  ],
  australia: [
    { city: "Sydney", region: "New South Wales" }, { city: "Melbourne", region: "Victoria" },
    { city: "Brisbane", region: "Queensland" }, { city: "Perth", region: "Western Australia" },
    { city: "Adelaide", region: "South Australia" }, { city: "Canberra", region: "Australian Capital Territory" },
    { city: "Hobart", region: "Tasmania" }, { city: "Darwin", region: "Northern Territory" },
    { city: "Cairns", region: "Queensland" }
  ],
  japan: [
    { city: "Tokyo", region: "Tokyo" }, { city: "Osaka", region: "Osaka" },
    { city: "Kyoto", region: "Kyoto" }, { city: "Sapporo", region: "Hokkaido" },
    { city: "Fukuoka", region: "Fukuoka" }, { city: "Naha", region: "Okinawa" }
  ],
  "united kingdom": [
    { city: "London", region: "England" }, { city: "Manchester", region: "England" },
    { city: "Edinburgh", region: "Scotland" }, { city: "Glasgow", region: "Scotland" },
    { city: "Cardiff", region: "Wales" }, { city: "Belfast", region: "Northern Ireland" }
  ],
  india: [
    { city: "New Delhi", region: "Delhi" }, { city: "Mumbai", region: "Maharashtra" },
    { city: "Bengaluru", region: "Karnataka" }, { city: "Chennai", region: "Tamil Nadu" },
    { city: "Kolkata", region: "West Bengal" }, { city: "Hyderabad", region: "Telangana" }
  ]
};

function updateTravelCitySuggestions() {
  const list = document.querySelector("#travelKitCitySuggestions");
  const country = normalizeTravelLocationPart(document.querySelector("#travelKitCountry").value);
  const region = normalizeTravelLocationPart(document.querySelector("#travelKitRegion").value);
  const matches = travelCitySuggestionsByCountry[country] || [];
  const filtered = matches.filter((entry) => !region || normalizeTravelLocationPart(entry.region) === region);
  list.replaceChildren(...filtered.map(({ city }) => {
    const option = document.createElement("option");
    option.value = city;
    return option;
  }));
}

function applyTravelCitySuggestion() {
  const country = normalizeTravelLocationPart(document.querySelector("#travelKitCountry").value);
  const city = normalizeTravelLocationPart(document.querySelector("#travelKitDestination").value);
  const knownCity = (travelCitySuggestionsByCountry[country] || []).find((entry) =>
    normalizeTravelLocationPart(entry.city) === city
  );
  const regionInput = document.querySelector("#travelKitRegion");
  if (knownCity && !regionInput.value.trim()) {
    regionInput.value = knownCity.region;
    updateTravelRegionSuggestions();
  }
  updateTravelPlanningSuggestion();
}

function normalizeTravelLocationPart(value) {
  return String(value || "").trim().toLocaleLowerCase().replace(/\s+/g, " ");
}

function getTravelKitLocationParts(destination, savedCountry, savedRegion) {
  const parts = String(destination || "").split(",").map((part) => part.trim()).filter(Boolean);
  if (typeof savedCountry === "string" || typeof savedRegion === "string") {
    const country = typeof savedCountry === "string" ? savedCountry.trim() : "";
    const region = typeof savedRegion === "string" ? savedRegion.trim() : "";
    if (!country && !region) return { city: String(destination || "").trim(), region: "", country: "" };
    const cityParts = [...parts];
    if (country && normalizeTravelLocationPart(cityParts.at(-1)) === normalizeTravelLocationPart(country)) {
      cityParts.pop();
    }
    if (region && normalizeTravelLocationPart(cityParts.at(-1)) === normalizeTravelLocationPart(region)) {
      cityParts.pop();
    }
    return { city: cityParts.join(", "), region, country };
  }
  if (parts.length < 2) return { city: String(destination || "").trim(), region: "", country: "" };
  const lastPart = normalizeTravelLocationPart(parts[parts.length - 1]);
  const aliases = new Map([
    ["uk", "United Kingdom"], ["u.k.", "United Kingdom"], ["great britain", "United Kingdom"],
    ["usa", "United States"], ["u.s.a.", "United States"], ["us", "United States"],
    ["uae", "United Arab Emirates"], ["u.a.e.", "United Arab Emirates"], ["ph", "Philippines"]
  ]);
  const country = travelCountrySuggestions.find((name) => normalizeTravelLocationPart(name) === lastPart)
    || aliases.get(lastPart);
  if (!country) {
    return { city: String(destination || "").trim(), region: "", country: "" };
  }
  const locationParts = parts.slice(0, -1);
  if (locationParts.length >= 2) {
    return {
      city: locationParts.slice(0, -1).join(", "),
      region: locationParts[locationParts.length - 1],
      country
    };
  }
  return { city: locationParts[0] || "", region: "", country };
}

function getTravelKitDestinationText() {
  const cityParts = document.querySelector("#travelKitDestination").value
    .split(",").map((part) => part.trim()).filter(Boolean);
  const region = document.querySelector("#travelKitRegion").value.trim();
  const country = document.querySelector("#travelKitCountry").value.trim();
  if (country && normalizeTravelLocationPart(cityParts.at(-1)) === normalizeTravelLocationPart(country)) {
    cityParts.pop();
  }
  if (region && normalizeTravelLocationPart(cityParts.at(-1)) === normalizeTravelLocationPart(region)) {
    cityParts.pop();
  }
  const destinationParts = [cityParts.join(", "), region, country].filter(Boolean);
  return destinationParts.join(", ");
}

function getTravelKitDestinationLabel(kit) {
  if (!kit || typeof kit.destination !== "string") return "";
  const parts = getTravelKitLocationParts(kit.destination, kit.destinationCountry, kit.destinationRegion);
  return [parts.city, parts.region, parts.country].filter(Boolean).join(", ") || kit.destination.trim();
}
window.formatHandyTravelDestination = getTravelKitDestinationLabel;

function updateTravelRegionSuggestions() {
  const country = normalizeTravelLocationPart(document.querySelector("#travelKitCountry").value);
  const region = document.querySelector("#travelKitRegion");
  const hint = document.querySelector("#travelKitRegionHint");
  const isPhilippines = country === "philippines" || country === "ph";
  const commonRegions = travelRegionSuggestionsByCountry[country] || [];
  if (isPhilippines) {
    region.setAttribute("list", "travelKitPhilippineProvinces");
    hint.textContent = "Choose a province or Metro Manila (NCR), or type a city/region.";
  } else if (commonRegions.length) {
    region.setAttribute("list", "travelKitCommonRegions");
    const kind = country === "japan" ? "prefecture" : country === "australia" ? "state or territory" : country === "canada" ? "province or territory" : "state or district";
    hint.textContent = `Choose a ${kind}, or type any region.`;
  } else {
    region.removeAttribute("list");
    hint.textContent = "Optional. Enter a state, province, or region if it helps identify your destination.";
  }
  commonRegionsList.replaceChildren(...commonRegions.map((name) => {
    const option = document.createElement("option");
    option.value = name;
    return option;
  }));
  updateTravelCitySuggestions();
}

const commonRegionsList = document.querySelector("#travelKitCommonRegions");

function getTravelKitFormValues() {
  return {
    name: document.querySelector("#travelKitName").value,
    destination: getTravelKitDestinationText(),
    destinationCountry: document.querySelector("#travelKitCountry").value.trim(),
    destinationRegion: document.querySelector("#travelKitRegion").value.trim(),
    homeCurrency: document.querySelector("#travelKitHomeCurrency").value,
    destinationCurrency: document.querySelector("#travelKitDestinationCurrency").value,
    timeZone: document.querySelector("#travelKitTimeZone").value,
    startDate: document.querySelector("#travelKitStartDate").value,
    endDate: document.querySelector("#travelKitEndDate").value,
    qrNote: document.querySelector("#travelKitQrNote").value
  };
}

function getTravelKitDraftStorageKey() {
  return `${activeTravelKitStorageKey}:draft`;
}

function clearTravelKitDraftForCurrentTrip() {
  clearTimeout(travelKitDraftSaveTimer);
  travelKitDraftSaveTimer = null;
  try {
    const draft = JSON.parse(localStorage.getItem(getTravelKitDraftStorageKey()) || "null");
    if (draft && (draft.tripId || null) === (activeTravelKitId || null)) {
      localStorage.removeItem(getTravelKitDraftStorageKey());
    }
  } catch (error) {
    console.warn("Could not clear the saved Travel Kit draft.", error);
  }
  travelKitDraftSaveState = "idle";
  travelKitDraftRecovered = false;
}

function saveTravelKitDraftNow() {
  clearTimeout(travelKitDraftSaveTimer);
  travelKitDraftSaveTimer = null;
  const activeTrip = getActiveTravelKit();
  const values = getTravelKitFormValues();
  const hasDraftContent = Object.values(values).some((value) => value.trim())
    || travelKitDraftChecklist.length > 0;
  const hasUnsavedFields = activeTrip
    ? !travelKitFormMatchesSaved()
    : travelKitDraftDirty || hasDraftContent;
  if (!hasUnsavedFields || !hasDraftContent) {
    clearTravelKitDraftForCurrentTrip();
    updateTravelKitActions();
    return;
  }
  const draft = {
    version: 1,
    tripId: activeTrip?.id || null,
    values,
    manualPlanningChoices: { ...travelPlanningManualChoices },
    checklist: activeTrip ? [] : travelKitDraftChecklist,
    savedAt: new Date().toISOString()
  };
  try {
    localStorage.setItem(getTravelKitDraftStorageKey(), JSON.stringify(draft));
    travelKitDraftSaveState = "saved";
    travelKitDraftRecovered = false;
    travelKitStatus.textContent = activeTrip
      ? `Draft saved just now on this device. Choose Save changes to update “${activeTrip.name}”.`
      : "Draft saved just now on this device. Save the trip when you’re ready.";
  } catch (error) {
    console.error("Could not save the Travel Kit draft.", error);
    travelKitDraftSaveState = "error";
    travelKitStatus.textContent = "Draft could not be saved. Save the trip now or download a backup before leaving.";
  }
}

function scheduleTravelKitDraftSave() {
  clearTimeout(travelKitDraftSaveTimer);
  travelKitDraftSaveState = "saving";
  travelKitStatus.textContent = "Saving a recovery draft on this device…";
  travelKitDraftSaveTimer = setTimeout(saveTravelKitDraftNow, 450);
}

function restoreTravelKitDraft() {
  try {
    const draft = JSON.parse(localStorage.getItem(getTravelKitDraftStorageKey()) || "null");
    if (!draft || draft.version !== 1 || (draft.tripId || null) !== (activeTravelKitId || null)) return false;
    const allowedFields = ["name", "destination", "destinationCountry", "destinationRegion", "homeCurrency", "destinationCurrency", "timeZone", "startDate", "endDate", "qrNote"];
    if (!draft.values || allowedFields.some((field) =>
      field !== "destinationCountry" && field !== "destinationRegion" && typeof draft.values[field] !== "string"
    )) return false;
    const draftValues = {
      ...draft.values,
      destinationCountry: typeof draft.values.destinationCountry === "string" ? draft.values.destinationCountry : "",
      destinationRegion: typeof draft.values.destinationRegion === "string" ? draft.values.destinationRegion : ""
    };
    if (
      draftValues.name.length > 50
      || draftValues.destination.length > 80
      || draftValues.destinationCountry.length > 60
      || draftValues.destinationRegion.length > 60
      || draftValues.qrNote.length > 500
      || !Array.isArray(draft.checklist)
    ) return false;
    const activeTrip = getActiveTravelKit();
    const savedManualChoices = draft.manualPlanningChoices;
    travelPlanningManualChoices = activeTrip
      ? { timeZone: true, destinationCurrency: true }
      : savedManualChoices
        && typeof savedManualChoices.timeZone === "boolean"
        && typeof savedManualChoices.destinationCurrency === "boolean"
          ? { ...savedManualChoices }
          // Older drafts do not record whether USD/Tokyo were chosen or defaulted: preserve them safely.
          : { timeZone: true, destinationCurrency: true };
    const defaults = activeTrip || {
      name: "", destination: "", homeCurrency: "USD", destinationCurrency: "USD",
      destinationCountry: "", destinationRegion: "", timeZone: "Asia/Tokyo",
      startDate: "", endDate: "", qrNote: ""
    };
    setTravelKitFormValues({ ...defaults, ...draftValues }, { markPlanningChoices: Boolean(activeTrip) });
    travelKitDraftChecklist = activeTrip ? [] : validateTravelChecklist(draft.checklist);
    travelKitDraftDirty = !activeTrip;
    travelKitDraftSaveState = "saved";
    travelKitDraftRecovered = true;
    return true;
  } catch (error) {
    console.warn("Could not recover the Travel Kit draft.", error);
    return false;
  }
}

function inferTravelDestination(destination) {
  const normalized = destination.trim().toLowerCase();
  if (!normalized) return null;
  return travelDestinationProfiles.find((profile) =>
    profile.terms.some((term) => normalized.includes(term))
  ) || null;
}

function updateTravelPlanningSuggestion() {
  const destination = getTravelKitDestinationText();
  const profile = inferTravelDestination(destination);
  const homeCurrency = document.querySelector("#travelKitHomeCurrency").value;
  activeTravelPlanningSuggestion = profile
    ? { timeZone: profile.timeZone, destinationCurrency: profile.currency, profile }
    : null;

  if (!profile) {
    travelPlanningSuggestion.hidden = true;
    return;
  }

  const hasSavedTrip = Boolean(getActiveTravelKit());
  const canSuggestTimeZone = Boolean(profile.timeZone)
    && !travelPlanningManualChoices.timeZone && !hasSavedTrip
    && document.querySelector("#travelKitTimeZone").value !== profile.timeZone;
  const canSuggestCurrency = Boolean(profile.currency)
    && !travelPlanningManualChoices.destinationCurrency && !hasSavedTrip
    && document.querySelector("#travelKitDestinationCurrency").value !== profile.currency;
  activeTravelPlanningSuggestion.canApplyTimeZone = canSuggestTimeZone;
  activeTravelPlanningSuggestion.canApplyCurrency = canSuggestCurrency;

  const parts = [`Likely destination: ${profile.label}.`];
  if (profile.timeZone) {
    parts.push(`Suggested time zone: ${profile.timeZone}${canSuggestTimeZone ? " (ready to apply)" : " (your current choice will be kept)"}.`);
  }
  else parts.push("Choose the destination time zone manually for this country or region.");
  if (profile.currency) {
    parts.push(`Suggested destination currency: ${profile.currency}${canSuggestCurrency ? " (ready to apply)" : " (your current choice will be kept)"}.`);
  }
  if (!canSuggestTimeZone && !canSuggestCurrency) {
    parts.push("Your selected time zone and currency will not be changed.");
  }
  const selectedDestinationCurrency = document.querySelector("#travelKitDestinationCurrency").value;
  if (homeCurrency === selectedDestinationCurrency) {
    parts.push(`Home and destination both use ${homeCurrency}; no currency conversion may be needed.`);
  }
  travelPlanningSuggestionTitle.textContent = "Planning suggestion";
  travelPlanningSuggestionText.textContent = parts.join(" ");
  applyTravelPlanningSuggestion.textContent = canSuggestTimeZone || canSuggestCurrency
    ? "Apply available suggestions"
    : "Add arrival details";
  travelPlanningSuggestion.hidden = false;
}

applyTravelPlanningSuggestion.addEventListener("click", () => {
  if (!activeTravelPlanningSuggestion) return;
  const appliedSuggestions = [];
  if (activeTravelPlanningSuggestion.canApplyTimeZone) {
    document.querySelector("#travelKitTimeZone").value = activeTravelPlanningSuggestion.timeZone;
    appliedSuggestions.push("time zone");
  }
  if (activeTravelPlanningSuggestion.canApplyCurrency) {
    document.querySelector("#travelKitDestinationCurrency").value =
      activeTravelPlanningSuggestion.destinationCurrency;
    appliedSuggestions.push("destination currency");
  }
  const destinationName = getTravelKitDestinationText().trim() || activeTravelPlanningSuggestion.profile.label;
  if (!document.querySelector("#travelKitName").value.trim()) {
    document.querySelector("#travelKitName").value =
      `${destinationName.split(",")[0]} trip`.slice(0, 50);
  }
  if (!document.querySelector("#travelEventTitle").value.trim()) {
    document.querySelector("#travelEventTitle").value =
      `Arrival in ${destinationName}`.slice(0, 80);
  }
  if (!document.querySelector("#travelEventLocation").value.trim()) {
    document.querySelector("#travelEventLocation").value =
      destinationName.slice(0, 100);
  }
  travelPlanningSuggestionTitle.textContent = "Suggestions applied";
  travelPlanningSuggestionText.textContent = appliedSuggestions.length
    ? `Suggested ${appliedSuggestions.join(" and ")} applied. Add a date/time for the suggested arrival event.`
    : "No automatic time zone or currency suggestion is available for this country. You can select both manually.";
  handleTravelKitFormChange();
});

function setTravelKitFormValues(kit, { markPlanningChoices = true } = {}) {
  if (markPlanningChoices) {
    travelPlanningManualChoices = { timeZone: true, destinationCurrency: true };
  }
  document.querySelector("#travelKitName").value = kit.name;
  const savedLocationParts = getTravelKitLocationParts(
    kit.destination,
    kit.destinationCountry,
    kit.destinationRegion
  );
  document.querySelector("#travelKitDestination").value = savedLocationParts.city;
  document.querySelector("#travelKitCountry").value = savedLocationParts.country;
  document.querySelector("#travelKitRegion").value = savedLocationParts.region;
  updateTravelRegionSuggestions();
  document.querySelector("#travelKitHomeCurrency").value = kit.homeCurrency;
  document.querySelector("#travelKitDestinationCurrency").value = kit.destinationCurrency;
  document.querySelector("#travelKitTimeZone").value = kit.timeZone;
  document.querySelector("#travelKitStartDate").value = kit.startDate || "";
  document.querySelector("#travelKitEndDate").value = kit.endDate || "";
  document.querySelector("#travelKitQrNote").value = kit.qrNote;
  updateTravelPlanningSuggestion();
  updateTripDateSummary();
}

function getActiveTravelKit() {
  return travelKitStore.trips.find((trip) => trip.id === activeTravelKitId) || null;
}

function updateArrivalModeClock(kit) {
  const now = new Date();
  try {
    arrivalModeClock.textContent = new Intl.DateTimeFormat(undefined, {
      hour: "numeric",
      minute: "2-digit",
      timeZone: kit.timeZone
    }).format(now);
    arrivalModeDate.textContent = new Intl.DateTimeFormat(undefined, {
      weekday: "long",
      month: "short",
      day: "numeric",
      timeZone: kit.timeZone
    }).format(now);
    arrivalModeTimeZone.textContent = kit.timeZone;
  } catch (error) {
    console.error("Could not format the destination time for Arrival Mode.", error);
    arrivalModeClock.textContent = "Local time unavailable";
    arrivalModeDate.textContent = "";
    arrivalModeTimeZone.textContent = kit.timeZone;
  }
}

function renderArrivalMode() {
  const kit = getActiveTravelKit();
  const ready = Boolean(kit && travelKitFormMatchesSaved());
  if (!ready && arrivalModeOpen) {
    arrivalModeOpen = false;
    clearInterval(arrivalModeClockTimer);
    arrivalModeClockTimer = null;
    document.body.classList.remove("arrival-mode-open");
  }
  arrivalModeToggle.disabled = !ready;
  arrivalModeToggle.setAttribute("aria-expanded", String(arrivalModeOpen && ready));
  arrivalModeToggle.textContent = arrivalModeOpen && ready
    ? "Close Arrival Mode"
    : "Open Arrival Mode";
  arrivalModeAvailability.textContent = ready
    ? arrivalModeOpen
      ? "Your travel-day view is open."
      : "Your saved trip is ready for travel day."
    : kit
      ? "Save your trip changes to open Arrival Mode."
      : "Save or select a trip to open Arrival Mode.";
  arrivalMode.hidden = !arrivalModeOpen || !ready;
  if (!ready || !arrivalModeOpen) return;

  updateArrivalModeClock(kit);
  const now = Date.now();
  const nextEvent = (kit.itinerary || [])
    .map((event) => ({ event, time: new Date(event.dateTime).getTime() }))
    .filter((entry) => Number.isFinite(entry.time) && entry.time >= now)
    .sort((left, right) => left.time - right.time)[0]?.event;
  arrivalModeNextEvent.textContent = nextEvent?.title || "No upcoming event planned";
  arrivalModeEventWhen.textContent = nextEvent
    ? formatItineraryDateTime(nextEvent.dateTime)
    : "Your schedule is clear for now.";
  arrivalModeLocationRow.hidden = !nextEvent?.location;
  arrivalModeEventLocation.textContent = nextEvent?.location || "";
  arrivalModeEventNoteRow.hidden = !nextEvent?.notes;
  arrivalModeEventNote.textContent = nextEvent?.notes || "";
  document.querySelector("#arrivalModeEventDetails").textContent = nextEvent
    ? [formatItineraryDateTime(nextEvent.dateTime), nextEvent.location, nextEvent.notes].filter(Boolean).join(" · ")
    : "Your schedule is clear for now.";
  arrivalModeCopyLocation.hidden = !nextEvent?.location;
  arrivalModeDirections.hidden = !nextEvent?.location;
  arrivalModeEditNextEvent.hidden = !nextEvent;
  if (nextEvent) arrivalModeEditNextEvent.dataset.eventId = nextEvent.id;
  else delete arrivalModeEditNextEvent.dataset.eventId;
  if (nextEvent?.location) {
    const directionsUrl = new URL("https://www.google.com/maps/search/");
    directionsUrl.searchParams.set("api", "1");
    directionsUrl.searchParams.set("query", nextEvent.location);
    arrivalModeDirections.href = directionsUrl.toString();
    arrivalModeDirections.textContent = `Get directions to ${nextEvent.location}`;
  } else {
    arrivalModeDirections.removeAttribute("href");
    arrivalModeDirections.textContent = "Get directions";
  }

  arrivalModeChecklist.replaceChildren();
  const remainingItems = (kit.checklist || []).filter((item) => !item.done);
  if (!kit.checklist?.length) {
    const empty = document.createElement("li");
    empty.textContent = "No packing list yet. Add essentials before you go.";
    arrivalModeChecklist.append(empty);
  } else if (!remainingItems.length) {
    const complete = document.createElement("li");
    complete.textContent = "All packed — you’re ready to go.";
    arrivalModeChecklist.append(complete);
  } else {
    remainingItems.forEach((item) => {
      const listItem = document.createElement("li");
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.setAttribute("aria-label", `Mark ${item.text} as packed`);
      checkbox.addEventListener("change", (event) => {
        const checklist = getActiveChecklist();
        if (!persistActiveChecklist(checklist.map((entry) =>
          entry.id === item.id ? { ...entry, done: event.target.checked } : entry
        ))) {
          event.target.checked = false;
        }
      });
      const label = document.createElement("label");
      label.append(checkbox, document.createTextNode(` ${item.text}`));
      listItem.append(label);
      arrivalModeChecklist.append(listItem);
    });
  }

  arrivalModeNote.textContent = kit.qrNote?.trim() || "No trip note saved.";
}

function setArrivalModeOpen(open) {
  arrivalModeOpen = open;
  document.body.classList.toggle("arrival-mode-open", open);
  clearInterval(arrivalModeClockTimer);
  arrivalModeClockTimer = null;
  if (open) {
    arrivalModeClockTimer = setInterval(() => {
      const kit = getActiveTravelKit();
      if (kit && arrivalModeOpen && travelKitFormMatchesSaved()) {
        updateArrivalModeClock(kit);
      } else {
        setArrivalModeOpen(false);
      }
    }, 60000);
  }
  renderArrivalMode();
}

function travelKitFormMatchesSaved() {
  const activeTrip = getActiveTravelKit();
  if (!activeTrip) return false;
  try {
    const savedFields = { ...activeTrip };
    delete savedFields.id;
    delete savedFields.checklist;
    delete savedFields.itinerary;
    delete savedFields.budget;
    delete savedFields.completedAt;
    return JSON.stringify(validateTravelKit(getTravelKitFormValues())) === JSON.stringify(savedFields);
  } catch {
    return false;
  }
}

function renderTripToday(trip = getActiveTravelKit()) {
  tripToday.hidden = !trip;
  if (!trip) {
    tripPreflightDate.value = "";
    tripPreflightStatus.textContent = "";
    tripPreflightChecklist.replaceChildren();
    clearTripPreflightDateButton.hidden = true;
    return;
  }

  tripTodayDate.textContent = new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric"
  }).format(new Date());
  const now = Date.now();
  const nextEvent = (trip.itinerary || [])
    .map((event) => ({ event, time: new Date(event.dateTime).getTime() }))
    .filter((entry) => Number.isFinite(entry.time) && entry.time >= now)
    .sort((left, right) => left.time - right.time)[0]?.event;
  tripTodayEventTitle.textContent = nextEvent?.title || "No upcoming event planned";
  tripTodayEventDetails.textContent = nextEvent
    ? [formatItineraryDateTime(nextEvent.dateTime), nextEvent.location, nextEvent.notes]
      .filter(Boolean).join(" · ")
    : "Your schedule is clear. Add a flight, check-in, or activity to the timeline.";

  const checklist = trip.checklist || [];
  const remaining = checklist
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => !item.done);
  tripTodayPackingSummary.textContent = !checklist.length
    ? "No packing items yet"
    : remaining.length
      ? `${remaining.length} item${remaining.length === 1 ? "" : "s"} still to pack`
      : "Everything is packed";
  tripTodayPackingList.replaceChildren();
  if (!remaining.length) {
    const empty = document.createElement("li");
    empty.textContent = checklist.length ? "Your packing list is complete." : "Add a few essentials before you go.";
    tripTodayPackingList.append(empty);
  } else {
    remaining.slice(0, 3).forEach(({ item, index }) => {
      const row = document.createElement("li");
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.id = `trip-today-pack-${index}`;
      checkbox.setAttribute("aria-label", `Mark ${item.text} as packed`);
      const label = document.createElement("label");
      label.htmlFor = checkbox.id;
      label.textContent = item.text;
      checkbox.addEventListener("change", (event) => {
        const current = getActiveChecklist();
        if (!persistActiveChecklist(current.map((entry) =>
          entry.id === item.id ? { ...entry, done: event.target.checked } : entry
        ))) event.target.checked = false;
      });
      row.append(checkbox, label);
      tripTodayPackingList.append(row);
    });
    if (remaining.length > 3) {
      const more = document.createElement("li");
      more.className = "trip-today-more";
      more.textContent = `and ${remaining.length - 3} more`;
      tripTodayPackingList.append(more);
    }
  }
  tripTodayNote.textContent = trip.qrNote?.trim()
    || "No trip note yet. Add a key reminder, address, or arrival detail to your trip.";
  renderTripPreflight(trip);
}

function getTripPreflightStorageKey(trip) {
  return `${activeTravelKitStorageKey}:preflight:${encodeURIComponent(trip.id)}`;
}

function getTripPreflightDate(trip) {
  try {
    const value = localStorage.getItem(getTripPreflightStorageKey(trip)) || "";
    return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(`${value}T00:00:00`))
      ? value
      : "";
  } catch (error) {
    console.warn("Could not read this device’s pre-trip review date.", error);
    return "";
  }
}

function makeLocalDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function renderTripPreflight(trip) {
  const currentTripId = trip.id;
  const savedDate = getTripPreflightDate(trip);
  tripPreflightDate.value = savedDate;
  clearTripPreflightDateButton.hidden = !savedDate;
  if (!savedDate) {
    tripPreflightStatus.textContent = "Optional: choose a date for a gentle on-page reminder to review this trip. No notification is sent.";
  } else if (savedDate < makeLocalDateKey()) {
    tripPreflightStatus.textContent = `Your pre-trip check-in was set for ${formatTripDate(savedDate)}. Review the checklist below when ready.`;
  } else if (savedDate === makeLocalDateKey()) {
    tripPreflightStatus.textContent = "Your pre-trip check-in is due today. Review anything that still needs attention.";
  } else {
    tripPreflightStatus.textContent = `Pre-trip check-in set for ${formatTripDate(savedDate)}. Handy will show it here; no notification is sent.`;
  }

  const checklist = trip.checklist || [];
  const packed = checklist.filter((item) => item.done).length;
  const upcoming = (trip.itinerary || [])
    .filter((event) => Number.isFinite(new Date(event.dateTime).getTime()) && new Date(event.dateTime).getTime() >= Date.now())
    .sort((left, right) => left.dateTime.localeCompare(right.dateTime));
  const readinessItems = [
    {
      label: "Travel dates",
      detail: trip.startDate && trip.endDate
        ? `${formatTripDate(trip.startDate)} – ${formatTripDate(trip.endDate)}`
        : "Add start and end dates",
      ready: Boolean(trip.startDate && trip.endDate),
      action: "dates",
      actionLabel: "Review dates"
    },
    {
      label: "Itinerary",
      detail: upcoming.length
        ? `${upcoming.length} upcoming event${upcoming.length === 1 ? "" : "s"}; next: ${upcoming[0].title}`
        : "No upcoming events yet",
      ready: upcoming.length > 0,
      action: "itinerary",
      actionLabel: "Open timeline"
    },
    {
      label: "Packing list",
      detail: checklist.length
        ? `${packed} of ${checklist.length} packed`
        : "No packing items yet",
      ready: checklist.length > 0 && packed === checklist.length,
      action: "packing",
      actionLabel: "Open checklist"
    }
  ];
  tripPreflightChecklist.replaceChildren();
  readinessItems.forEach((entry) => {
    const item = document.createElement("li");
    item.dataset.ready = String(entry.ready);
    const marker = document.createElement("span");
    marker.className = "trip-preflight-marker";
    marker.setAttribute("aria-hidden", "true");
    marker.textContent = entry.ready ? "✓" : "•";
    const content = document.createElement("div");
    const label = document.createElement("strong");
    label.textContent = entry.label;
    const detail = document.createElement("span");
    detail.textContent = entry.detail;
    content.append(label, detail);
    const action = document.createElement("button");
    action.type = "button";
    action.dataset.preflightAction = entry.action;
    action.dataset.tripId = trip.id;
    action.textContent = entry.actionLabel;
    item.append(marker, content, action);
    tripPreflightChecklist.append(item);
  });

  const renderId = ++tripPreflightRenderId;
  const savedArrival = readSavedArrivalOfflineRecord();
  const destinationLabel = getTravelKitDestinationLabel(trip);
  const hasSavedArrival = Boolean(savedArrival && savedArrival.payload.n === trip.name && savedArrival.payload.d === destinationLabel);
  const offlineListItem = document.createElement("li");
  offlineListItem.dataset.ready = String(hasSavedArrival);
  const offlineMarker = document.createElement("span");
  offlineMarker.className = "trip-preflight-marker";
  offlineMarker.setAttribute("aria-hidden", "true");
  offlineMarker.textContent = hasSavedArrival ? "✓" : "•";
  const offlineContent = document.createElement("div");
  const offlineLabel = document.createElement("strong");
  offlineLabel.textContent = "Arrival card";
  const offlineDetail = document.createElement("span");
  offlineDetail.textContent = hasSavedArrival
    ? `Saved ${formatSharedTimestamp(savedArrival.savedAt)}${savedArrival.omitTripNote ? " · trip note excluded" : savedArrival.payload.q ? " · trip note included" : " · no trip note"}`
    : "No offline arrival card saved for this trip";
  offlineContent.append(offlineLabel, offlineDetail);
  const offlineAction = document.createElement("button");
  offlineAction.type = "button";
  offlineAction.dataset.preflightAction = "arrival";
  offlineAction.dataset.tripId = trip.id;
  offlineAction.textContent = hasSavedArrival ? "Open saved card" : "Save arrival card";
  offlineListItem.append(offlineMarker, offlineContent, offlineAction);
  tripPreflightChecklist.append(offlineListItem);

  void (async () => {
    let shellReady = false;
    try {
      if ("serviceWorker" in navigator && "caches" in window) {
        const registration = await navigator.serviceWorker.getRegistration();
        const cacheNames = (await caches.keys()).filter((name) => name.startsWith("handy-"));
        for (const cacheName of cacheNames) {
          const cache = await caches.open(cacheName);
          const shell = await cache.match(new URL("/", window.location.origin).toString()) || await cache.match("/");
          if (!registration?.active || !shell) continue;
          const html = await shell.text();
          const assets = [...html.matchAll(/(?:src|href)="([^"]+\.(?:css|js)(?:\?[^\"]*)?)"/g)]
            .map(([, asset]) => new URL(asset, window.location.origin))
            .filter((url) => url.origin === window.location.origin)
            .map((url) => url.pathname);
          const cachedPaths = new Set((await cache.keys()).map((request) => new URL(request.url).pathname));
          shellReady = (assets.length ? assets : ["/script.js", "/styles.css"])
            .every((path) => cachedPaths.has(path));
          if (shellReady) break;
        }
      }
    } catch (error) {
      console.warn("Could not verify offline app-shell readiness for pre-trip check-in.", error);
    }
    if (renderId !== tripPreflightRenderId || getActiveTravelKit()?.id !== currentTripId) return;
    offlineDetail.textContent = hasSavedArrival
      ? `Saved ${formatSharedTimestamp(savedArrival.savedAt)}${savedArrival.omitTripNote ? " · trip note excluded" : savedArrival.payload.q ? " · trip note included" : " · no trip note"} · app shell ${shellReady ? "ready" : "not confirmed"}`
      : `No offline arrival card saved · app shell ${shellReady ? "ready" : "not confirmed"}`;
  })();
}

function saveTripPreflightDate(value) {
  const trip = getActiveTravelKit();
  if (!trip) return;
  const key = getTripPreflightStorageKey(trip);
  try {
    if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)
      && Number.isFinite(Date.parse(`${value}T00:00:00`))) {
      localStorage.setItem(key, value);
    } else {
      localStorage.removeItem(key);
    }
  } catch (error) {
    console.error("Could not save the pre-trip check-in date on this device.", error);
    tripPreflightStatus.textContent = "Could not save the review date on this device.";
    return;
  }
  renderTripPreflight(trip);
}

function renderTripReadiness() {
  const activeTrip = getActiveTravelKit();
  tripReadiness.hidden = !activeTrip;
  renderTripToday(activeTrip);
  if (!activeTrip) return;
  tripReadinessDestination.textContent = getTravelKitDestinationLabel(activeTrip);
  tripReadinessDestination.hidden = !tripReadinessDestination.textContent;

  const now = new Date();
  if (!activeTrip.startDate) {
    tripReadinessCountdown.textContent = "Add a departure date";
  } else {
    const [year, month, day] = activeTrip.startDate.split("-").map(Number);
    const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    const departureUtc = Date.UTC(year, month - 1, day);
    const daysUntil = Math.round((departureUtc - todayUtc) / 86400000);
    if (daysUntil > 0) {
      tripReadinessCountdown.textContent =
        `Departing in ${daysUntil} day${daysUntil === 1 ? "" : "s"}`;
    } else if (daysUntil === 0) {
      tripReadinessCountdown.textContent = "Departure day";
    } else if (activeTrip.endDate) {
      const [endYear, endMonth, endDay] = activeTrip.endDate.split("-").map(Number);
      const endUtc = Date.UTC(endYear, endMonth - 1, endDay);
      const daysSinceEnd = Math.round((todayUtc - endUtc) / 86400000);
      tripReadinessCountdown.textContent = daysSinceEnd > 0
        ? `Trip ended ${daysSinceEnd} day${daysSinceEnd === 1 ? "" : "s"} ago`
        : "Trip in progress";
    } else {
      tripReadinessCountdown.textContent = "Trip has started";
    }
  }

  const checklist = activeTrip.checklist || [];
  const packedCount = checklist.filter((item) => item.done).length;
  const packingPercent = checklist.length
    ? Math.round((packedCount / checklist.length) * 100)
    : 0;
  tripReadinessPacking.textContent = checklist.length
    ? `${packedCount} of ${checklist.length} packed`
    : "No packing list yet";
  tripReadinessProgress.value = packingPercent;

  const upcomingEvent = (activeTrip.itinerary || [])
    .map((event) => ({ event, time: new Date(event.dateTime).getTime() }))
    .filter((entry) => Number.isFinite(entry.time) && entry.time >= now.getTime())
    .sort((left, right) => left.time - right.time)[0];
  tripReadinessNextEvent.textContent = upcomingEvent
    ? `${upcomingEvent.event.title} · ${formatItineraryDateTime(upcomingEvent.event.dateTime)}`
    : "No upcoming event";

  const budget = activeTrip.budget || { limit: 0, currency: activeTrip.homeCurrency, travelers: 1, expenses: [] };
  if (budget.limit <= 0) {
    tripReadinessBudget.textContent = "Set a trip cost limit";
  } else {
    const spent = budget.expenses.reduce((sum, expense) => sum + expense.amount, 0);
    const remaining = budget.limit - spent;
    tripReadinessBudget.textContent = remaining < 0
      ? `Over by ${formatBudgetAmount(Math.abs(remaining), budget.currency)}`
      : `${formatBudgetAmount(remaining, budget.currency)} remaining`;
  }
}

function renderTripSetupGuide() {
  const trip = getActiveTravelKit();
  if (!trip || trip.completedAt) {
    tripSetupGuide.hidden = true;
    tripSetupReminders.replaceChildren();
    return;
  }

  const missing = [];
  if (!trip.startDate || !trip.endDate) {
    missing.push({
      action: "dates",
      title: "Add travel dates",
      description: "Dates add a countdown and make your schedule easier to follow.",
      button: "Add dates"
    });
  }
  if (!(trip.checklist || []).length) {
    missing.push({
      action: "packing",
      title: "Start a packing list",
      description: "Add essentials now, then edit the list as your plans take shape.",
      button: "Add essentials"
    });
  }
  if (!(trip.budget?.limit > 0)) {
    missing.push({
      action: "budget",
      title: "Set a trip budget",
      description: "Set a spending limit and manually record estimated or paid trip costs.",
      button: "Set budget"
    });
  }

  const reminderKey = [
    trip.id,
    Boolean(trip.startDate && trip.endDate),
    Boolean(trip.checklist?.length),
    Boolean(trip.budget?.limit > 0)
  ].join(":");
  tripSetupGuide.dataset.reminderKey = reminderKey;
  tripSetupReminders.replaceChildren();
  missing.forEach((reminder) => {
    const item = document.createElement("li");
    const text = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = reminder.title;
    const description = document.createElement("span");
    description.textContent = reminder.description;
    text.append(title, description);
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.setupAction = reminder.action;
    button.textContent = reminder.button;
    item.append(text, button);
    tripSetupReminders.append(item);
  });
  tripSetupGuide.hidden = missing.length === 0 || dismissedTripPrepReminders.has(reminderKey);
}

function updateSecureTripLinkSummary() {
  if (!secureTripLinkSummary) return;
  const choice = secureTripExpiry.value;
  let expiryMessage;
  if (choice === "never") {
    let premiumStatus = null;
    try {
      if (typeof window.isHandyPremium === "function") premiumStatus = window.isHandyPremium();
    } catch (error) {
      console.warn("Could not verify Premium status for trip-link expiry guidance.", error);
    }
    expiryMessage = premiumStatus === true
      ? "This link will not expire, but you can revoke it at any time."
      : premiumStatus === false
        ? "Free links expire after 7 days; Premium can choose a never-expiring link. You can revoke links at any time."
        : "Never-expiring links are a Premium option; free links expire after 7 days. Links can be revoked at any time.";
  } else {
    const selected = secureTripExpiry.selectedOptions[0]?.textContent || "7 days";
    expiryMessage = `This link expires after ${selected}; you can revoke it earlier.`;
  }
  const notesMessage = shareActivityNotes.checked
    ? "Day/activity notes will be included because you opted in."
    : "Day/activity notes stay private unless you opt in below.";
  secureTripLinkSummary.textContent = `Revocable full-trip link. ${expiryMessage} Only the trip owner needs an account; recipients can view without signing in. ${notesMessage}`;
}

function updateTravelKitActions() {
  const activeTrip = getActiveTravelKit();
  const ready = Boolean(activeTrip && travelKitFormMatchesSaved());
  travelKitActionButtons.forEach((button) => { button.disabled = !ready; });
  [copySharedTripButton, shareSharedTripButton, qrSharedTripButton, printSharedTripButton, printTripNotes]
    .forEach((button) => { button.disabled = !ready; });
  if (travelKitQuickActions) travelKitQuickActions.hidden = !ready;
  [quickShareTripButton, quickPrintTripButton].forEach((button) => {
    if (button) button.disabled = !ready;
  });
  [secureTripExpiry, shareActivityNotes, previewTripShareButton, createSecureTripLinkButton, revokeSecureTripLinkButton]
    .forEach((button) => { button.disabled = !ready; });
  duplicateTravelKitButton.disabled = !activeTrip;
  completeTravelKitButton.disabled = !activeTrip;
  completeTravelKitButton.textContent = activeTrip?.completedAt ? "Reopen trip" : "Mark complete";
  completeTravelKitButton.setAttribute("aria-label", activeTrip?.completedAt
    ? `Reopen ${activeTrip.name}`
    : `Mark ${activeTrip?.name || "trip"} complete`);
  saveTravelKitButton.textContent = activeTrip ? "Save changes" : "Save new trip";
  if (mobileTravelSave) mobileTravelSave.textContent = activeTrip ? "Save changes" : "Save trip";
  deleteTravelKitButton.disabled = !activeTrip;
  travelKitEmpty.hidden = travelKitStore.trips.length > 0 || Boolean(activeTrip);
  if (travelKitLoadError && !travelKitDraftDirty) {
    travelKitStatus.textContent = travelKitLoadError;
  } else if (travelKitDraftRecovered) {
    travelKitStatus.textContent = "Recovered an unsaved draft from this device. Review it, then save changes to update your trip.";
  } else if (travelKitDraftSaveState === "error") {
    travelKitStatus.textContent = "Draft could not be saved. Save your trip or download a backup before leaving.";
  } else if (travelKitDraftSaveState === "saving") {
    travelKitStatus.textContent = "Saving a recovery draft on this device…";
  } else if (activeTrip && !ready) {
    travelKitStatus.textContent = travelKitDraftSaveState === "saved"
      ? "Draft saved on this device. Choose Save changes to update the saved trip."
      : "Unsaved changes. Save changes to update your trip.";
  } else if (ready) {
    travelKitStatus.textContent = `${activeTrip.name} is saved on this device.`;
  } else if (travelKitDraftSaveState === "saved") {
    travelKitStatus.textContent = "Draft saved on this device. Save the trip when you’re ready.";
  } else if (travelKitDraftDirty) {
    travelKitStatus.textContent = "Save this trip to add it to your Travel Kits.";
  } else {
    travelKitStatus.textContent = "Enter trip details and save as a new trip.";
  }
  renderTripSetupGuide();
  updateSecureTripLinkSummary();
  renderTripReadiness();
  renderArrivalMode();
}

function clearSecureTripLink() {
  secureTripLinkUrl.value = "";
  secureTripLinkRow.hidden = true;
}

function renderTravelKitSelector() {
  travelKitSelector.replaceChildren();
  const newTripOption = document.createElement("option");
  newTripOption.value = "";
  newTripOption.textContent = "New trip";
  travelKitSelector.append(newTripOption);
  const filter = travelKitViewFilter.value || "active";
  const filteredTrips = travelKitStore.trips.filter((trip) =>
    filter === "all" || (filter === "completed" ? Boolean(trip.completedAt) : !trip.completedAt)
  );
  filteredTrips.forEach((trip) => {
    const option = document.createElement("option");
    option.value = trip.id;
    option.textContent = `${trip.completedAt ? "✓ Completed · " : ""}${trip.name} — ${getTravelKitDestinationLabel(trip)}`;
    travelKitSelector.append(option);
  });
  const activeVisible = filteredTrips.some((trip) => trip.id === activeTravelKitId);
  travelKitSelector.value = activeVisible ? activeTravelKitId : "";
  const totalCount = travelKitStore.trips.length;
  travelKitFilterStatus.textContent = !filteredTrips.length && totalCount
    ? filter === "active" ? "No active trips. Switch to Completed to reopen or duplicate one." : "No completed trips yet."
    : `${filteredTrips.length} ${filter === "completed" ? "completed" : filter === "active" ? "active" : "saved"} trip${filteredTrips.length === 1 ? "" : "s"}. Completed trips remain saved until you delete them.`;
}

function applyTravelKitViewFilter() {
  const filter = travelKitViewFilter.value;
  if (hasUnsavedTravelKitChanges() && !window.confirm("Discard your unsaved Travel Kit changes and change the trip list?")) {
    travelKitViewFilter.value = previousTravelKitFilter;
    return;
  }
  clearTravelKitDraftForCurrentTrip();
  try {
    localStorage.setItem("handy-travel-kit-view-filter", filter);
  } catch (error) {
    console.warn("Could not save the Travel Kit list filter.", error);
  }
  previousTravelKitFilter = filter;
  const matchingTrips = travelKitStore.trips.filter((trip) =>
    filter === "all" || (filter === "completed" ? Boolean(trip.completedAt) : !trip.completedAt)
  );
  const activeTrip = getActiveTravelKit();
  const nextActiveId = matchingTrips.some((trip) => trip.id === activeTrip?.id)
    ? activeTrip.id
    : matchingTrips[0]?.id || null;
  if (nextActiveId !== activeTravelKitId) {
    const nextStore = { ...travelKitStore, activeId: nextActiveId };
    if (!persistTravelKitStore(nextStore)) return;
    activeTravelKitId = nextActiveId;
    showTravelKit(nextActiveId);
  } else {
    renderTravelKitSelector();
  }
}

function setActiveTravelKitCompleted(completed) {
  const trip = getActiveTravelKit();
  if (!trip) return;
  if (!travelKitFormMatchesSaved()) {
    travelKitStatus.textContent = "Save your trip changes before marking it complete.";
    return;
  }
  const completedAt = completed ? new Date().toISOString() : null;
  const trips = travelKitStore.trips.map((item) =>
    item.id === trip.id
      ? completed
        ? { ...item, completedAt }
        : Object.fromEntries(Object.entries(item).filter(([key]) => key !== "completedAt"))
      : item
  );
  if (!persistTravelKitStore({ ...travelKitStore, trips })) return;
  travelKitStatus.textContent = completed
    ? `“${trip.name}” marked complete. It’s saved under Completed trips and can be reopened or duplicated anytime.`
    : `“${trip.name}” reopened and moved to Active trips.`;
  const nextFilter = completed ? "completed" : "active";
  travelKitViewFilter.value = nextFilter;
  previousTravelKitFilter = nextFilter;
  try {
    localStorage.setItem("handy-travel-kit-view-filter", nextFilter);
  } catch (error) {
    console.warn("Could not save the selected Travel Kit view.", error);
  }
  renderTravelKitSelector();
  updateTravelKitActions();
  travelKitStatus.textContent = completed
    ? `“${trip.name}” marked complete. It’s saved under Completed trips and can be reopened or duplicated anytime.`
    : `“${trip.name}” reopened and moved to Active trips.`;
  showToast(completed ? "Trip completed and archived." : "Trip reopened.");
}

function showTravelKit(id) {
  setArrivalModeOpen(false);
  clearSecureTripLink();
  resetTravelTimelineEditor();
  travelKitDraftChecklist = [];
  activeTravelKitId = id;
  travelKitDraftDirty = false;
  const activeTrip = getActiveTravelKit();
  travelKitPanel.classList.toggle("is-first-trip", !activeTrip);
  travelKitOpenPanel.hidden = !activeTrip;
  travelKitRegionalDetails.open = Boolean(activeTrip);
  travelKitPlanningDetails.open = Boolean(activeTrip);
  if (activeTrip) setTravelKitFormValues(activeTrip);
  else {
    travelPlanningManualChoices = { timeZone: false, destinationCurrency: false };
    travelKitForm.reset();
    updateTravelPlanningSuggestion();
    updateTripDateSummary();
  }
  restoreTravelKitDraft();
  travelKitEmpty.hidden = travelKitStore.trips.length > 0 || Boolean(id);
  renderTravelKitSelector();
  renderTravelChecklist();
  renderTravelItinerary();
  renderTravelBudget();
  updateTravelKitActions();
  window.renderTripItineraryNotes?.();
  window.renderTripItineraryDays?.();
}

function hasUnsavedTravelKitChanges() {
  const hasTravelKitChanges = getActiveTravelKit()
    ? !travelKitFormMatchesSaved()
    : travelKitDraftDirty || travelKitDraftChecklist.length > 0;
  return hasTravelKitChanges || Boolean(window.hasUnsavedTripItineraryNotes?.());
}

async function getTravelKitLimit() {
  if (typeof window.isHandyPremium === "function" && window.isHandyPremium()) {
    return maximumTravelKits;
  }
  if (typeof window.getHandyPremiumStatusForTripLimit !== "function") {
    await loadScript("account.js");
  }
  if (typeof window.getHandyPremiumStatusForTripLimit !== "function") {
    throw new Error("Premium status is unavailable. Open Account and try again.");
  }
  const status = await window.getHandyPremiumStatusForTripLimit();
  if (!status.verified) {
    throw new Error("Premium status could not be verified. Open Account and try again.");
  }
  return status.isPremium ? maximumTravelKits : maximumFreeTravelKits;
}

window.getHandyTravelKitPremiumStatus = async () =>
  (await getTravelKitLimit()) > maximumFreeTravelKits;

function setHandyTravelKitAccountScope(userId) {
  const accountId = typeof userId === "string" && userId.trim() ? userId : null;
  if (accountId === activeTravelKitAccountId) return;

  activeTravelKitAccountId = accountId;
  activeTravelKitStorageKey = accountId
    ? `${travelKitAccountStoragePrefix}${encodeURIComponent(accountId)}`
    : travelKitStorageKey;
  pendingTravelKitImportAccountId = accountId;
  travelKitLoadError = "";
  travelKitStore = loadSavedTravelKitStore(activeTravelKitStorageKey);
  activeTravelKitId = travelKitStore.activeId;
  const activeTrip = getActiveTravelKit();
  if (travelKitViewFilter.value === "active" && activeTrip?.completedAt) {
    activeTravelKitId = travelKitStore.trips.find((trip) => !trip.completedAt)?.id || null;
  } else if (travelKitViewFilter.value === "completed" && activeTrip && !activeTrip.completedAt) {
    activeTravelKitId = travelKitStore.trips.find((trip) => trip.completedAt)?.id || null;
  }
  showTravelKit(activeTravelKitId);
  setTravelKitLocalSavedStatus();
  renderDashboardInsights();
}

async function prepareHandyTravelKitAccountScope(userId) {
  const accountId = typeof userId === "string" && userId.trim() ? userId : null;
  if (!accountId) return { imported: 0, declined: false };
  if (accountId !== activeTravelKitAccountId) setHandyTravelKitAccountScope(accountId);
  if (pendingTravelKitImportAccountId !== accountId) return { imported: 0, declined: false };

  const guestStore = loadSavedTravelKitStore(travelKitStorageKey);
  const candidates = guestStore.trips.filter((trip) => {
    const existing = travelKitStore.trips.find((accountTrip) => accountTrip.id === trip.id);
    return !existing || !backupValuesMatch(existing, trip);
  });
  const guestTemplates = loadPersonalPackingTemplates(`${travelKitStorageKey}:packing-templates`);
  const accountTemplates = loadPersonalPackingTemplates();
  const accountTemplateNames = new Set(accountTemplates.map((template) => template.name.toLocaleLowerCase()));
  const templateCandidates = guestTemplates.filter((template) => !accountTemplateNames.has(template.name.toLocaleLowerCase()));
  const duplicateTemplateCount = guestTemplates.length - templateCandidates.length;
  if (!candidates.length && !templateCandidates.length) {
    pendingTravelKitImportAccountId = null;
    return { imported: 0, importedTemplates: 0, declined: false };
  }

  const importParts = [];
  if (candidates.length) importParts.push(`${candidates.length} saved trip${candidates.length === 1 ? "" : "s"}`);
  if (templateCandidates.length) importParts.push(`${templateCandidates.length} packing template${templateCandidates.length === 1 ? "" : "s"}`);
  if (!window.confirm(
    `Import ${importParts.join(" and ")} from this device into this account? Existing account templates will not be overwritten. Device copies remain available when signed out.`
  )) {
    pendingTravelKitImportAccountId = null;
    travelKitStatus.textContent = "Device trips and packing templates were kept separate from this account.";
    return { imported: 0, importedTemplates: 0, declined: true };
  }

  let tripsToImport = [];
  let tripLimit = null;
  if (candidates.length) {
    tripLimit = await getTravelKitLimit();
    const availableSlots = Math.max(0, tripLimit - travelKitStore.trips.length);
    tripsToImport = candidates.slice(0, availableSlots);
  }

  const usedIds = new Set(travelKitStore.trips.map((trip) => trip.id));
  const importedIdByGuestId = new Map();
  const importedTrips = tripsToImport.map((trip) => {
    const importedTrip = { ...trip };
    if (usedIds.has(importedTrip.id)) importedTrip.id = createTravelKitId(usedIds);
    usedIds.add(importedTrip.id);
    importedIdByGuestId.set(trip.id, importedTrip.id);
    return importedTrip;
  });
  const nextStore = validateTravelKitStore({
    activeId: travelKitStore.activeId
      || importedIdByGuestId.get(guestStore.activeId)
      || null,
    trips: [...travelKitStore.trips, ...importedTrips]
  });
  if (importedTrips.length && !persistTravelKitStore(nextStore)) {
    throw new Error("Device trips could not be imported into this account on this device.");
  }
  const templateSlots = Math.max(0, 20 - accountTemplates.length);
  const templatesToImport = templateCandidates.slice(0, templateSlots).map((template) => ({
    id: createTravelKitId(),
    name: template.name,
    items: [...template.items]
  }));
  if (templatesToImport.length) {
    const mergedTemplates = validatePersonalPackingTemplates([...accountTemplates, ...templatesToImport]);
    if (!persistPersonalPackingTemplates(mergedTemplates)) {
      throw new Error("Packing templates could not be imported into this account on this device.");
    }
  }
  if (importedTrips.length) showTravelKit(nextStore.activeId);
  pendingTravelKitImportAccountId = null;
  const skippedCount = candidates.length - importedTrips.length;
  const skippedTemplateCount = templateCandidates.length - templatesToImport.length;
  const importSummary = [];
  if (importedTrips.length) importSummary.push(`${importedTrips.length} trip${importedTrips.length === 1 ? "" : "s"}`);
  if (templatesToImport.length) importSummary.push(`${templatesToImport.length} packing template${templatesToImport.length === 1 ? "" : "s"}`);
  const skippedSummary = [];
  if (skippedCount) skippedSummary.push(`${skippedCount} trip${skippedCount === 1 ? "" : "s"} stayed on this device because of the ${tripLimit}-trip account limit`);
  if (skippedTemplateCount) skippedSummary.push(`${skippedTemplateCount} template${skippedTemplateCount === 1 ? "" : "s"} stayed on this device because the account already has 20`);
  if (duplicateTemplateCount) skippedSummary.push(`${duplicateTemplateCount} same-name template${duplicateTemplateCount === 1 ? "" : "s"} were left unchanged in the account`);
  travelKitStatus.textContent = `Imported ${importSummary.join(" and ") || "no new items"} into this account.${skippedSummary.length ? ` ${skippedSummary.join("; ")}.` : " Device copies remain available when signed out."}`;
  return { imported: importedTrips.length, importedTemplates: templatesToImport.length, declined: false };
}

window.setHandyTravelKitAccountScope = setHandyTravelKitAccountScope;
window.prepareHandyTravelKitAccountScope = prepareHandyTravelKitAccountScope;
window.getHandyTravelKitStorageKeyForNotes = () => activeTravelKitStorageKey;
window.getHandyActiveTravelKitId = () => activeTravelKitId;

function setTravelKitLocalSavedStatus() {
  if (!travelKitCloudStatus) return;
  travelKitCloudStatus.textContent = "Saved on this device. Open Account to sync the signed-in account’s trips or download a backup.";
  travelKitCloudStatus.dataset.syncState = "device";
  delete travelKitCloudStatus.dataset.state;
}

function persistTravelKitStore(store) {
  try {
    localStorage.setItem(activeTravelKitStorageKey, JSON.stringify(store));
    travelKitStore = store;
    travelKitLoadError = "";
    if (typeof renderDashboardInsights === "function") renderDashboardInsights();
    setTravelKitLocalSavedStatus();
    window.dispatchEvent(new Event("handy:travel-kit-changed"));
    return true;
  } catch (error) {
    console.error("Could not save Travel Kits on this device.", error);
    travelKitStatus.textContent = "Could not save Travel Kits on this device.";
    return false;
  }
}

function loadSavedTravelKitStore(storageKey = activeTravelKitStorageKey) {
  try {
    const saved = localStorage.getItem(storageKey);
    if (!saved) return { activeId: null, trips: [] };
    const parsed = JSON.parse(saved);
    const store = validateTravelKitStore(parsed);
    if (!Array.isArray(parsed.trips)) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(store));
      } catch (error) {
        console.error("Could not migrate the saved Travel Kit.", error);
        travelKitLoadError = "Travel Kit loaded, but its updated format could not be saved.";
      }
    }
    return store;
  } catch (error) {
    console.error("Could not load saved Travel Kits.", error);
    travelKitLoadError = "Saved Travel Kits could not be loaded. Review the details and save again.";
    return { activeId: null, trips: [] };
  }
}

function selectTravelKit(id) {
  if (hasUnsavedTravelKitChanges() && !window.confirm("Discard your unsaved Travel Kit changes?")) {
    travelKitSelector.value = activeTravelKitId || "";
    return;
  }
  clearTravelKitDraftForCurrentTrip();
  if (id) {
    const store = { ...travelKitStore, activeId: id };
    if (!persistTravelKitStore(store)) {
      travelKitSelector.value = activeTravelKitId || "";
      return;
    }
  }
  showTravelKit(id || null);
}

function createTravelKitId(existingIds = new Set(travelKitStore.trips.map((trip) => trip.id))) {
  let id;
  do {
    id = globalThis.crypto?.randomUUID?.()
      || `trip-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  } while (existingIds.has(id));
  return id;
}

function getTravelQrText(kit) {
  return [
    kit.name,
    getTravelKitDestinationLabel(kit),
    `Local time zone: ${kit.timeZone}`,
    `Currency: ${kit.homeCurrency} to ${kit.destinationCurrency}`,
    kit.qrNote
  ].filter(Boolean).join("\n");
}

function createSharedTripPayload(kit) {
  const checklistDone = (kit.checklist || []).filter((item) => item.done).length;
  const checklistTotal = (kit.checklist || []).length;
  const spent = (kit.budget?.expenses || []).reduce((sum, expense) => sum + expense.amount, 0);
  return {
    v: 1,
    capturedAt: new Date().toISOString(),
    n: kit.name,
    d: getTravelKitDestinationLabel(kit),
    h: kit.homeCurrency,
    c: kit.destinationCurrency,
    z: kit.timeZone,
    s: kit.startDate || "",
    e: kit.endDate || "",
    q: kit.qrNote,
    cl: [checklistDone, checklistTotal],
    b: {
      limit: kit.budget?.limit || 0,
      currency: kit.budget?.currency || kit.homeCurrency,
      spent
    },
    i: (kit.itinerary || [])
      .slice()
      .sort((a, b) => a.dateTime.localeCompare(b.dateTime))
      .slice(0, 10)
      .map((event) => ({
        title: event.title,
        dateTime: event.dateTime,
        location: event.location
      }))
  };
}

function encodeSharedTrip(kit) {
  const bytes = new TextEncoder().encode(JSON.stringify(createSharedTripPayload(kit)));
  let binary = "";
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function validateSharedTripPayload(payload) {
  if (
    !payload
    || payload.v !== 1
    || (payload.capturedAt !== undefined
      && (typeof payload.capturedAt !== "string" || !Number.isFinite(Date.parse(payload.capturedAt))))
    || typeof payload.n !== "string"
    || typeof payload.d !== "string"
    || typeof payload.z !== "string"
    || typeof payload.h !== "string"
    || typeof payload.c !== "string"
    || typeof payload.q !== "string"
    || !Array.isArray(payload.cl)
    || payload.cl.length !== 2
  ) throw new Error("Shared trip format is invalid.");
  if (payload.n.length > 50 || payload.d.length > 80) throw new Error("Shared trip is invalid.");
  if (payload.q.length > 500) throw new Error("Shared trip note is invalid.");
  payload.s = typeof payload.s === "string" ? payload.s : "";
  payload.e = typeof payload.e === "string" ? payload.e : "";
  if (
    (payload.s && !/^\d{4}-\d{2}-\d{2}$/.test(payload.s))
    || (payload.e && !/^\d{4}-\d{2}-\d{2}$/.test(payload.e))
    || (payload.s && payload.e && payload.e < payload.s)
  ) throw new Error("Shared trip dates are invalid.");
  if (
    payload.cl.some((count) => !Number.isInteger(count) || count < 0)
    || payload.cl[0] > payload.cl[1]
  ) throw new Error("Shared trip checklist is invalid.");
  if (
    !payload.b
    || typeof payload.b.currency !== "string"
    || !Number.isFinite(payload.b.limit)
    || payload.b.limit < 0
    || !Number.isFinite(payload.b.spent)
    || payload.b.spent < 0
  ) throw new Error("Shared trip budget is invalid.");
  if (!Array.isArray(payload.i) || payload.i.length > 10) throw new Error("Shared trip timeline is invalid.");
  payload.i.forEach((event) => {
    if (
      typeof event.title !== "string"
      || typeof event.dateTime !== "string"
      || typeof event.location !== "string"
      || event.title.length > 80
      || event.location.length > 100
      || Number.isNaN(new Date(event.dateTime).getTime())
    ) throw new Error("Shared trip timeline is invalid.");
  });
  return payload;
}

function decodeSharedTrip(encoded) {
  if (!encoded || encoded.length > 12000) throw new Error("Shared trip is too large or invalid.");
  const normalized = encoded.replace(/-/g, "+").replace(/_/g, "/");
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(normalized)) throw new Error("Shared trip encoding is invalid.");
  const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  return validateSharedTripPayload(JSON.parse(new TextDecoder().decode(bytes)));
}

function getSharedTripUrl(kit) {
  const url = new URL(window.location.origin);
  url.pathname = "/";
  url.searchParams.set("trip", encodeSharedTrip(kit));
  return url.toString();
}

function createArrivalCardPayload(kit) {
  const nextEvent = (kit.itinerary || [])
    .filter((event) => new Date(event.dateTime).getTime() >= Date.now())
    .sort((left, right) => left.dateTime.localeCompare(right.dateTime))[0];
  return {
    v: 1,
    capturedAt: new Date().toISOString(),
    n: kit.name,
    d: getTravelKitDestinationLabel(kit),
    z: kit.timeZone,
    s: kit.startDate || "",
    e: kit.endDate || "",
    q: kit.qrNote?.trim() || "",
    a: nextEvent ? {
      title: nextEvent.title,
      dateTime: nextEvent.dateTime,
      location: nextEvent.location || ""
    } : null
  };
}

function encodeArrivalCard(payload) {
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  let binary = "";
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function decodeArrivalCard(encoded) {
  if (!encoded || encoded.length > 5000 || !/^[A-Za-z0-9_-]+$/.test(encoded)) {
    throw new Error("Arrival card link is invalid.");
  }
  const normalized = encoded.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  const payload = JSON.parse(new TextDecoder().decode(bytes));
  if (
    !payload
    || payload.v !== 1
    || (payload.capturedAt !== undefined
      && (typeof payload.capturedAt !== "string" || !Number.isFinite(Date.parse(payload.capturedAt))))
    || typeof payload.n !== "string"
    || payload.n.length > 50
    || typeof payload.d !== "string"
    || payload.d.length > 80
    || typeof payload.z !== "string"
    || typeof payload.q !== "string"
    || payload.q.length > 500
    || typeof payload.s !== "string"
    || typeof payload.e !== "string"
    || (payload.s && !/^\d{4}-\d{2}-\d{2}$/.test(payload.s))
    || (payload.e && !/^\d{4}-\d{2}-\d{2}$/.test(payload.e))
    || (payload.s && payload.e && payload.e < payload.s)
    || !(payload.a === null || (
      payload.a
      && typeof payload.a.title === "string"
      && payload.a.title.length <= 80
      && typeof payload.a.dateTime === "string"
      && !Number.isNaN(new Date(payload.a.dateTime).getTime())
      && typeof payload.a.location === "string"
      && payload.a.location.length <= 100
    ))
  ) throw new Error("Arrival card data is invalid.");
  new Intl.DateTimeFormat(undefined, { timeZone: payload.z });
  return payload;
}

function getArrivalCardUrl(kit) {
  const url = new URL("/", window.location.origin);
  url.searchParams.set("arrival", encodeArrivalCard(createArrivalCardPayload(kit)));
  return url.toString();
}

async function copyText(text) {
  if (!navigator.clipboard?.writeText) throw new Error("Clipboard access is unavailable.");
  await navigator.clipboard.writeText(text);
}

async function shareActiveTrip({ arrivalCard = false } = {}) {
  const kit = getActiveTravelKit();
  if (!kit || !travelKitFormMatchesSaved()) return;
  const arrivalPayload = arrivalCard ? createArrivalCardPayload(kit) : null;
  const url = arrivalCard ? getArrivalCardUrl(kit) : getSharedTripUrl(kit);
  const nextEvent = arrivalPayload?.a || createSharedTripPayload(kit).i
    .find((event) => new Date(event.dateTime).getTime() >= Date.now());
  const arrivalDetails = nextEvent
    ? [formatItineraryDateTime(nextEvent.dateTime), nextEvent.location].filter(Boolean).join(" · ")
    : "No upcoming event planned";
  const shareData = {
    title: arrivalCard ? `Arrival card · ${kit.name}` : `Handy · ${kit.name}`,
    text: arrivalCard
      ? `Arrival card for ${getTravelKitDestinationLabel(kit)}: ${nextEvent?.title || arrivalDetails}${nextEvent ? ` — ${arrivalDetails}` : ""}${kit.qrNote?.trim() ? ` · Note: ${kit.qrNote.trim()}` : ""}`
      : `Trip summary for ${getTravelKitDestinationLabel(kit)}`,
    url
  };
  if (typeof navigator.share === "function") {
    try {
      await navigator.share(shareData);
      travelShareStatus.textContent = "Trip summary shared.";
      return;
    } catch (error) {
      if (error.name === "AbortError") return;
      console.error("Could not share the Travel Kit.", error);
    }
  }
  try {
    await copyText(url);
    travelShareStatus.textContent = "Trip summary link copied.";
  } catch (error) {
    console.error("Could not copy the shared Travel Kit.", error);
    travelShareStatus.textContent = "Could not copy the link.";
  }
}

async function copyActiveTripLink() {
  const kit = getActiveTravelKit();
  if (!kit || !travelKitFormMatchesSaved()) return;
  try {
    await copyText(getSharedTripUrl(kit));
    travelShareStatus.textContent = "Trip summary link copied.";
  } catch (error) {
    console.error("Could not copy the shared Travel Kit.", error);
    travelShareStatus.textContent = "Could not copy the link.";
  }
}

async function createActiveTripQr() {
  const kit = getActiveTravelKit();
  if (!kit || !travelKitFormMatchesSaved()) return;
  await openLinkedTool("qr", "create", { qrText: getSharedTripUrl(kit) });
  travelShareStatus.textContent = "Share QR opened.";
}

async function shareTravelEventUpdate(event, button) {
  const kit = getActiveTravelKit();
  if (!kit || !travelKitFormMatchesSaved()) return;
  const originalLabel = button.textContent;
  button.disabled = true;
  button.textContent = "Updating…";
  travelItineraryStatus.textContent = "Updating the shared trip with the latest itinerary…";
  try {
    await loadScript("account.js");
    await loadScript("trip-sharing-itinerary.js");
    if (typeof window.upsertHandySharedTripLink !== "function"
      || typeof window.createHandySecureTripState !== "function") {
      throw new Error("Trip-link sharing is unavailable right now.");
    }
    const includeNotes = shareActivityNotes.checked;
    const sharedState = window.createHandySecureTripState(
      createSharedTripPayload(kit),
      kit.id,
      includeNotes
    );
    const expiration = secureTripExpiry.value === "never" ? null : Number(secureTripExpiry.value);
    const shareResult = await window.upsertHandySharedTripLink(
      kit.id,
      kit.name,
      sharedState,
      expiration
    );
    const eventDetails = [
      formatItineraryDateTime(event.dateTime),
      event.location
    ].filter(Boolean).join(" · ");
    const updateText = `Trip update: ${event.title}${eventDetails ? ` — ${eventDetails}` : ""}. Open the trip link for the latest itinerary.`;
    const shareData = {
      title: `Trip update · ${kit.name}`,
      text: updateText,
      url: shareResult.url
    };
    if (typeof navigator.share === "function") {
      try {
        await navigator.share(shareData);
        travelItineraryStatus.textContent = shareResult.updatedExisting
          ? "Trip link updated and shared. Anyone reopening the existing link will see the latest itinerary."
          : "A new trip link was created and shared. Send this link to your trip group; older summary links are snapshots.";
        return;
      } catch (error) {
        if (error.name === "AbortError") {
          travelItineraryStatus.textContent = shareResult.updatedExisting
            ? "Trip link updated. Sharing was canceled; people using that same link will see the latest itinerary."
            : "Trip link created. Sharing was canceled; copy the link from Share Trip to send it.";
          return;
        }
        console.error("Could not open the trip update share sheet.", error);
      }
    }
    try {
      await copyText(shareResult.url);
      travelItineraryStatus.textContent = shareResult.updatedExisting
        ? "Trip link updated and copied. Send it to your group; reopening this link shows the latest itinerary."
        : "A new trip link was created and copied. Send it to your group; older summary links are snapshots.";
    } catch (error) {
      console.error("Could not copy the updated trip link.", error);
      window.prompt("Copy the updated trip link:", shareResult.url);
      travelItineraryStatus.textContent = "Trip link updated. Copy it from the dialog and send it to your group.";
    }
  } catch (error) {
    console.error("Could not update and share the trip link.", error);
    travelItineraryStatus.textContent = error.message || "Could not update the shared trip link.";
  } finally {
    button.disabled = !travelKitFormMatchesSaved();
    button.textContent = originalLabel;
  }
}

function getSecureLinkErrorMessage(error) {
  const message = error?.message || "Could not manage the revocable trip link.";
  if (/handy_shared_trips|source_trip_id|expires_at|schema cache|does not exist/i.test(message)) {
    return `Revocable trip sharing setup is incomplete. Run the latest Supabase migration 001. Details: ${message}`;
  }
  return message;
}

function appendPreviewNote(parent, title, text) {
  if (!text) return;
  const item = document.createElement("div");
  item.className = "travel-share-preview-note";
  const heading = document.createElement("strong");
  heading.textContent = title;
  const note = document.createElement("p");
  note.textContent = text;
  item.append(heading, note);
  parent.append(item);
}

async function previewActiveTripShare({ arrivalCard = false } = {}) {
  const kit = getActiveTravelKit();
  if (!kit || !travelKitFormMatchesSaved() || !travelSharePreview) return;
  const payload = createSharedTripPayload(kit);
  const setPreviewText = (selector, value) => {
    const element = travelSharePreview.querySelector(selector);
    if (element) element.textContent = value;
  };
  const sharedDates = payload.s && payload.e
    ? `${formatTripDate(payload.s)} – ${formatTripDate(payload.e)}`
    : payload.s
      ? `Starts ${formatTripDate(payload.s)}`
      : payload.e
        ? `Ends ${formatTripDate(payload.e)}`
        : "Not set";
  const spent = payload.b.spent;
  const arrivalPayload = arrivalCard ? createArrivalCardPayload(kit) : null;
  setPreviewText("#tripPreviewName", payload.n);
  setPreviewText("#tripPreviewDestination", payload.d);
  setPreviewText("#tripPreviewDates", sharedDates);
  setPreviewText("#tripPreviewTimeZone", payload.z);
  setPreviewText("#tripPreviewCurrencies", `${payload.h} to ${payload.c}`);
  setPreviewText("#tripPreviewChecklist", `${payload.cl[0]} of ${payload.cl[1]} complete`);
  setPreviewText(
    "#tripPreviewBudget",
    `${formatBudgetAmount(spent, payload.b.currency)} spent · ${formatBudgetAmount(payload.b.limit - spent, payload.b.currency)} remaining`
  );

  const arrivalNextEvent = arrivalPayload?.a
    || payload.i.find((event) => new Date(event.dateTime).getTime() >= Date.now());
  const arrivalTimeZone = arrivalPayload?.z || payload.z;
  let destinationTime = "Local time unavailable";
  try {
    destinationTime = new Intl.DateTimeFormat(undefined, {
      weekday: "short",
      hour: "numeric",
      minute: "2-digit",
      timeZone: arrivalTimeZone
    }).format(new Date());
  } catch (error) {
    console.warn("Could not format the destination time for the share preview.", error);
  }
  setPreviewText("#tripPreviewArrivalDestination", arrivalPayload?.d || payload.d);
  setPreviewText("#tripPreviewArrivalTime", `${destinationTime} · ${arrivalTimeZone}`);
  setPreviewText("#tripPreviewArrivalEvent", arrivalNextEvent?.title || "No upcoming event planned");
  setPreviewText(
    "#tripPreviewArrivalDetails",
    arrivalNextEvent
      ? formatItineraryDateTime(arrivalNextEvent.dateTime)
      : "Add a flight, check-in, or activity to your timeline."
  );
  const arrivalLocationRow = travelSharePreview.querySelector("#tripPreviewArrivalLocationRow");
  arrivalLocationRow.hidden = !arrivalNextEvent?.location;
  setPreviewText("#tripPreviewArrivalLocation", arrivalNextEvent?.location || "");
  const arrivalNoteRow = travelSharePreview.querySelector("#tripPreviewArrivalNoteRow");
  arrivalNoteRow.hidden = !payload.q;
  setPreviewText("#tripPreviewArrivalNote", arrivalPayload?.q || payload.q || "");
  setPreviewText(
    "#tripPreviewArrivalPrivacy",
    arrivalCard
      ? "This read-only snapshot includes the trip name, destination, dates, timezone, next event, and trip note shown above. Packing, budget details, and private day/activity notes are not included. The link does not expire or support revocation. Viewers can prepare a reply with their device share sheet; nothing is sent automatically."
      : "This snapshot link includes the trip note shown above. Private day and activity notes are excluded; use the revocable-link controls and explicitly opt in if you want to share those."
  );
  travelSharePreview.querySelector("#travelSharePreviewTitle").textContent = arrivalCard
    ? "Preview your arrival card"
    : "What people can see";
  travelSharePreview.querySelector("#travelSharePreviewIntro").textContent = arrivalCard
    ? "Review the destination, next event, and trip note before sharing. Nothing is sent until you choose Share arrival card."
    : "Review these details before sharing. Anyone who receives the link can view its contents.";
  travelSharePreview.classList.toggle("arrival-card-only", arrivalCard);
  shareArrivalCardFromPreview.hidden = !arrivalCard;

  const timeline = travelSharePreview.querySelector("#tripPreviewTimeline");
  timeline.replaceChildren();
  if (payload.i.length) {
    payload.i.forEach((event) => {
      const item = document.createElement("li");
      item.textContent = `${formatItineraryDateTime(event.dateTime)} — ${event.title}${event.location ? ` · ${event.location}` : ""}`;
      timeline.append(item);
    });
  } else {
    const empty = document.createElement("li");
    empty.textContent = "No timeline events";
    timeline.append(empty);
  }

  const qrNoteSection = travelSharePreview.querySelector("#tripPreviewQrNoteSection");
  qrNoteSection.hidden = !payload.q;
  setPreviewText("#tripPreviewQrNote", payload.q || "");
  let expiryText;
  if (secureTripExpiry.value === "never") {
    let premiumStatus = null;
    try {
      if (typeof window.isHandyPremium === "function") premiumStatus = window.isHandyPremium();
    } catch (error) {
      console.warn("Could not verify Premium status for the share preview.", error);
    }
    expiryText = premiumStatus === true
      ? "Revocable link: never expires, and you can revoke it while signed in."
      : premiumStatus === false
        ? "Revocable link: Free accounts expire after 7 days; Premium accounts can choose never. You can revoke it while signed in."
        : "Revocable link: Never expiry is Premium-only; free accounts expire after 7 days. You can revoke it while signed in.";
  } else {
    expiryText = `Revocable link: expires after ${secureTripExpiry.selectedOptions[0]?.textContent || "7 days"}, unless revoked earlier.`;
  }
  setPreviewText(
    "#tripPreviewExpiry",
    arrivalCard
      ? "Arrival-card link: read-only snapshot. It does not expire and cannot be revoked."
      : `Summary link: does not expire and cannot be revoked. ${expiryText}`
  );
  const notesIncluded = shareActivityNotes.checked;
  setPreviewText(
    "#tripPreviewNotesPolicy",
    arrivalCard
      ? "Private day and activity notes are not part of the arrival-card snapshot. Use a revocable trip link and explicitly opt in if you want to share them."
      : notesIncluded
      ? "Day and activity notes will be included in the revocable link only. They are not included in the standard summary link."
      : "Day and activity notes are excluded from both links. The trip note above, if present, is included in the standard summary link."
  );

  const daysList = travelSharePreview.querySelector("#tripPreviewDays");
  travelSharePreview.querySelector("#tripPreviewTimelineSection").hidden = arrivalCard;
  travelSharePreview.querySelector("#tripPreviewQrNoteSection").hidden = arrivalCard || !payload.q;
  travelSharePreview.querySelector(".travel-share-preview-fields").hidden = arrivalCard;
  const daysSection = daysList.closest(".travel-share-preview-section");
  daysSection.hidden = arrivalCard;
  daysList.replaceChildren();
  if (!arrivalCard) {
    try {
      await loadScript("trip-sharing-itinerary.js");
      const days = window.createHandySecureTripState(payload, kit.id, notesIncluded).days;
      if (!days.length) {
        const empty = document.createElement("li");
        empty.textContent = "No itinerary days saved.";
        daysList.append(empty);
      }
      days.forEach((day) => {
        const dayItem = document.createElement("li");
        const dayTitle = document.createElement("strong");
        dayTitle.textContent = day.date ? `${day.title} · ${formatTripDate(day.date)}` : day.title;
        dayItem.append(dayTitle);
        appendPreviewNote(dayItem, "Day note", day.notes);
        if (day.items.length) {
          const activities = document.createElement("ul");
          day.items.forEach((activity) => {
            const activityItem = document.createElement("li");
            const activityTitle = document.createElement("strong");
            activityTitle.textContent = [activity.time, activity.title].filter(Boolean).join(" · ");
            activityItem.append(activityTitle);
            if (activity.location) {
              const location = document.createElement("p");
              location.textContent = `Location: ${activity.location}`;
              activityItem.append(location);
            }
            appendPreviewNote(activityItem, "Activity note", activity.notes);
            activities.append(activityItem);
          });
          dayItem.append(activities);
        }
        daysList.append(dayItem);
      });
    } catch (error) {
      console.error("Could not prepare trip sharing preview.", error);
      const unavailable = document.createElement("li");
      unavailable.textContent = "Could not load the itinerary preview. No link has been created.";
      daysList.append(unavailable);
    }
  }

  travelSharePreview.showModal();
}

async function createSecureTripLink() {
  const kit = getActiveTravelKit();
  if (!kit || !travelKitFormMatchesSaved()) return;
  createSecureTripLinkButton.disabled = true;
  travelShareStatus.textContent = "Creating revocable trip link…";
  try {
    await loadScript("account.js");
    await loadScript("trip-sharing-itinerary.js");
    if (typeof window.createHandySharedTripLink !== "function") {
      throw new Error("Account sharing is unavailable.");
    }
    if (typeof window.createHandySecureTripState !== "function") {
      throw new Error("Itinerary sharing is unavailable.");
    }
    const expiry = secureTripExpiry.value === "never" ? null : Number(secureTripExpiry.value);
    const includeNotes = shareActivityNotes.checked;
    const sharedState = window.createHandySecureTripState(
      createSharedTripPayload(kit),
      kit.id,
      includeNotes
    );
    const url = await window.createHandySharedTripLink(
      kit.id,
      kit.name,
      sharedState,
      expiry
    );
    shareActivityNotes.checked = false;
    secureTripLinkUrl.value = url;
    secureTripLinkRow.hidden = false;
    secureTripLinkRow.scrollIntoView({ behavior: "smooth", block: "nearest" });
    secureTripLinkUrl.focus({ preventScroll: true });
    secureTripLinkUrl.select();
    try {
      await copyText(url);
      travelShareStatus.textContent = includeNotes
        ? "Revocable trip link created and copied with itinerary notes."
        : "Revocable trip link created and copied; itinerary notes are excluded.";
    } catch (clipboardError) {
      console.error("Could not copy the revocable trip link.", clipboardError);
      window.prompt("Copy your revocable trip link:", url);
      travelShareStatus.textContent = "Revocable trip link created. Copy it from the dialog.";
    }
  } catch (error) {
    console.error("Could not create the revocable trip link.", error);
    travelShareStatus.textContent = getSecureLinkErrorMessage(error);
  } finally {
    updateTravelKitActions();
  }
}

async function revokeSecureTripLink() {
  const kit = getActiveTravelKit();
  if (!kit || !travelKitFormMatchesSaved()) return;
  revokeSecureTripLinkButton.disabled = true;
  travelShareStatus.textContent = "Revoking trip link…";
  try {
    await loadScript("account.js");
    if (typeof window.revokeHandySharedTripLink !== "function") {
      throw new Error("Account sharing is unavailable.");
    }
    const revoked = await window.revokeHandySharedTripLink(kit.id);
    if (revoked) {
      clearSecureTripLink();
      travelShareStatus.textContent = "Revocable trip link revoked.";
    } else {
      travelShareStatus.textContent = "No active revocable link was found for this trip.";
    }
  } catch (error) {
    console.error("Could not revoke the revocable trip link.", error);
    travelShareStatus.textContent = getSecureLinkErrorMessage(error);
  } finally {
    updateTravelKitActions();
  }
}

async function copySecureTripLink() {
  if (!secureTripLinkUrl.value) return;
  try {
    await copyText(secureTripLinkUrl.value);
    travelShareStatus.textContent = "Revocable trip link copied.";
  } catch (error) {
    console.error("Could not copy the revocable trip link.", error);
    travelShareStatus.textContent = "Could not copy the link. Select and copy it from the field.";
    secureTripLinkUrl.focus();
    secureTripLinkUrl.select();
  }
}

async function printActiveTrip() {
  const kit = getActiveTravelKit();
  if (!kit || !travelKitFormMatchesSaved()) return;
  let days;
  try {
    days = window.getTripItineraryDays(kit.id);
    await loadScript("trip-print.js");
  } catch (error) {
    console.error("Could not prepare the printable trip summary.", error);
    travelShareStatus.textContent = "Could not prepare the printable trip summary.";
    return;
  }
  if (typeof window.renderHandyTripPrintSummary !== "function") {
    travelShareStatus.textContent = "The printable trip summary is unavailable.";
    return;
  }
  window.renderHandyTripPrintSummary(kit, days, printTripNotes.checked, {
    budget: formatBudgetAmount,
    date: formatTripDate,
    dateTime: formatItineraryDateTime
  });
  travelShareStatus.textContent = "Opening printable trip summary.";
  window.print();
}

function formatSharedBudget(payload) {
  const budget = payload.b;
  if (!budget || !budget.currency) return "Not set";
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: budget.currency,
    maximumFractionDigits: 2
  }).format(Number.isFinite(budget.limit - budget.spent) ? budget.limit - budget.spent : 0);
}

function makeSharedArrivalOfflineRecord(
  payload,
  updatedAt = null,
  savedAt = new Date().toISOString(),
  sourceUrl = window.location.href
) {
  const arrival = payload.a || (payload.i || [])
    .filter((event) => new Date(event.dateTime).getTime() >= Date.now())
    .sort((left, right) => left.dateTime.localeCompare(right.dateTime))[0] || null;
  const card = decodeArrivalCard(encodeArrivalCard({
    v: 1,
    capturedAt: payload.capturedAt || updatedAt || new Date().toISOString(),
    n: payload.n,
    d: payload.d,
    z: payload.z,
    s: payload.s || "",
    e: payload.e || "",
    q: payload.q || "",
    a: arrival ? {
      title: arrival.title,
      dateTime: arrival.dateTime,
      location: arrival.location || ""
    } : null
  }));
  return { version: 1, payload: card, updatedAt, savedAt, sourceUrl };
}

function readSavedArrivalOfflineRecord() {
  try {
    const record = JSON.parse(localStorage.getItem(savedArrivalCardStorageKey) || "null");
    if (
      !record
      || record.version !== 1
      || typeof record.savedAt !== "string"
      || !Number.isFinite(Date.parse(record.savedAt))
    ) return null;
    const payload = decodeArrivalCard(encodeArrivalCard(record.payload));
    const updatedAt = typeof record.updatedAt === "string" && Number.isFinite(Date.parse(record.updatedAt))
      ? record.updatedAt
      : null;
    const localEdits = record.localEdits
      && typeof record.localEdits.location === "string"
      && record.localEdits.location.length <= 100
      && typeof record.localEdits.note === "string"
      && record.localEdits.note.length <= 500
      ? { location: record.localEdits.location, note: record.localEdits.note }
      : null;
    let sourceUrl = null;
    try {
      const parsedSource = new URL(record.sourceUrl, window.location.origin);
      if (
        parsedSource.origin === window.location.origin
        && ["arrival", "trip", "share"].some((key) => parsedSource.searchParams.has(key))
      ) sourceUrl = parsedSource.toString();
    } catch (error) {
      console.warn("Saved arrival card source link is invalid.", error);
    }
    return {
      ...record,
      payload,
      updatedAt,
      sourceUrl,
      localEdits,
      omitTripNote: record.omitTripNote === true
    };
  } catch (error) {
    console.warn("Could not read the saved offline arrival card.", error);
    return null;
  }
}

async function refreshArrivalOfflineReadiness() {
  const savedArrival = Boolean(readSavedArrivalOfflineRecord());
  let shellReady = false;
  try {
    if ("serviceWorker" in navigator && "caches" in window) {
      const registration = await navigator.serviceWorker.getRegistration();
      const cacheNames = (await caches.keys()).filter((name) => name.startsWith("handy-"));
      for (const cacheName of cacheNames) {
        const cache = await caches.open(cacheName);
        const shell = await cache.match(new URL("/", window.location.origin).toString())
          || await cache.match("/");
        if (!registration?.active || !shell) continue;
        const shellHtml = await shell.text();
        const requiredAssets = [...shellHtml.matchAll(/(?:src|href)="([^"]+\.(?:css|js)(?:\?[^"]*)?)"/g)]
          .map(([, asset]) => new URL(asset, window.location.origin))
          .filter((url) => url.origin === window.location.origin)
          .map((url) => url.pathname);
        const cachedPaths = new Set((await cache.keys()).map((request) => new URL(request.url).pathname));
        const coreAssets = requiredAssets.length
          ? requiredAssets
          : ["/script.js", "/styles.css"];
        if (coreAssets.every((path) => cachedPaths.has(path))) {
          shellReady = true;
          break;
        }
      }
    }
  } catch (error) {
    console.warn("Could not check offline arrival-card readiness.", error);
  }

  let status;
  if (savedArrival && shellReady) {
    status = "Ready offline on this device. The saved card is available; check freshness before relying on it.";
  } else if (savedArrival && !shellReady) {
    status = "Arrival card saved, but the app shell is not confirmed offline-ready. Open Handy online once and check again.";
  } else if (!savedArrival && shellReady) {
    status = "Handy is cached for offline use. Save an arrival card while online to keep trip details on this device.";
  } else {
    status = "Not ready for offline arrival yet. Open Handy online to cache the app, then save an arrival card.";
  }
  if (savedArrivalOfflineReadiness) savedArrivalOfflineReadiness.textContent = status;
  if (sharedArrivalOfflineReadiness) sharedArrivalOfflineReadiness.textContent = status;
  return { savedArrival, shellReady, status };
}

function renderSavedArrivalCardShortcut() {
  if (!savedArrivalOfflineSummary) return;
  const saved = readSavedArrivalOfflineRecord();
  savedArrivalOfflineSummary.hidden = !saved;
  if (!saved) {
    void refreshArrivalOfflineReadiness();
    return;
  }
  const isLive = Boolean(saved.sourceUrl && new URL(saved.sourceUrl).searchParams.has("share"));
  savedArrivalOfflineTitle.textContent = `${saved.payload.n} · ${saved.payload.d}`;
  const savedTime = formatSharedTimestamp(saved.savedAt);
  const sourceTime = formatSharedTimestamp(saved.updatedAt || saved.payload.capturedAt);
  const sourceLabel = isLive
    ? `Saved on this device ${savedTime}. Live revocable source last updated ${sourceTime || "at an unknown time"}; you can check for changes when online.`
    : `Saved on this device ${savedTime}. Static snapshot from ${sourceTime || "an unknown time"}; it cannot check for owner changes.`;
  const noteStatus = saved.omitTripNote
    ? "Trip note excluded from this offline copy."
    : saved.payload.q
      ? "Trip note included in this offline copy."
      : "No trip note in the source card.";
  savedArrivalOfflineMeta.textContent = `${sourceLabel} ${noteStatus}${saved.localEdits ? " Local address/note edits are only on this device." : ""}`;
  void refreshArrivalOfflineReadiness();
}

function removeSavedArrivalOfflineCard() {
  const saved = readSavedArrivalOfflineRecord();
  if (!saved) {
    renderSavedArrivalCardShortcut();
    return;
  }
  if (!window.confirm(`Remove the saved offline card for “${saved.payload.n}”? This only removes this device’s copy; the shared link is unchanged.`)) return;
  try {
    localStorage.removeItem(savedArrivalCardStorageKey);
    renderSavedArrivalCardShortcut();
    if (currentSharedArrivalOfflineRecord) refreshArrivalOfflineControls();
    showToast("Saved offline arrival card removed.");
  } catch (error) {
    console.error("Could not remove the saved offline arrival card.", error);
  }
}

function arrivalCardPayloadsMatch(left, right, { ignoreNote = false } = {}) {
  if (!left || !right) return false;
  const fields = ignoreNote
    ? ["n", "d", "z", "s", "e", "a"]
    : ["n", "d", "z", "s", "e", "q", "a"];
  return fields.every((field) => JSON.stringify(left[field] ?? null) === JSON.stringify(right[field] ?? null));
}

function refreshArrivalOfflineControls() {
  if (!currentSharedArrivalOfflineRecord) return;
  const saved = readSavedArrivalOfflineRecord();
  const sameSavedTrip = Boolean(saved
    && saved.payload.n === currentSharedArrivalOfflineRecord.payload.n
    && saved.payload.d === currentSharedArrivalOfflineRecord.payload.d);
  const isSavedHere = arrivalCardPayloadsMatch(saved?.payload, currentSharedArrivalOfflineRecord.payload, {
    ignoreNote: Boolean(saved?.omitTripNote)
  });
  saveSharedArrivalOfflineButton.disabled = false;
  saveSharedArrivalOfflineButton.textContent = isSavedHere ? "Review & update offline copy" : "Save card offline";
  openSavedArrivalOfflineButton.hidden = !sameSavedTrip;
  const hasLiveSource = Boolean(saved?.sourceUrl && new URL(saved.sourceUrl).searchParams.has("share"));
  checkSavedArrivalUpdatesButton.hidden = !currentSharedArrivalOfflineRecord.isOfflineCopy || !hasLiveSource;
  replaceSavedArrivalOfflineButton.hidden = !pendingSavedArrivalUpdate;
  const offlineAccessNote = navigator.serviceWorker?.controller
    ? " You can reopen it from this device when offline."
    : " Offline opening needs Handy’s app shell cached; keep Handy installed and open it online once.";
  const savedNoteStatus = saved?.omitTripNote
    ? " Trip note excluded."
    : saved?.payload.q
      ? " Trip note included."
      : " No trip note in this card.";
  sharedArrivalOfflineStatus.textContent = isSavedHere
    ? hasLiveSource
      ? `Saved on this device ${formatSharedTimestamp(saved.savedAt)}.${savedNoteStatus} Check the live link before relying on this offline copy.${offlineAccessNote}`
      : `Saved snapshot from ${formatSharedTimestamp(saved.payload.capturedAt)}.${savedNoteStatus} This fixed link cannot check for newer owner changes.${offlineAccessNote}`
    : "Save a local copy for this device. Refresh from the live link before saving again to capture newer details.";
  renderSavedArrivalCardShortcut();
}

function openSavedArrivalCard() {
  if (!readSavedArrivalOfflineRecord()) return;
  const url = new URL("/", window.location.origin);
  url.searchParams.set("savedArrival", "1");
  window.location.assign(url.toString());
}

function updateSaveArrivalOfflinePreview() {
  if (!currentSharedArrivalOfflineRecord) return;
  const payload = currentSharedArrivalOfflineRecord.payload;
  const event = payload.a || (payload.i || []).find((item) => new Date(item.dateTime).getTime() >= Date.now());
  document.querySelector("#saveArrivalOfflineName").textContent = payload.n;
  document.querySelector("#saveArrivalOfflineDestination").textContent = payload.d;
  document.querySelector("#saveArrivalOfflineDates").textContent = formatArrivalCardDateRange(payload);
  let destinationTime = "Local time unavailable";
  try {
    destinationTime = new Intl.DateTimeFormat(undefined, {
      weekday: "short", hour: "numeric", minute: "2-digit", timeZone: payload.z
    }).format(new Date());
  } catch (error) {
    console.warn("Could not format destination time for the offline save preview.", error);
  }
  document.querySelector("#saveArrivalOfflineTime").textContent = `${destinationTime} · ${payload.z}`;
  document.querySelector("#saveArrivalOfflineEvent").textContent = event
    ? `${event.title} · ${formatItineraryDateTime(event.dateTime)}`
    : "No upcoming event planned";
  document.querySelector("#saveArrivalOfflineAddress").textContent = event?.location || "No address / location";
  const hasNote = Boolean(payload.q);
  includeArrivalTripNoteOffline.disabled = !hasNote;
  const saved = readSavedArrivalOfflineRecord();
  const sameSource = Boolean(saved?.sourceUrl
    && saved.sourceUrl === currentSharedArrivalOfflineRecord.sourceUrl);
  includeArrivalTripNoteOffline.checked = Boolean(hasNote && sameSource && !saved?.omitTripNote);
  saveArrivalOfflineNotePreviewSection.hidden = !includeArrivalTripNoteOffline.checked;
  saveArrivalOfflineNotePreview.textContent = includeArrivalTripNoteOffline.checked ? payload.q : "";
  const keepLocalEdits = saved
    && saved.payload.n === payload.n
    && saved.payload.d === payload.d
    && saved.localEdits;
  saveArrivalOfflinePrivacy.textContent = `This copy stays on this device and does not change the shared link. ${includeArrivalTripNoteOffline.checked ? "The trip note above will be stored." : "The trip note will be excluded."} Private day/activity notes, budget, and packing details are never stored in this arrival card.${keepLocalEdits ? " Existing device-only address/note edits will be kept." : ""}`;
  saveArrivalOfflinePreview.showModal();
}

function saveSharedArrivalOfflineCopy() {
  if (!currentSharedArrivalOfflineRecord) return;
  const currentPayload = currentSharedArrivalOfflineRecord.payload;
  const includeTripNote = includeArrivalTripNoteOffline.checked && Boolean(currentPayload.q);
  const priorRecord = readSavedArrivalOfflineRecord();
  const sameSource = Boolean(priorRecord?.sourceUrl
    && priorRecord.sourceUrl === currentSharedArrivalOfflineRecord.sourceUrl);
  const payload = { ...currentPayload, q: includeTripNote ? currentPayload.q : "" };
  const existing = priorRecord;
  const sameTrip = Boolean(existing
    && existing.payload.n === payload.n
    && existing.payload.d === payload.d);
  const sameCard = Boolean(existing && arrivalCardPayloadsMatch(existing.payload, payload));
  if (existing && !sameCard && !window.confirm(
    `Replace the saved offline card for “${existing.payload.n}” with “${payload.n}”?${sameTrip && existing.localEdits ? " Your device-only edits will be kept." : ""}`
  )) return;

  const record = {
    ...currentSharedArrivalOfflineRecord,
    payload,
    omitTripNote: Boolean(
      (currentPayload.q && !includeTripNote)
      || (!currentPayload.q && sameSource && existing?.omitTripNote)
    ),
    localEdits: sameTrip ? existing.localEdits || null : null,
    isOfflineCopy: Boolean(currentSharedArrivalOfflineRecord.isOfflineCopy),
    savedAt: new Date().toISOString()
  };
  try {
    localStorage.setItem(savedArrivalCardStorageKey, JSON.stringify(record));
    saveArrivalOfflinePreview.close();
    currentSharedArrivalOfflineRecord = record;
    refreshArrivalOfflineControls();
    renderSavedArrivalCardShortcut();
    showToast("Arrival card saved on this device.");
  } catch (error) {
    console.error("Could not save the arrival card offline.", error);
    saveArrivalOfflinePrivacy.textContent = "Could not save this card. Check available browser storage and try again.";
  }
}

async function checkSavedArrivalCardForUpdates() {
  const saved = readSavedArrivalOfflineRecord();
  document.querySelector("#sharedArrivalUpdateReview").hidden = true;
  pendingSavedArrivalUpdate = null;
  replaceSavedArrivalOfflineButton.hidden = true;
  if (!saved) {
    sharedArrivalOfflineStatus.textContent = "No saved offline arrival card was found.";
    return;
  }
  if (!navigator.onLine) {
    sharedArrivalOfflineStatus.textContent = "You’re offline. Your saved copy is unchanged; reconnect to check for owner updates.";
    return;
  }
  if (!saved.sourceUrl) {
    sharedArrivalOfflineStatus.textContent = "The original link is unavailable, so this copy cannot check for updates.";
    return;
  }
  const source = new URL(saved.sourceUrl);
  const shareToken = source.searchParams.get("share");
  if (!shareToken) {
    sharedArrivalOfflineStatus.textContent = "This is a fixed snapshot link, so it cannot check for newer owner changes. Ask the trip owner for a fresh link.";
    return;
  }
  if (!/^[A-Fa-f0-9]{32}$/.test(shareToken)) {
    sharedArrivalOfflineStatus.textContent = "The original live link is invalid. Your saved offline copy is unchanged.";
    return;
  }

  checkSavedArrivalUpdatesButton.disabled = true;
  checkSavedArrivalUpdatesButton.textContent = "Checking…";
  sharedArrivalOfflineStatus.textContent = "Checking the live trip link…";
  try {
    await loadScript("account.js");
    if (typeof window.getHandySharedTrip !== "function") {
      throw new Error("Live trip-link checking is unavailable right now.");
    }
    const live = await window.getHandySharedTrip(shareToken);
    if (!live?.state) {
      sharedArrivalOfflineStatus.textContent = "The live link has expired or was revoked. Your saved offline copy is unchanged.";
      return;
    }
    const freshPayload = validateSharedTripPayload(live.state);
    const freshRecord = makeSharedArrivalOfflineRecord(
      freshPayload,
      live.updated_at || null,
      new Date().toISOString(),
      saved.sourceUrl
    );
    if (arrivalCardPayloadsMatch(saved.payload, freshRecord.payload, {
      ignoreNote: Boolean(saved.omitTripNote)
    })) {
      pendingSavedArrivalUpdate = null;
      replaceSavedArrivalOfflineButton.hidden = true;
      const ownerUpdate = live.updated_at ? ` The owner last updated the trip ${formatSharedTimestamp(live.updated_at)}.` : "";
      sharedArrivalOfflineStatus.textContent = `Your offline card matches the live arrival details as of now.${ownerUpdate}`;
      return;
    }
    if (saved.omitTripNote) {
      freshRecord.hasTripNote = Boolean(freshRecord.payload.q);
      freshRecord.payload = { ...freshRecord.payload, q: "" };
      freshRecord.omitTripNote = true;
    }
    pendingSavedArrivalUpdate = freshRecord;
    renderArrivalCardUpdateComparison(saved, freshRecord);
    replaceSavedArrivalOfflineButton.hidden = false;
    sharedArrivalOfflineStatus.textContent = `New arrival details are available${live.updated_at ? ` (owner update: ${formatSharedTimestamp(live.updated_at)})` : ""}. Your offline copy has not changed; choose Update saved copy to replace it.`;
  } catch (error) {
    console.error("Could not check the saved arrival card for updates.", error);
    sharedArrivalOfflineStatus.textContent = error.message || "Could not check for updates. Your saved copy is unchanged.";
  } finally {
    checkSavedArrivalUpdatesButton.disabled = false;
    checkSavedArrivalUpdatesButton.textContent = "Check for updates";
  }
}

function replaceSavedArrivalCardWithLiveUpdate() {
  if (!pendingSavedArrivalUpdate) return;
  const current = readSavedArrivalOfflineRecord();
  const localEditMessage = current?.localEdits
    ? " Your device-only address and note edits will be kept."
    : "";
  if (!window.confirm(`Replace your saved offline arrival card with the newer live details?${localEditMessage}`)) return;
  const updated = {
    ...pendingSavedArrivalUpdate,
    localEdits: current?.localEdits || null,
    omitTripNote: Boolean(current?.omitTripNote || pendingSavedArrivalUpdate.omitTripNote),
    savedAt: new Date().toISOString()
  };
  try {
    localStorage.setItem(savedArrivalCardStorageKey, JSON.stringify(updated));
    pendingSavedArrivalUpdate = null;
    renderSharedArrivalOnly(updated.payload, {
      updatedAt: updated.updatedAt,
      offlineSavedAt: updated.savedAt,
      offlineRecord: updated
    });
    showToast("Saved arrival card updated.");
  } catch (error) {
    console.error("Could not replace the saved offline arrival card.", error);
    sharedArrivalOfflineStatus.textContent = "Could not update the offline copy. Your previous saved card is unchanged.";
  }
}

function openSavedArrivalCardEditor() {
  const saved = readSavedArrivalOfflineRecord();
  if (!saved) return;
  const nextEvent = saved.payload.a
    || (saved.payload.i || []).find((event) => new Date(event.dateTime).getTime() >= Date.now());
  savedArrivalAddressEdit.value = saved.localEdits?.location ?? nextEvent?.location ?? "";
  savedArrivalNoteEdit.value = saved.localEdits?.note ?? saved.payload.q ?? "";
  savedArrivalEditStatus.textContent = "Edits stay on this device and never change the owner’s shared link.";
  resetSavedArrivalEditsButton.hidden = !saved.localEdits;
  savedArrivalEditDialog.showModal();
  savedArrivalAddressEdit.focus({ preventScroll: true });
}

function saveSavedArrivalLocalEdits() {
  const saved = readSavedArrivalOfflineRecord();
  if (!saved) {
    savedArrivalEditStatus.textContent = "The saved offline card is no longer available.";
    return;
  }
  const localEdits = {
    location: savedArrivalAddressEdit.value.trim(),
    note: savedArrivalNoteEdit.value.trim()
  };
  if (localEdits.location.length > 100 || localEdits.note.length > 500) {
    savedArrivalEditStatus.textContent = "The address or note is too long.";
    return;
  }
  const originalLocation = saved.payload.a?.location || "";
  const originalNote = saved.payload.q || "";
  const hasChanges = localEdits.location !== originalLocation || localEdits.note !== originalNote;
  const updated = {
    ...saved,
    localEdits: hasChanges ? localEdits : null,
    savedAt: new Date().toISOString()
  };
  try {
    localStorage.setItem(savedArrivalCardStorageKey, JSON.stringify(updated));
    savedArrivalEditDialog.close();
    renderSharedArrivalOnly(updated.payload, {
      updatedAt: updated.updatedAt,
      offlineSavedAt: updated.savedAt,
      offlineRecord: updated
    });
    showToast("Offline card updated on this device only; the shared link is unchanged.");
  } catch (error) {
    console.error("Could not save local arrival-card edits.", error);
    savedArrivalEditStatus.textContent = "Could not save these edits to this device.";
  }
}

function resetSavedArrivalLocalEdits() {
  const saved = readSavedArrivalOfflineRecord();
  if (!saved?.localEdits) return;
  if (!window.confirm("Restore the address and trip note from the shared card?")) return;
  const updated = { ...saved, localEdits: null, savedAt: new Date().toISOString() };
  try {
    localStorage.setItem(savedArrivalCardStorageKey, JSON.stringify(updated));
    savedArrivalEditDialog.close();
    renderSharedArrivalOnly(updated.payload, {
      updatedAt: updated.updatedAt,
      offlineSavedAt: updated.savedAt,
      offlineRecord: updated
    });
    showToast("Shared arrival details restored on this device.");
  } catch (error) {
    console.error("Could not restore the shared arrival details.", error);
    savedArrivalEditStatus.textContent = "Could not restore the original details.";
  }
}

function renderSharedArrivalCard(payload, { updatedAt = null, offlineRecord = null } = {}) {
  currentSharedArrivalOfflineRecord = offlineRecord
    ? { ...offlineRecord, isOfflineCopy: true }
    : { ...makeSharedArrivalOfflineRecord(payload, updatedAt), isOfflineCopy: false };
  pendingSavedArrivalUpdate = null;
  document.querySelector("#sharedArrivalUpdateReview").hidden = true;
  const card = document.querySelector("#sharedArrivalCard");
  card.hidden = false;
  document.querySelector("#sharedArrivalReply").hidden = false;
  document.querySelector("#sharedArrivalDestination").textContent = payload.d;
  let destinationTime = "Local time unavailable";
  try {
    destinationTime = new Intl.DateTimeFormat(undefined, {
      weekday: "short",
      hour: "numeric",
      minute: "2-digit",
      timeZone: payload.z
    }).format(new Date());
  } catch (error) {
    console.warn("Could not format destination time in the shared arrival card.", error);
  }
  document.querySelector("#sharedArrivalTime").textContent = `${destinationTime} · ${payload.z}`;
  const nextEvent = payload.a
    ? {
      title: payload.a.title,
      dateTime: payload.a.dateTime,
      location: payload.a.location
    }
    : (payload.i || []).find((event) => new Date(event.dateTime).getTime() >= Date.now());
  document.querySelector("#sharedArrivalEvent").textContent = nextEvent?.title || "No upcoming event planned";
  document.querySelector("#sharedArrivalDetails").textContent = nextEvent
    ? formatItineraryDateTime(nextEvent.dateTime)
    : "No event details shared.";
  const localEdits = currentSharedArrivalOfflineRecord.localEdits;
  const hasLocalLocation = Boolean(localEdits && Object.prototype.hasOwnProperty.call(localEdits, "location"));
  const hasLocalNote = Boolean(localEdits && Object.prototype.hasOwnProperty.call(localEdits, "note"));
  const location = hasLocalLocation ? localEdits.location : nextEvent?.location || "";
  const note = hasLocalNote ? localEdits.note : payload.q || "";
  const locationRow = document.querySelector("#sharedArrivalLocationRow");
  locationRow.hidden = !location;
  document.querySelector("#sharedArrivalLocation").textContent = location;
  const noteRow = document.querySelector("#sharedArrivalNoteRow");
  noteRow.hidden = !note;
  document.querySelector("#sharedArrivalNote").textContent = note;
  editSavedArrivalCardButton.hidden = !currentSharedArrivalOfflineRecord.isOfflineCopy;
  document.querySelector("#sharedArrivalLocalEditStatus").hidden = !localEdits;
  const offlinePrivacyStatus = document.querySelector("#sharedArrivalOfflinePrivacyStatus");
  offlinePrivacyStatus.hidden = !currentSharedArrivalOfflineRecord.isOfflineCopy
    || !currentSharedArrivalOfflineRecord.omitTripNote;
  offlinePrivacyStatus.textContent = localEdits?.note
    ? "Owner’s trip note is excluded; the displayed note is your local-only edit."
    : "Trip note excluded from this offline copy.";
  const directions = document.querySelector("#sharedArrivalDirections");
  directions.hidden = !location;
  if (location) {
    const url = new URL("https://www.google.com/maps/search/");
    url.searchParams.set("api", "1");
    url.searchParams.set("query", location);
    directions.href = url.toString();
    directions.textContent = `Get directions to ${location}`;
  } else {
    directions.removeAttribute("href");
    directions.textContent = "Get directions";
  }
  refreshArrivalOfflineControls();
}

async function sendSharedArrivalReply(kind, button) {
  const tripName = document.querySelector("#sharedTripName").textContent;
  const destination = document.querySelector("#sharedArrivalDestination").textContent;
  const message = kind === "decline"
    ? `I can’t make it to ${tripName} (${destination}). Can we update the trip plan?`
    : `I noticed a detail in ${tripName} (${destination}) that may need changing. Can we check it together?`;
  const status = document.querySelector("#sharedArrivalReplyStatus");
  const originalLabel = button.textContent;
  button.disabled = true;
  status.textContent = "Preparing your reply…";
  try {
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: `Trip reply · ${tripName}`, text: message });
        status.textContent = "Share sheet closed. If you chose a contact, the reply was sent.";
        return;
      } catch (error) {
        if (error.name === "AbortError") {
          status.textContent = "Nothing was sent. You can try again or copy the reply.";
          return;
        }
        console.warn("The device share sheet is unavailable for this trip reply.", error);
      }
    }
    try {
      await copyText(message);
      status.textContent = "Reply copied. Paste it into a message to the trip owner.";
    } catch (error) {
      console.warn("Could not copy the trip reply.", error);
      window.prompt("Copy this reply and send it to the trip owner:", message);
      status.textContent = "Copy the reply from the dialog and send it to the trip owner.";
    }
  } finally {
    button.disabled = false;
    button.textContent = originalLabel;
  }
}

function formatSharedTimestamp(value) {
  const timestamp = new Date(value);
  return Number.isNaN(timestamp.getTime())
    ? ""
    : new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(timestamp);
}

function renderSharedTripFreshness({ updatedAt = null, capturedAt = null, offlineSavedAt = null } = {}) {
  const status = document.querySelector("#sharedTripFreshness");
  if (offlineSavedAt && formatSharedTimestamp(offlineSavedAt)) {
    const sourceTime = updatedAt || capturedAt;
    status.textContent = sourceTime && formatSharedTimestamp(sourceTime)
      ? `Offline copy saved ${formatSharedTimestamp(offlineSavedAt)}. Source details are from ${formatSharedTimestamp(sourceTime)}; later changes are not included.`
      : `Offline copy saved ${formatSharedTimestamp(offlineSavedAt)}. It may not include later changes.`;
    status.dataset.freshness = "offline-copy";
  } else if (updatedAt && formatSharedTimestamp(updatedAt)) {
    status.textContent = `Last updated by the trip owner: ${formatSharedTimestamp(updatedAt)}. Refresh this page to load newer changes.`;
    status.dataset.freshness = "live-link";
  } else if (capturedAt && formatSharedTimestamp(capturedAt)) {
    status.textContent = `Snapshot created ${formatSharedTimestamp(capturedAt)}. It will not update automatically.`;
    status.dataset.freshness = "snapshot";
  } else {
    status.textContent = "Snapshot link. Its creation time is unavailable, and it will not update automatically.";
    status.dataset.freshness = "unknown-snapshot";
  }
}

function formatArrivalCardDateRange(payload) {
  if (payload.s && payload.e) return `${formatTripDate(payload.s)} – ${formatTripDate(payload.e)}`;
  if (payload.s) return `Starts ${formatTripDate(payload.s)}`;
  if (payload.e) return `Ends ${formatTripDate(payload.e)}`;
  return "Not set";
}

function formatArrivalCardNextEvent(payload) {
  const event = payload.a;
  if (!event) return "No upcoming event";
  return `${event.title} · ${formatItineraryDateTime(event.dateTime)}`;
}

function renderArrivalCardUpdateComparison(saved, fresh) {
  const display = (value) => value?.trim() || "Not provided";
  const rows = [
    ["arrivalUpdateDestinationRow", "arrivalUpdateSavedDestination", "arrivalUpdateLiveDestination", saved.payload.d, fresh.payload.d],
    ["arrivalUpdateDatesRow", "arrivalUpdateSavedDates", "arrivalUpdateLiveDates", formatArrivalCardDateRange(saved.payload), formatArrivalCardDateRange(fresh.payload)],
    ["arrivalUpdateTimeZoneRow", "arrivalUpdateSavedTimeZone", "arrivalUpdateLiveTimeZone", saved.payload.z, fresh.payload.z],
    ["arrivalUpdateEventRow", "arrivalUpdateSavedEvent", "arrivalUpdateLiveEvent", formatArrivalCardNextEvent(saved.payload), formatArrivalCardNextEvent(fresh.payload)],
    ["arrivalUpdateAddressRow", "arrivalUpdateSavedAddress", "arrivalUpdateLiveAddress", saved.localEdits?.location ?? saved.payload.a?.location, fresh.payload.a?.location],
    [
      "arrivalUpdateNoteRow",
      "arrivalUpdateSavedNote",
      "arrivalUpdateLiveNote",
      saved.localEdits?.note ?? (saved.omitTripNote ? "Excluded from offline copy" : saved.payload.q),
      saved.omitTripNote
        ? saved.localEdits?.note ?? "Excluded from offline copy"
        : fresh.payload.q
    ]
  ];
  rows.forEach(([rowSelector, savedSelector, liveSelector, savedValue, liveValue]) => {
    const oldText = display(savedValue);
    const newText = display(liveValue);
    document.querySelector(`#${savedSelector}`).textContent = oldText;
    document.querySelector(`#${liveSelector}`).textContent = newText;
    document.querySelector(`#${rowSelector}`).dataset.changed = String(oldText !== newText);
  });
  document.querySelector("#arrivalUpdateLocalEditNotice").hidden = !saved.localEdits;
  document.querySelector("#sharedArrivalUpdateReview").hidden = false;
}

function renderSharedTrip(payload, { updatedAt = null } = {}) {
  const sharedTripView = document.querySelector("#sharedTripView");
  sharedTripView.dataset.mode = "summary";
  sharedTripView.querySelector(".shared-trip-card > .section-kicker").textContent = "READ-ONLY TRIP SUMMARY";
  document.querySelector("#sharedTripName").textContent = payload.n;
  document.querySelector("#sharedTripDestination").textContent = payload.d;
  const sharedDates =
    payload.s && payload.e
      ? `${formatTripDate(payload.s)} – ${formatTripDate(payload.e)}`
      : payload.s
        ? `Starts ${formatTripDate(payload.s)}`
        : payload.e
          ? `Ends ${formatTripDate(payload.e)}`
          : "Dates not set";
  document.querySelector("#sharedTripDates").textContent = sharedDates;
  renderSharedTripFreshness({ updatedAt, capturedAt: payload.capturedAt });
  renderSharedArrivalCard(payload, { updatedAt });
  document.querySelector("#sharedTripChecklist").textContent =
    `${payload.cl[0]} of ${payload.cl[1]} complete`;
  document.querySelector("#sharedTripBudget").textContent = formatSharedBudget(payload);
  document.querySelector("#sharedTripTimeZone").textContent = payload.z;
  const timeline = document.querySelector("#sharedTripTimeline");
  timeline.replaceChildren();
  if (!payload.i.length) {
    const empty = document.createElement("li");
    empty.textContent = "No timeline events shared.";
    timeline.append(empty);
  } else {
    payload.i.forEach((event) => {
      const item = document.createElement("li");
      item.textContent = `${formatItineraryDateTime(event.dateTime)} — ${event.title}${event.location ? ` · ${event.location}` : ""}`;
      timeline.append(item);
    });
  }
  if (typeof window.validateHandySharedTripItinerary === "function") {
    window.validateHandySharedTripItinerary(payload);
    window.renderHandySharedTripItinerary(payload);
  }
  document.querySelector("#sharedTripView").hidden = false;
  document.querySelector("#sharedTripView").scrollIntoView({ behavior: "smooth", block: "start" });
}

function renderSharedArrivalOnly(payload, { updatedAt = null, offlineSavedAt = null, offlineRecord = null } = {}) {
  const sharedTripView = document.querySelector("#sharedTripView");
  sharedTripView.dataset.mode = "arrival-only";
  sharedTripView.querySelector(".shared-trip-card > .section-kicker").textContent = "READ-ONLY ARRIVAL CARD";
  document.querySelector("#sharedTripName").textContent = payload.n;
  document.querySelector("#sharedTripDestination").textContent = payload.d;
  const sharedDates = payload.s && payload.e
    ? `${formatTripDate(payload.s)} – ${formatTripDate(payload.e)}`
    : payload.s
      ? `Starts ${formatTripDate(payload.s)}`
      : payload.e
        ? `Ends ${formatTripDate(payload.e)}`
        : "Dates not set";
  document.querySelector("#sharedTripDates").textContent = sharedDates;
  renderSharedTripFreshness({ updatedAt, capturedAt: payload.capturedAt, offlineSavedAt });
  renderSharedArrivalCard(payload, { updatedAt, offlineRecord });
  sharedTripView.hidden = false;
  sharedTripView.scrollIntoView({ behavior: "smooth", block: "start" });
}

function showSharedTripUnavailable(title, description) {
  document.querySelector("#sharedTripView").dataset.mode = "summary";
  document.querySelector("#sharedTripFreshness").textContent = "Trip details could not be loaded.";
  document.querySelector("#sharedTripFreshness").dataset.freshness = "unavailable";
  document.querySelector("#sharedTripName").textContent = title;
  document.querySelector("#sharedTripDestination").textContent = description;
  document.querySelector("#sharedArrivalCard").hidden = true;
  document.querySelector("#sharedArrivalReply").hidden = true;
  document.querySelector("#sharedTripChecklist").textContent = "Unavailable";
  document.querySelector("#sharedTripBudget").textContent = "Unavailable";
  document.querySelector("#sharedTripTimeZone").textContent = "Unavailable";
  document.querySelector("#sharedTripTimeline").replaceChildren();
  if (typeof window.renderHandySharedTripItinerary === "function") {
    window.renderHandySharedTripItinerary({ days: [] });
  }
  document.querySelector("#sharedTripView").hidden = false;
  document.querySelector("#sharedTripView").scrollIntoView({ behavior: "smooth", block: "start" });
}

async function openSharedTripFromLocation() {
  const currentUrl = new URL(window.location.href);
  if (currentUrl.searchParams.get("savedArrival") === "1") {
    const saved = readSavedArrivalOfflineRecord();
    if (!saved) {
      showSharedTripUnavailable("No saved arrival card", "Save an arrival card while online before opening it offline.");
      return;
    }
    renderSharedArrivalOnly(saved.payload, {
      updatedAt: saved.updatedAt,
      offlineSavedAt: saved.savedAt,
      offlineRecord: saved
    });
    return;
  }
  const arrivalCard = currentUrl.searchParams.get("arrival");
  if (arrivalCard) {
    try {
      renderSharedArrivalOnly(decodeArrivalCard(arrivalCard));
    } catch (error) {
      console.error("Could not read the shared arrival card.", error);
      showSharedTripUnavailable("Invalid arrival card", "This link may be damaged or incomplete.");
      showToast("This arrival card link is invalid.");
    }
    return;
  }
  const shareToken = currentUrl.searchParams.get("share");
  if (shareToken) {
    if (!/^[A-Fa-f0-9]{32}$/.test(shareToken)) {
      showSharedTripUnavailable("Trip link unavailable", "This link is invalid.");
      return;
    }
    try {
      await loadScript("account.js");
      await loadScript("trip-sharing-itinerary.js");
      if (typeof window.getHandySharedTrip !== "function") {
        throw new Error("Account sharing is unavailable.");
      }
      const sharedTrip = await window.getHandySharedTrip(shareToken);
      if (!sharedTrip || !sharedTrip.state) {
        showSharedTripUnavailable(
          "Trip link unavailable",
          "This link may have expired, been revoked, or be invalid."
        );
        return;
      }
      renderSharedTrip(validateSharedTripPayload(sharedTrip.state), {
        updatedAt: sharedTrip.updated_at || null
      });
    } catch (error) {
      console.error("Could not load the revocable shared trip.", error);
      showSharedTripUnavailable(
        "Could not load trip",
        "Check your internet connection and try again."
      );
      showToast("The shared trip could not be loaded.");
    }
    return;
  }

  const encoded = currentUrl.searchParams.get("trip");
  if (!encoded) return;
  try {
    renderSharedTrip(decodeSharedTrip(encoded));
  } catch (error) {
    console.error("Could not read the shared Travel Kit.", error);
    showSharedTripUnavailable("Invalid shared trip", "This link may be damaged or incomplete.");
    showToast("This shared trip link is invalid.");
  }
}

window.addEventListener("load", openSharedTripFromLocation);
window.addEventListener("popstate", openSharedTripFromLocation);

function createChecklistItem(text) {
  const normalized = text.trim();
  if (!normalized) return null;
  return {
    id: globalThis.crypto?.randomUUID?.()
      || `item-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    text: normalized,
    done: false
  };
}

function isEssentialPackingItem(item) {
  if (typeof item.essential === "boolean") return item.essential;
  return /\b(passport|visa|id|identification|medication|medicine|prescription|tickets?|boarding pass|wallet|bank cards?|credit cards?|phone|charger|keys|glasses|insurance|travel documents?|emergency contact)\b/i.test(item.text);
}

function getActiveChecklist() {
  return getActiveTravelKit()?.checklist || travelKitDraftChecklist;
}

function getPersonalPackingTemplatesStorageKey() {
  return getSettingsStorageKey(personalPackingTemplatesKey);
}

function getPersonalPackingTemplatesChangedAtStorageKey() {
  return getSettingsStorageKey(personalPackingTemplatesChangedAtKey);
}

function ensurePersonalPackingTemplatesChangedAt(templates, storageKey) {
  if (!templates.length) return;
  try {
    const changedAtKey = storageKey === getSettingsStorageKey(personalPackingTemplatesKey)
      ? getPersonalPackingTemplatesChangedAtStorageKey()
      : storageKey.replace(/:packing-templates$/, ":packing-templates-changed-at");
    if (localStorage.getItem(changedAtKey)) return;
    let initialTimestamp = new Date().toISOString();
    if (activeTravelKitAccountId && storageKey.includes(encodeURIComponent(activeTravelKitAccountId))) {
      const previousSync = localStorage.getItem(`handy-last-sync:${activeTravelKitAccountId}`);
      if (previousSync && Number.isFinite(Date.parse(previousSync))) initialTimestamp = previousSync;
    }
    localStorage.setItem(changedAtKey, initialTimestamp);
  } catch (error) {
    console.warn("Could not mark existing packing templates for sync review.", error);
  }
}

function validatePersonalPackingTemplate(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)
    || typeof value.id !== "string" || !value.id || value.id.length > 80
    || typeof value.name !== "string" || !value.name.trim() || value.name.trim().length > 40
    || !Array.isArray(value.items) || !value.items.length || value.items.length > maximumChecklistItems) {
    throw new Error("Template name and packing list are required.");
  }
  const seen = new Set();
  const items = value.items.map((item) => {
    if (typeof item !== "string" || !item.trim() || item.trim().length > 80) {
      throw new Error("Each packing item must be 1–80 characters.");
    }
    const text = item.trim();
    const key = text.toLocaleLowerCase();
    if (seen.has(key)) throw new Error("Remove duplicate items from the template.");
    seen.add(key);
    return text;
  });
  return { id: value.id, name: value.name.trim(), items };
}

function validatePersonalPackingTemplates(value) {
  if (!Array.isArray(value) || value.length > 20) {
    throw new Error("Personal packing templates must be a list of up to 20 templates.");
  }
  const ids = new Set();
  const names = new Set();
  return value.map((entry) => {
    const template = validatePersonalPackingTemplate(entry);
    const nameKey = template.name.toLocaleLowerCase();
    if (ids.has(template.id) || names.has(nameKey)) {
      throw new Error("Personal packing template names and IDs must be unique.");
    }
    ids.add(template.id);
    names.add(nameKey);
    return template;
  });
}

function loadPersonalPackingTemplates(storageKey = getPersonalPackingTemplatesStorageKey()) {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) || "[]");
    const templates = validatePersonalPackingTemplates(stored);
    ensurePersonalPackingTemplatesChangedAt(templates, storageKey);
    return templates;
  } catch (error) {
    console.warn("Could not load personal packing templates.", error);
    return [];
  }
}

function persistPersonalPackingTemplates(templates, storageKey = getPersonalPackingTemplatesStorageKey()) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(templates));
    localStorage.setItem(getPersonalPackingTemplatesChangedAtStorageKey(), new Date().toISOString());
    personalTemplateSyncStatus.textContent = "Template changes saved on this device. Checking account sync status…";
    void refreshPersonalPackingTemplateSyncStatus();
    return true;
  } catch (error) {
    console.error("Could not save personal packing templates on this device.", error);
    personalTemplateStatus.textContent = "Could not save templates. Check available browser storage and try again.";
    return false;
  }
}

function exportPersonalPackingTemplates() {
  const templates = loadPersonalPackingTemplates();
  if (!templates.length) {
    personalTemplateStatus.textContent = "Save at least one personal template before exporting.";
    return;
  }
  const backup = {
    format: "handy-packing-templates",
    version: 1,
    exportedAt: new Date().toISOString(),
    templates: templates.map(({ name, items }) => ({ name, items }))
  };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `handy-packing-templates-${makeLocalDateKey()}.json`;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  personalTemplateStatus.textContent = `Exported ${templates.length} personal template${templates.length === 1 ? "" : "s"}. The file contains packing templates only.`;
}

function updatePersonalTemplateImportSummary() {
  const selected = [...personalTemplateImportList.querySelectorAll('input[type="checkbox"]:checked')].length;
  const conflicts = pendingPersonalPackingTemplateImport.filter((template) => template.conflict).length;
  const slots = Math.max(0, 20 - loadPersonalPackingTemplates().length);
  personalTemplateImportSummary.textContent = `${selected} selected · ${conflicts} name conflict${conflicts === 1 ? "" : "s"} will be skipped · ${slots} device slot${slots === 1 ? "" : "s"} available. Existing templates will not be overwritten.`;
}

function renderPersonalTemplateImportPreview(templates) {
  const existingNames = new Set(loadPersonalPackingTemplates().map((template) => template.name.toLocaleLowerCase()));
  const importedNames = new Set();
  pendingPersonalPackingTemplateImport = templates.map((template) => {
    const key = template.name.toLocaleLowerCase();
    const conflict = existingNames.has(key) || importedNames.has(key);
    importedNames.add(key);
    return { ...template, conflict };
  });
  personalTemplateImportList.replaceChildren();
  pendingPersonalPackingTemplateImport.forEach((template, index) => {
    const item = document.createElement("li");
    const label = document.createElement("label");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = !template.conflict;
    checkbox.disabled = template.conflict;
    checkbox.dataset.templateIndex = String(index);
    const copy = document.createElement("span");
    const title = document.createElement("strong");
    title.textContent = template.name;
    const detail = document.createElement("span");
    detail.textContent = template.conflict
      ? `Skipped: a template named this already exists in this file or on this device · ${template.items.length} items`
      : `${template.items.length} item${template.items.length === 1 ? "" : "s"}: ${template.items.join(", ")}`;
    copy.append(title, detail);
    label.append(checkbox, copy);
    item.append(label);
    personalTemplateImportList.append(item);
  });
  personalTemplateImportPreview.hidden = false;
  updatePersonalTemplateImportSummary();
}

async function previewPersonalPackingTemplateImport(file) {
  personalTemplateImportPreview.hidden = true;
  personalTemplateImportList.replaceChildren();
  pendingPersonalPackingTemplateImport = [];
  if (!file) return;
  if (file.size > 100000) {
    personalTemplateStatus.textContent = "That file is too large. Template backup files must be under 100 KB.";
    return;
  }
  try {
    const backup = JSON.parse(await file.text());
    if (!backup || backup.format !== "handy-packing-templates" || backup.version !== 1
      || !Array.isArray(backup.templates) || backup.templates.length > 100) {
      throw new Error("This is not a supported Handy packing-template file.");
    }
    const templates = backup.templates.map((template) => {
      if (!template || typeof template !== "object") throw new Error("A template in this file is invalid.");
      return validatePersonalPackingTemplate({
        id: createTravelKitId(),
        name: template.name,
        items: template.items
      });
    });
    renderPersonalTemplateImportPreview(templates);
    personalTemplateStatus.textContent = "Preview the selected templates. Nothing has been imported yet.";
  } catch (error) {
    console.error("Could not preview packing-template import.", error);
    personalTemplateStatus.textContent = error.message || "Could not read this template file.";
  } finally {
    personalPackingTemplatesFile.value = "";
  }
}

function confirmPersonalPackingTemplateImport() {
  const selectedIndices = new Set([...personalTemplateImportList.querySelectorAll('input[type="checkbox"]:checked')]
    .map((checkbox) => Number(checkbox.dataset.templateIndex)));
  const selected = pendingPersonalPackingTemplateImport.filter((_, index) => selectedIndices.has(index));
  if (!selected.length) {
    personalTemplateStatus.textContent = "Select at least one new template to import.";
    return;
  }
  const existing = loadPersonalPackingTemplates();
  const slots = Math.max(0, 20 - existing.length);
  if (selected.length > slots) {
    personalTemplateStatus.textContent = `Only ${slots} template slot${slots === 1 ? "" : "s"} available. Unselect ${selected.length - slots} template${selected.length - slots === 1 ? "" : "s"} or delete a saved template first.`;
    return;
  }
  const merged = [...existing, ...selected.map((template) => ({
    id: createTravelKitId(),
    name: template.name,
    items: [...template.items]
  }))];
  if (!persistPersonalPackingTemplates(merged)) return;
  pendingPersonalPackingTemplateImport = [];
  personalTemplateImportPreview.hidden = true;
  personalTemplateStatus.textContent = `Imported ${selected.length} template${selected.length === 1 ? "" : "s"}. Existing templates were left unchanged.`;
  renderPersonalPackingTemplates();
}

function cancelPersonalPackingTemplateImport() {
  const hadPreview = !personalTemplateImportPreview.hidden;
  pendingPersonalPackingTemplateImport = [];
  personalTemplateImportList.replaceChildren();
  personalTemplateImportPreview.hidden = true;
  if (hadPreview) personalTemplateStatus.textContent = "Import canceled. No templates were added.";
}

function renderPersonalPackingTemplates() {
  const templates = loadPersonalPackingTemplates();
  personalPackingTemplateList.replaceChildren();
  noPersonalPackingTemplates.hidden = templates.length > 0;
  templates.forEach((template) => {
    const card = document.createElement("li");
    card.className = "personal-packing-template-card";
    card.dataset.templateId = template.id;

    const nameLabel = document.createElement("label");
    nameLabel.textContent = "Template name";
    const nameInput = document.createElement("input");
    nameInput.type = "text";
    nameInput.maxLength = 40;
    nameInput.value = template.name;
    nameInput.className = "personal-template-name";
    nameLabel.append(nameInput);

    const itemsLabel = document.createElement("label");
    itemsLabel.textContent = `Packing items · one per line · up to ${maximumChecklistItems}`;
    const itemsInput = document.createElement("textarea");
    itemsInput.rows = Math.min(8, Math.max(3, template.items.length));
    itemsInput.maxLength = maximumChecklistItems * 81;
    itemsInput.value = template.items.join("\n");
    itemsInput.className = "personal-template-items";
    itemsLabel.append(itemsInput);

    const actions = document.createElement("div");
    actions.className = "personal-template-actions";
    const apply = document.createElement("button");
    apply.type = "button";
    apply.textContent = "Apply to current checklist";
    apply.dataset.personalTemplateAction = "apply";
    const save = document.createElement("button");
    save.type = "button";
    save.textContent = "Save edits";
    save.dataset.personalTemplateAction = "save";
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "Delete";
    remove.dataset.personalTemplateAction = "delete";
    actions.append(apply, save, remove);
    card.append(nameLabel, itemsLabel, actions);
    personalPackingTemplateList.append(card);
  });
}

function openPersonalPackingTemplates() {
  personalTemplateStatus.textContent = "";
  newPackingTemplateName.value = "";
  pendingPersonalPackingTemplateImport = [];
  personalTemplateImportPreview.hidden = true;
  personalTemplateImportList.replaceChildren();
  renderPersonalPackingTemplates();
  myPackingTemplatesDialog.showModal();
  void refreshPersonalPackingTemplateSyncStatus();
}

async function refreshPersonalPackingTemplateSyncStatus() {
  if (!personalTemplateSyncStatus) return;
  openPersonalTemplateAccountButton.textContent = "Open Account & sync";
  const templateCount = loadPersonalPackingTemplates().length;
  try {
    if (typeof window.getHandyPackingTemplateSyncStatus !== "function") await loadScript("account.js");
    if (typeof window.getHandyPackingTemplateSyncStatus !== "function") {
      personalTemplateSyncStatus.textContent = `${templateCount} template${templateCount === 1 ? "" : "s"} saved on this device. Account sync status is unavailable; Export templates makes a portable copy.`;
      return;
    }
    const state = await window.getHandyPackingTemplateSyncStatus();
    const countText = `${templateCount} template${templateCount === 1 ? "" : "s"}`;
    if (!state.signedIn) {
      personalTemplateSyncStatus.dataset.syncState = "local";
      personalTemplateSyncStatus.textContent = `${countText} saved on this device only. Sign in to sync; export a file to move templates manually.`;
    } else if (!state.templatesInAccountScope) {
      personalTemplateSyncStatus.dataset.syncState = "local";
      personalTemplateSyncStatus.textContent = `${countText} are in this device’s separate local collection. Open Account & sync to switch to the account collection; Handy will ask before importing local trips or templates.`;
    } else if (state.conflict) {
      personalTemplateSyncStatus.dataset.syncState = "conflict";
      const cloudTime = state.conflictUpdatedAt ? ` The cloud copy was updated ${formatSharedTimestamp(state.conflictUpdatedAt)}.` : "";
      personalTemplateSyncStatus.textContent = `${countText} are saved on this device, but the account also has different settings/templates.${cloudTime} Nothing has been overwritten; open Account to review and choose a copy before syncing.`;
      openPersonalTemplateAccountButton.textContent = "Review Account sync";
    } else if (state.templatesPending) {
      personalTemplateSyncStatus.dataset.syncState = "pending";
      openPersonalTemplateAccountButton.textContent = "Open Account & sync";
      personalTemplateSyncStatus.textContent = state.premium
        ? `${countText} changed on this device and are waiting for Premium automatic backup. Keep this device copy; open Account if sync stays pending.`
        : `${countText} changed on this device and are not backed up yet. Use Account → Sync settings & trips to back them up.`;
    } else if (state.pending) {
      personalTemplateSyncStatus.dataset.syncState = "pending";
      personalTemplateSyncStatus.textContent = `${countText} have no detected template changes, but other account settings are waiting to sync. Check Account before switching devices.`;
    } else if (state.lastSyncedAt) {
      personalTemplateSyncStatus.dataset.syncState = "synced";
      openPersonalTemplateAccountButton.textContent = "Open Account & sync";
      const syncedAt = formatSharedTimestamp(state.lastSyncedAt);
      personalTemplateSyncStatus.textContent = `${countText} backed up with this account as of ${syncedAt}.${state.premium ? " Premium automatic backup is on." : " Free accounts sync when you choose Sync settings & trips."}`;
    } else if (state.lastSyncUnavailable) {
      personalTemplateSyncStatus.dataset.syncState = "unknown";
      openPersonalTemplateAccountButton.textContent = "Open Account & sync";
      personalTemplateSyncStatus.textContent = `${countText} saved on this device. Account sync time is unavailable; open Account to check or sync. Export remains available as a manual backup.`;
    } else if (state.templatesChangedAtUnavailable) {
      personalTemplateSyncStatus.dataset.syncState = "unknown";
      personalTemplateSyncStatus.textContent = `${countText} saved on this device. Template backup status could not be checked; export a file or open Account to sync.`;
    } else if (state.templatesChangedAt) {
      personalTemplateSyncStatus.dataset.syncState = "pending";
      openPersonalTemplateAccountButton.textContent = "Open Account & sync";
      personalTemplateSyncStatus.textContent = `${countText} are saved on this device, but no successful account sync is recorded since they changed. Sync before relying on another device.`;
    } else {
      personalTemplateSyncStatus.dataset.syncState = "local";
      openPersonalTemplateAccountButton.textContent = "Open Account & sync";
      personalTemplateSyncStatus.textContent = `${countText} saved on this device; no templates have changed since account sync was enabled.`;
    }
  } catch (error) {
    console.warn("Could not read personal packing-template sync status.", error);
    personalTemplateSyncStatus.dataset.syncState = "unknown";
    personalTemplateSyncStatus.textContent = `${templateCount} template${templateCount === 1 ? "" : "s"} saved on this device. Sync status is unavailable; Export templates makes a portable copy.`;
  }
}

function saveCurrentPackingListAsTemplate() {
  const items = getActiveChecklist().map((item) => item.text);
  if (!items.length) {
    personalTemplateStatus.textContent = "Add at least one packing item before saving a template.";
    return;
  }
  if (items.length > maximumChecklistItems) {
    personalTemplateStatus.textContent = `Templates can contain up to ${maximumChecklistItems} items.`;
    return;
  }
  const name = newPackingTemplateName.value.trim();
  if (!name) {
    personalTemplateStatus.textContent = "Enter a name for this packing template.";
    newPackingTemplateName.focus();
    return;
  }
  const templates = loadPersonalPackingTemplates();
  if (templates.length >= 20) {
    personalTemplateStatus.textContent = "You can save up to 20 personal templates on this device. Delete one to make room.";
    return;
  }
  if (templates.some((template) => template.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
    personalTemplateStatus.textContent = "A template with that name already exists. Choose another name.";
    newPackingTemplateName.focus();
    return;
  }
  const template = validatePersonalPackingTemplate({ id: createTravelKitId(), name, items });
  if (!persistPersonalPackingTemplates([...templates, template])) return;
  personalTemplateStatus.textContent = `Saved “${template.name}” on this device.`;
  newPackingTemplateName.value = "";
  renderPersonalPackingTemplates();
  personalTemplateSyncStatus.textContent = "Template saved on this device. Checking account sync status…";
  void refreshPersonalPackingTemplateSyncStatus();
}

function handlePersonalPackingTemplateAction(event) {
  const button = event.target.closest("button[data-personal-template-action]");
  const card = button?.closest("[data-template-id]");
  if (!button || !card) return;
  const templates = loadPersonalPackingTemplates();
  const index = templates.findIndex((template) => template.id === card.dataset.templateId);
  if (index < 0) {
    personalTemplateStatus.textContent = "That template is no longer available. Refresh the list and try again.";
    renderPersonalPackingTemplates();
    return;
  }
  if (button.dataset.personalTemplateAction === "delete") {
    if (!window.confirm(`Delete the “${templates[index].name}” packing template from this device?`)) return;
    templates.splice(index, 1);
    if (!persistPersonalPackingTemplates(templates)) return;
    personalTemplateStatus.textContent = "Template deleted from this device.";
    renderPersonalPackingTemplates();
    return;
  }
  if (button.dataset.personalTemplateAction === "apply") {
    const template = templates[index];
    addChecklistItems(template.items);
    myPackingTemplatesDialog.close();
    return;
  }
  try {
    const name = card.querySelector(".personal-template-name").value.trim();
    const items = card.querySelector(".personal-template-items").value
      .split(/\r?\n/)
      .map((item) => item.trim())
      .filter(Boolean);
    const duplicateName = templates.some((template, templateIndex) =>
      templateIndex !== index && template.name.toLocaleLowerCase() === name.toLocaleLowerCase()
    );
    if (duplicateName) throw new Error("A template with that name already exists.");
    templates[index] = validatePersonalPackingTemplate({ ...templates[index], name, items });
  } catch (error) {
    personalTemplateStatus.textContent = error.message || "Check the template name and items.";
    return;
  }
  if (!persistPersonalPackingTemplates(templates)) return;
  personalTemplateStatus.textContent = "Template changes saved on this device.";
  renderPersonalPackingTemplates();
}

function persistActiveChecklist(checklist) {
  const activeTrip = getActiveTravelKit();
  if (!activeTrip) {
    travelKitDraftChecklist = validateTravelChecklist(checklist);
    renderTravelChecklist();
    scheduleTravelKitDraftSave();
    return true;
  }
  const trips = travelKitStore.trips.map((trip) =>
    trip.id === activeTrip.id ? { ...trip, checklist } : trip
  );
  if (!persistTravelKitStore({ ...travelKitStore, trips })) return false;
  renderTravelChecklist();
  renderTripReadiness();
  renderArrivalMode();
  return true;
}

function renderTravelChecklist() {
  const activeTrip = getActiveTravelKit();
  const checklist = getActiveChecklist();
  const completeCount = checklist.filter((item) => item.done).length;
  const packingPercent = checklist.length ? Math.round((completeCount / checklist.length) * 100) : 0;
  const remainingCount = checklist.length - completeCount;
  travelChecklistProgress.textContent = `${completeCount} of ${checklist.length} complete · ${packingPercent}%`;
  travelChecklistRemaining.textContent = remainingCount
    ? `${remainingCount} item${remainingCount === 1 ? "" : "s"} left to pack`
    : checklist.length ? "Everything is packed" : "No items left to pack";
  travelChecklistProgressBar.value = packingPercent;
  travelChecklistEssentialsFirstButton.setAttribute("aria-pressed", String(travelChecklistEssentialsFirst));
  travelChecklistEssentialsFirstButton.disabled = checklist.length === 0;
  travelChecklistList.replaceChildren();
  const displayChecklist = checklist.map((item, index) => ({ item, index }));
  if (travelChecklistEssentialsFirst) {
    displayChecklist.sort((left, right) => Number(isEssentialPackingItem(right.item)) - Number(isEssentialPackingItem(left.item))
      || left.index - right.index);
  }
  displayChecklist.forEach(({ item, index }) => {
    const listItem = document.createElement("li");
    const isEssential = isEssentialPackingItem(item);
    listItem.className = `travel-checklist-item${item.done ? " completed" : ""}${isEssential ? " essential" : ""}`;
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.id = `travel-checklist-item-${index}`;
    checkbox.checked = item.done;
    const label = document.createElement("label");
    label.htmlFor = checkbox.id;
    label.textContent = item.text;
    const essentialToggle = document.createElement("button");
    essentialToggle.type = "button";
    essentialToggle.className = "travel-checklist-essential-toggle";
    essentialToggle.textContent = isEssential ? "★" : "☆";
    essentialToggle.setAttribute("aria-pressed", String(isEssential));
    essentialToggle.setAttribute("aria-label", `${isEssential ? "Unmark as essential" : "Mark as essential"}: ${item.text}`);
    essentialToggle.title = isEssential ? "Essential item" : "Mark as essential";
    essentialToggle.addEventListener("click", () => {
      const current = getActiveChecklist();
      persistActiveChecklist(current.map((entry) => entry.id === item.id
        ? { ...entry, essential: !isEssential }
        : entry));
    });
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "travel-checklist-remove";
    remove.setAttribute("aria-label", `Remove ${item.text}`);
    remove.textContent = "×";
    checkbox.addEventListener("change", (event) => {
      persistActiveChecklist(checklist.map((entry) =>
        entry.id === item.id ? { ...entry, done: event.target.checked } : entry
      ));
    });
    remove.addEventListener("click", () => {
      const removedIndex = checklist.findIndex((entry) => entry.id === item.id);
      if (!persistActiveChecklist(checklist.filter((entry) => entry.id !== item.id))) return;
      showToast(`Removed "${item.text}".`, {
        label: "Undo",
        onClick: () => {
          const restored = [...getActiveChecklist()];
          restored.splice(Math.max(0, removedIndex), 0, item);
          persistActiveChecklist(restored);
          showToast("Checklist item restored.");
        }
      });
    });
    listItem.append(checkbox, label, essentialToggle, remove);
    travelChecklistList.append(listItem);
  });
  const canAddItems = checklist.length < maximumChecklistItems;
  resetTravelChecklistButton.disabled = checklist.length === 0;
  markTravelChecklistCompleteButton.disabled = checklist.length === 0
    || checklist.every((item) => item.done);
  clearTravelChecklistCompleteButton.disabled = !checklist.some((item) => item.done);
  copyTravelChecklistButton.disabled = checklist.length === 0;
  savePackingTemplateButton.disabled = checklist.length === 0;
  travelChecklistItem.disabled = !canAddItems;
  addTravelChecklistItem.disabled = !canAddItems;
  travelChecklistTemplateButtons.forEach((button) => { button.disabled = !canAddItems; });
  if (activeTrip && checklist.length === 0) {
    travelChecklistStatus.textContent = "Checklist is empty. Add a template or custom item.";
  } else if (activeTrip) {
    travelChecklistStatus.textContent = "Checklist changes save automatically.";
  } else if (checklist.length) {
    travelChecklistStatus.textContent = "Checklist items will be saved with the trip when you save it.";
  } else {
    travelChecklistStatus.textContent = "Add checklist items now; they’ll be saved with the trip when you save it.";
  }
  renderTripSetupGuide();
}

function addChecklistItems(items) {
  const checklist = getActiveChecklist();
  const existingTexts = new Set(checklist.map((item) => item.text.toLowerCase()));
  const additions = [];
  items.forEach((text) => {
    if (
      existingTexts.has(text.toLowerCase())
      || checklist.length + additions.length >= maximumChecklistItems
    ) return;
    const item = createChecklistItem(text);
    if (item) additions.push(item);
  });
  if (!additions.length) {
    travelChecklistStatus.textContent = "Those checklist items are already included or the limit was reached.";
    return;
  }
  persistActiveChecklist([...checklist, ...additions]);
  travelChecklistStatus.textContent = `Added ${additions.length} checklist item${additions.length === 1 ? "" : "s"}.`;
}

function getActiveItinerary() {
  return getActiveTravelKit()?.itinerary || [];
}

function persistActiveItinerary(itinerary) {
  const activeTrip = getActiveTravelKit();
  if (!activeTrip) return false;
  const trips = travelKitStore.trips.map((trip) =>
    trip.id === activeTrip.id ? { ...trip, itinerary } : trip
  );
  if (!persistTravelKitStore({ ...travelKitStore, trips })) return false;
  renderTravelItinerary();
  renderTripReadiness();
  renderArrivalMode();
  return true;
}

function formatItineraryDateTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(date);
}

function formatTripDate(value) {
  if (!value) return "";
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(date);
}

function escapeIcsText(value) {
  return String(value || "")
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function formatIcsCalendarDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value.replaceAll("-", "") : null;
}

function getItineraryActivityCalendarEvents(kit) {
  if (typeof window.getTripItineraryDays !== "function") return [];
  return window.getTripItineraryDays(kit.id).flatMap((day) => day.date
    ? day.items.map((item) => ({
      id: `itinerary-${day.id}-${item.id}`,
      title: item.title,
      location: item.location,
      notes: `Day: ${day.title}${item.notes ? `\n${item.notes}` : ""}`,
      allDay: !item.time,
      date: day.date,
      dateTime: item.time ? `${day.date}T${item.time}` : ""
    }))
    : []);
}

function formatIcsLocalDateTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const pad = (number) => String(number).padStart(2, "0");
  return (
    `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}` +
    `T${pad(date.getHours())}${pad(date.getMinutes())}00`
  );
}

function getNextIcsCalendarDate(value) {
  const date = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(date.getTime())) return null;
  date.setUTCDate(date.getUTCDate() + 1);
  return formatIcsCalendarDate(date.toISOString().slice(0, 10));
}

function formatIcsUtcStamp(date = new Date()) {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function createIcsCalendar(kit, events) {
  const stamp = formatIcsUtcStamp();
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Handy//Travel Kit//EN",
    "CALSCALE:GREGORIAN",
    `X-WR-CALNAME:${escapeIcsText(kit.name)}`,
    `X-WR-TIMEZONE:${escapeIcsText(kit.timeZone)}`
  ];
  events.forEach((event) => {
    const start = event.allDay
      ? formatIcsCalendarDate(event.date)
      : formatIcsLocalDateTime(event.dateTime);
    const end = event.allDay
      ? getNextIcsCalendarDate(event.date)
      : formatIcsLocalDateTime(new Date(new Date(event.dateTime).getTime() + 3600000));
    if (!start || !end) return;
    const startLine = event.allDay
      ? `DTSTART;VALUE=DATE:${start}`
      : `DTSTART;TZID=${escapeIcsText(kit.timeZone)}:${start}`;
    const endLine = event.allDay
      ? `DTEND;VALUE=DATE:${end}`
      : `DTEND;TZID=${escapeIcsText(kit.timeZone)}:${end}`;
    const uid = `${String(event.id || event.dateTime || event.date).replace(/[^A-Za-z0-9-]/g, "")}@handy.local`;
    const descriptionParts = [
      event.notes,
      kit.destination ? `Trip: ${getTravelKitDestinationLabel(kit)}` : ""
    ].filter(Boolean);
    lines.push(
      "BEGIN:VEVENT",
      `UID:${escapeIcsText(uid)}`,
      `DTSTAMP:${stamp}`,
      startLine,
      endLine,
      `SUMMARY:${escapeIcsText(event.title)}`,
      `LOCATION:${escapeIcsText(event.location)}`,
      `DESCRIPTION:${escapeIcsText(descriptionParts.join("\\n"))}`,
      "END:VEVENT"
    );
  });
  lines.push("END:VCALENDAR");
  return `${lines.join("\r\n")}\r\n`;
}

function downloadIcsCalendar(filename, kit, events) {
  const calendar = createIcsCalendar(kit, events);
  const blob = new Blob([calendar], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const download = document.createElement("a");
  download.href = url;
  download.download = filename;
  document.body.append(download);
  download.click();
  download.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

function safeDownloadName(value) {
  return String(value || "handy-trip")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "handy-trip";
}

function escapeCsvValue(value) {
  let text = String(value ?? "");
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

function createTravelExpenseCsv(kit, budget) {
  const travelers = budget.travelers || 1;
  const travelerNames = getBudgetTravelerNames(budget);
  const estimated = budget.expenses.reduce((sum, expense) => sum + (expense.estimatedAmount ?? expense.amount), 0);
  const spent = budget.expenses.reduce((sum, expense) => sum + expense.amount, 0);
  const rows = [
    ["Trip", "Destination", "Budget", "Budget currency", "Travelers", "Estimated", "Spent", "Estimated per traveler", "Spent per traveler", "Cost", "Cost date", "Estimated cost", "Actual cost paid", "Category", "Transport type", "Split among", "Paid by"],
    [
      kit.name,
      getTravelKitDestinationLabel(kit),
      budget.limit,
      budget.currency,
      travelers,
      estimated,
      spent,
      (estimated / travelers).toFixed(2),
      (spent / travelers).toFixed(2),
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      ""
    ],
    ...budget.expenses.map((expense) => [
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      expense.title,
      expense.date || "",
      expense.estimatedAmount ?? expense.amount,
      expense.actualEntered ? expense.amount : "",
      expense.category,
      expense.transportType || "",
      (expense.participants || travelerNames.map((_, index) => index)).map((index) => travelerNames[index]).join("; "),
      Number.isInteger(expense.paidBy) ? travelerNames[expense.paidBy] : ""
    ])
  ];
  return `\ufeff${rows.map((row) => row.map(escapeCsvValue).join(",")).join("\r\n")}\r\n`;
}

function downloadTravelExpenseCsv(kit, budget) {
  const csv = createTravelExpenseCsv(kit, budget);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const download = document.createElement("a");
  download.href = url;
  download.download = `${safeDownloadName(kit.name)}-costs.csv`;
  document.body.append(download);
  download.click();
  download.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

function getTripDateDuration(startDate, endDate) {
  if (!startDate || !endDate) return "";
  const start = new Date(`${startDate}T12:00:00`);
  const end = new Date(`${endDate}T12:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return "";
  const days = Math.round((end - start) / 86400000) + 1;
  return `${days} day${days === 1 ? "" : "s"}`;
}

function updateTripDateSummary() {
  const startDate = document.querySelector("#travelKitStartDate").value;
  const endDate = document.querySelector("#travelKitEndDate").value;
  if (startDate && endDate && endDate < startDate) {
    travelDateSummary.textContent = "End date must be on or after the start date.";
    return;
  }
  if (startDate && endDate) {
    const duration = getTripDateDuration(startDate, endDate);
    travelDateSummary.textContent =
      `${formatTripDate(startDate)} – ${formatTripDate(endDate)} · ${duration}`;
  } else if (startDate) {
    travelDateSummary.textContent = `Starts ${formatTripDate(startDate)}.`;
  } else if (endDate) {
    travelDateSummary.textContent = `Ends ${formatTripDate(endDate)}.`;
  } else {
    travelDateSummary.textContent = "Add dates to define the trip range.";
  }
}

function resetTravelTimelineEditor({ clearFields = true } = {}) {
  editingTravelEventId = null;
  addTravelEvent.textContent = "Add event";
  cancelTravelEventEdit.hidden = true;
  if (!clearFields) return;
  travelEventTitle.value = "";
  travelEventDateTime.value = "";
  travelEventLocation.value = "";
  travelEventNotes.value = "";
}

function editTravelTimelineEvent(eventId) {
  const event = getActiveItinerary().find((entry) => entry.id === eventId);
  if (!event) {
    travelItineraryStatus.textContent = "That timeline event is no longer available.";
    return;
  }
  if (editingTravelEventId === eventId) {
    travelEventTitle.focus({ preventScroll: true });
    return;
  }
  if (editingTravelEventId && editingTravelEventId !== eventId
    && !window.confirm("Discard the unsaved changes to the current event?")) return;
  editingTravelEventId = event.id;
  travelEventTitle.value = event.title;
  travelEventDateTime.value = event.dateTime;
  travelEventLocation.value = event.location || "";
  travelEventNotes.value = event.notes || "";
  addTravelEvent.textContent = "Save changes";
  cancelTravelEventEdit.hidden = false;
  travelItineraryStatus.textContent = `Editing “${event.title}”. Save your changes or cancel.`;
  document.querySelector("#travelItinerary").scrollIntoView({ behavior: "smooth", block: "start" });
  travelEventTitle.focus({ preventScroll: true });
}

function renderTravelItinerary() {
  const activeTrip = getActiveTravelKit();
  const itinerary = getActiveItinerary()
    .slice()
    .sort((a, b) => a.dateTime.localeCompare(b.dateTime));
  travelTimeline.replaceChildren();
  if (activeTrip && itinerary.length === 0) {
    const empty = document.createElement("li");
    empty.className = "travel-timeline-empty";
    empty.textContent = "No timeline events yet. Add a flight, check-in, or activity.";
    travelTimeline.append(empty);
  }
  itinerary.forEach((event) => {
    const item = document.createElement("li");
    item.className = "travel-timeline-item";
    const copy = document.createElement("div");
    copy.className = "travel-timeline-copy";
    const title = document.createElement("strong");
    title.textContent = event.title;
    const dateTime = document.createElement("span");
    dateTime.textContent = formatItineraryDateTime(event.dateTime);
    copy.append(title, dateTime);
    if (event.location) {
      const location = document.createElement("p");
      location.textContent = `Location: ${event.location}`;
      copy.append(location);
    }
    if (event.notes) {
      const notes = document.createElement("p");
      notes.textContent = event.notes;
      copy.append(notes);
    }
    const actions = document.createElement("div");
    actions.className = "travel-timeline-actions";
    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.className = "travel-timeline-edit";
    editButton.textContent = editingTravelEventId === event.id ? "Editing" : "Edit";
    editButton.setAttribute("aria-label", `Edit ${event.title}`);
    editButton.addEventListener("click", () => editTravelTimelineEvent(event.id));
    const shareUpdateButton = document.createElement("button");
    shareUpdateButton.type = "button";
    shareUpdateButton.className = "travel-timeline-share-update";
    shareUpdateButton.textContent = "Share update";
    shareUpdateButton.disabled = !travelKitFormMatchesSaved();
    shareUpdateButton.setAttribute("aria-label", `Share the latest trip link after the ${event.title} update`);
    shareUpdateButton.addEventListener("click", () => shareTravelEventUpdate(event, shareUpdateButton));
    const calendarButton = document.createElement("button");
    calendarButton.type = "button";
    calendarButton.className = "travel-timeline-calendar";
    calendarButton.textContent = "Calendar";
    calendarButton.setAttribute("aria-label", `Add ${event.title} to calendar`);
    calendarButton.addEventListener("click", () => {
      const activeTrip = getActiveTravelKit();
      if (!activeTrip) return;
      downloadIcsCalendar(
        `${safeDownloadName(event.title)}.ics`,
        activeTrip,
        [event]
      );
      travelItineraryStatus.textContent = `Calendar file created for "${event.title}".`;
    });
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "travel-timeline-remove";
    remove.setAttribute("aria-label", `Remove ${event.title}`);
    remove.textContent = "×";
    remove.addEventListener("click", () => {
      const itinerary = getActiveItinerary();
      const removedIndex = itinerary.findIndex((entry) => entry.id === event.id);
      if (!persistActiveItinerary(itinerary.filter((entry) => entry.id !== event.id))) return;
      if (editingTravelEventId === event.id) {
        resetTravelTimelineEditor();
        renderTravelItinerary();
      }
      showToast(`Removed "${event.title}".`, {
        label: "Undo",
        onClick: () => {
          const restored = [...getActiveItinerary()];
          restored.splice(Math.max(0, removedIndex), 0, event);
          persistActiveItinerary(restored);
          showToast("Timeline event restored.");
        }
      });
    });
    actions.append(editButton, shareUpdateButton, calendarButton, remove);
    item.append(copy, actions);
    travelTimeline.append(item);
  });
  const isReady = Boolean(activeTrip);
  [travelEventTitle, travelEventDateTime, travelEventLocation, travelEventNotes, addTravelEvent]
    .forEach((element) => { element.disabled = !isReady; });
  cancelTravelEventEdit.disabled = !isReady;
  exportTravelCalendarButton.disabled = !isReady;
  if (!isReady) {
    travelItineraryStatus.textContent = "Save the trip before adding events.";
  } else {
    const now = Date.now();
    let outsideRange = 0;
    if (activeTrip.startDate || activeTrip.endDate) {
      outsideRange = itinerary.filter((event) => {
        const eventDate = new Date(event.dateTime);
        if (Number.isNaN(eventDate.getTime())) return false;
        if (activeTrip.startDate) {
          const start = new Date(`${activeTrip.startDate}T00:00:00`);
          if (eventDate < start) return true;
        }
        if (activeTrip.endDate) {
          const end = new Date(`${activeTrip.endDate}T23:59:59`);
          if (eventDate > end) return true;
        }
        return false;
      }).length;
    }
    const upcoming = itinerary
      .map((event) => ({ event, time: new Date(event.dateTime).getTime() }))
      .filter((entry) => Number.isFinite(entry.time) && entry.time >= now)
      .sort((a, b) => a.time - b.time)[0];
    let conflictCount = 0;
    for (let index = 1; index < itinerary.length; index += 1) {
      const previous = new Date(itinerary[index - 1].dateTime).getTime();
      const current = new Date(itinerary[index].dateTime).getTime();
      if (Number.isFinite(previous) && Number.isFinite(current) && Math.abs(current - previous) <= 30 * 60 * 1000) {
        conflictCount += 1;
      }
    }

    if (outsideRange) {
      travelItineraryStatus.textContent =
        `${itinerary.length} saved · ${outsideRange} outside trip dates · ` +
        (upcoming ? `Next: ${upcoming.event.title}` : "No upcoming events");
    } else if (conflictCount) {
      travelItineraryStatus.textContent =
        `${itinerary.length} saved · ${conflictCount} timing conflict${conflictCount === 1 ? "" : "s"} · ` +
        (upcoming ? `Next: ${upcoming.event.title}` : "No upcoming events");
    } else {
      travelItineraryStatus.textContent =
        `${itinerary.length} event${itinerary.length === 1 ? "" : "s"} saved · ` +
        (upcoming ? `Next: ${upcoming.event.title}` : "No upcoming events");
    }
  }
}

function addTravelTimelineEvent() {
  const activeTrip = getActiveTravelKit();
  if (!activeTrip) return;
  const title = travelEventTitle.value.trim();
  const dateTime = travelEventDateTime.value;
  if (!title) {
    travelItineraryStatus.textContent = "Enter an event title.";
    return;
  }
  if (!dateTime || Number.isNaN(new Date(dateTime).getTime())) {
    travelItineraryStatus.textContent = "Choose a valid date and time.";
    return;
  }
  const itinerary = getActiveItinerary();
  if (editingTravelEventId) {
    const eventId = editingTravelEventId;
    const existing = itinerary.find((entry) => entry.id === eventId);
    if (!existing) {
      resetTravelTimelineEditor();
      travelItineraryStatus.textContent = "That timeline event is no longer available.";
      renderTravelItinerary();
      return;
    }
    const updated = {
      ...existing,
      title,
      dateTime,
      location: travelEventLocation.value.trim(),
      notes: travelEventNotes.value.trim()
    };
    editingTravelEventId = null;
    if (!persistActiveItinerary(itinerary.map((entry) => entry.id === eventId ? updated : entry))) {
      editingTravelEventId = eventId;
      return;
    }
    resetTravelTimelineEditor();
    travelItineraryStatus.textContent = "Timeline event updated. Arrival Mode is current; use Share update to refresh the trip link for your group.";
    return;
  }
  if (itinerary.length >= maximumItineraryEvents) {
    travelItineraryStatus.textContent = `You can save up to ${maximumItineraryEvents} timeline events.`;
    return;
  }
  const event = {
    id: globalThis.crypto?.randomUUID?.()
      || `event-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    title,
    dateTime,
    location: travelEventLocation.value.trim(),
    notes: travelEventNotes.value.trim()
  };
  if (!persistActiveItinerary([...itinerary, event])) return;
  travelEventTitle.value = "";
  travelEventDateTime.value = "";
  travelEventLocation.value = "";
  travelEventNotes.value = "";
  travelItineraryStatus.textContent = "Timeline event added. Arrival Mode is current; use Share update to send the latest trip link.";
}

function getActiveBudget() {
  return getActiveTravelKit()?.budget || { limit: 0, currency: "USD", travelers: 1, travelerNames: [], categoryLimits: {}, expenses: [], settledTransfers: [] };
}

function formatBudgetAmount(amount, currency) {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
    maximumFractionDigits: 2
  }).format(Number.isFinite(amount) ? amount : 0);
}

function getBudgetTravelerNames(budget) {
  const count = budget.travelers || 1;
  return Array.from({ length: count }, (_, index) =>
    budget.travelerNames?.[index]?.trim() || `Traveler ${index + 1}`
  );
}

function createTravelSettlementPlan(balancesCents) {
  const balances = [...balancesCents];
  const transfers = [];
  while (true) {
    const debtor = balances.findIndex((balance) => balance < 0);
    const creditor = balances.findIndex((balance) => balance > 0);
    if (debtor < 0 || creditor < 0) break;
    const cents = Math.min(-balances[debtor], balances[creditor]);
    transfers.push({ from: debtor, to: creditor, cents, key: `${debtor}-${creditor}-${cents}` });
    balances[debtor] += cents;
    balances[creditor] -= cents;
  }
  return transfers;
}

function getTravelActualBalances(budget, travelerCount) {
  const balances = Array.from({ length: travelerCount }, () => 0);
  budget.expenses.filter((expense) => expense.actualEntered).forEach((expense) => {
    const participants = expense.participants || Array.from({ length: travelerCount }, (_, index) => index);
    if (!participants.length) return;
    const cents = Math.round(expense.amount * 100);
    const baseShare = Math.floor(cents / participants.length);
    const remainder = cents % participants.length;
    participants.forEach((index, order) => {
      if (balances[index] !== undefined) balances[index] -= baseShare + (order < remainder ? 1 : 0);
    });
    if (Number.isInteger(expense.paidBy) && balances[expense.paidBy] !== undefined) balances[expense.paidBy] += cents;
  });
  return balances;
}

function persistActiveBudget(budget) {
  const activeTrip = getActiveTravelKit();
  if (!activeTrip) return false;
  const previousBudget = activeTrip.budget || { limit: 0, currency: activeTrip.homeCurrency, travelers: 1, travelerNames: [], expenses: [], settledTransfers: [] };
  const withoutSettlements = ({ settledTransfers, ...value }) => value;
  if (JSON.stringify(withoutSettlements(previousBudget)) !== JSON.stringify(withoutSettlements(budget))) {
    budget = { ...budget, settledTransfers: [] };
  }
  const trips = travelKitStore.trips.map((trip) =>
    trip.id === activeTrip.id ? { ...trip, budget } : trip
  );
  if (!persistTravelKitStore({ ...travelKitStore, trips })) return false;
  renderTravelBudget();
  renderTripReadiness();
  return true;
}

function renderTravelBudget() {
  const activeTrip = getActiveTravelKit();
  const budget = getActiveBudget();
  exportTravelExpensesButton.disabled = !activeTrip;
  travelBudgetLimit.value = budget.limit ? String(budget.limit) : "";
  travelBudgetCurrency.value = budget.currency;
  const travelers = budget.travelers || 1;
  travelBudgetTravelers.value = String(travelers);
  travelBudgetTravelerNames.value = (budget.travelerNames || []).join(", ");
  const estimated = budget.expenses.reduce((sum, expense) => sum + (expense.estimatedAmount ?? expense.amount), 0);
  const spent = budget.expenses.reduce((sum, expense) => sum + expense.amount, 0);
  const remaining = budget.limit - spent;
  travelBudgetEstimated.textContent = formatBudgetAmount(estimated, budget.currency);
  travelBudgetSpent.textContent = formatBudgetAmount(spent, budget.currency);
  travelBudgetRemaining.textContent = formatBudgetAmount(remaining, budget.currency);
  travelBudgetEstimatedPerTraveler.textContent = formatBudgetAmount(estimated / travelers, budget.currency);
  travelBudgetSpentPerTraveler.textContent = formatBudgetAmount(spent / travelers, budget.currency);
  const travelerNames = getBudgetTravelerNames(budget);
  const travelerShares = travelerNames.map((name) => ({ name, estimated: 0, actual: 0, paid: 0 }));
  budget.expenses.forEach((expense) => {
    const participants = expense.participants || travelerNames.map((_, index) => index);
    const share = participants.length ? 1 / participants.length : 0;
    participants.forEach((index) => {
      if (!travelerShares[index]) return;
      travelerShares[index].estimated += (expense.estimatedAmount ?? expense.amount) * share;
      if (expense.actualEntered) travelerShares[index].actual += expense.amount * share;
    });
    if (expense.actualEntered && Number.isInteger(expense.paidBy) && travelerShares[expense.paidBy]) {
      travelerShares[expense.paidBy].paid += expense.amount;
    }
  });
  const actualExpenseEntries = budget.expenses.filter((expense) => expense.actualEntered);
  const allPayersRecorded = actualExpenseEntries.length > 0 && actualExpenseEntries.every((expense) => Number.isInteger(expense.paidBy));
  copyTravelSettlementSummaryButton.disabled = !activeTrip || !allPayersRecorded;
  travelBudgetTravelerBreakdown.replaceChildren();
  travelerShares.forEach((person) => {
    const row = document.createElement("li");
    const name = document.createElement("strong");
    name.textContent = person.name;
    const shares = document.createElement("span");
    shares.textContent = `Est. ${formatBudgetAmount(person.estimated, budget.currency)} · Actual ${formatBudgetAmount(person.actual, budget.currency)}`;
    const settlement = document.createElement("span");
    if (allPayersRecorded) {
      const net = person.paid - person.actual;
      settlement.textContent = net > 0
        ? `Paid ${formatBudgetAmount(person.paid, budget.currency)} · Gets back ${formatBudgetAmount(net, budget.currency)}`
        : net < 0
          ? `Paid ${formatBudgetAmount(person.paid, budget.currency)} · Owes ${formatBudgetAmount(Math.abs(net), budget.currency)}`
          : `Paid ${formatBudgetAmount(person.paid, budget.currency)} · Settled`;
    } else {
      settlement.textContent = "Record who paid actual costs to calculate balances.";
    }
    row.append(name, shares, settlement);
    travelBudgetTravelerBreakdown.append(row);
  });
  travelBudgetSettlementList.replaceChildren();
  travelBudgetCompletedSettlements.replaceChildren();
  const settledKeys = new Set(budget.settledTransfers || []);
  if (!actualExpenseEntries.length) {
    travelBudgetSettlementStatus.textContent = "Add actual costs before settling up.";
  } else if (!allPayersRecorded) {
    travelBudgetSettlementStatus.textContent = "Choose who paid each actual cost to calculate suggested transfers.";
  } else {
    const balances = getTravelActualBalances(budget, travelers);
    const originalPlan = createTravelSettlementPlan(balances);
    const completed = originalPlan.filter((transfer) => settledKeys.has(transfer.key));
    completed.forEach((transfer) => {
      balances[transfer.from] += transfer.cents;
      balances[transfer.to] -= transfer.cents;
    });
    const outstanding = createTravelSettlementPlan(balances);
    const appendTransfer = (transfer, list, isSettled) => {
      const row = document.createElement("li");
      const description = document.createElement("span");
      description.textContent = `${travelerNames[transfer.from]} pays ${travelerNames[transfer.to]} ${formatBudgetAmount(transfer.cents / 100, budget.currency)}`;
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = isSettled ? "Undo" : "Mark settled";
      button.setAttribute("aria-label", `${isSettled ? "Undo settled payment" : "Mark payment settled"}: ${description.textContent}`);
      button.addEventListener("click", () => updateTravelSettlement(transfer.key, !isSettled));
      row.append(description, button);
      list.append(row);
    };
    outstanding.forEach((transfer) => appendTransfer(transfer, travelBudgetSettlementList, false));
    completed.forEach((transfer) => appendTransfer(transfer, travelBudgetCompletedSettlements, true));
    travelBudgetCompletedHeading.hidden = completed.length === 0;
    travelBudgetSettlementStatus.textContent = outstanding.length
      ? `${outstanding.length} payment${outstanding.length === 1 ? "" : "s"} remaining. These are suggestions only; no money moves.`
      : completed.length
        ? "All suggested payments are marked settled. No money was moved by Handy."
        : "Everyone is settled up. No transfer is needed.";
  }
  travelBudgetCompletedHeading.hidden = travelBudgetCompletedSettlements.childElementCount === 0;
  travelExpenseParticipantOptions.replaceChildren();
  travelerNames.forEach((name, index) => {
    const label = document.createElement("label");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.name = "travelExpenseParticipant";
    checkbox.value = String(index);
    checkbox.checked = true;
    checkbox.disabled = !activeTrip;
    checkbox.disabled = !activeTrip;
    label.append(checkbox, document.createTextNode(name));
    travelExpenseParticipantOptions.append(label);
  });
  const actualEntries = budget.expenses.filter((expense) => expense.actualEntered);
  const comparedEstimate = actualEntries.reduce((sum, expense) => sum + (expense.estimatedAmount ?? expense.amount), 0);
  const comparedActual = actualEntries.reduce((sum, expense) => sum + expense.amount, 0);
  if (actualEntries.length) {
    const variance = comparedActual - comparedEstimate;
    travelBudgetVariance.textContent = variance > 0
      ? `Over by ${formatBudgetAmount(variance, budget.currency)}`
      : variance < 0
        ? `Under by ${formatBudgetAmount(Math.abs(variance), budget.currency)}`
        : "On estimate";
    travelBudgetVarianceCard.dataset.variance = variance > 0 ? "over" : variance < 0 ? "under" : "even";
    travelBudgetVarianceDetail.textContent = `Based on ${actualEntries.length} of ${budget.expenses.length} recorded costs.`;
  } else {
    travelBudgetVariance.textContent = "No actuals yet";
    travelBudgetVarianceCard.dataset.variance = "pending";
    travelBudgetVarianceDetail.textContent = "Enter actual costs to compare.";
  }
  const usage = budget.limit > 0 ? Math.min(100, Math.max(0, (spent / budget.limit) * 100)) : 0;
  travelBudgetProgressBar.style.width = `${usage}%`;
  travelBudgetProgress.setAttribute("aria-valuenow", String(Math.round(usage)));
  travelBudgetProgress.classList.toggle("over-budget", spent > budget.limit && budget.limit > 0);
  travelExpenseList.replaceChildren();
  const categoryTotals = new Map();
  budget.expenses.forEach((expense) => {
    const totals = categoryTotals.get(expense.category) || { estimated: 0, actual: 0, actualCount: 0, expenseCount: 0 };
    totals.estimated += expense.estimatedAmount ?? expense.amount;
    totals.expenseCount += 1;
    if (expense.actualEntered) {
      totals.actual += expense.amount;
      totals.actualCount += 1;
    }
    categoryTotals.set(expense.category, totals);
  });
  const categoryLabels = {
    transport: "Transport",
    lodging: "Lodging",
    food: "Food",
    activities: "Activities",
    shopping: "Shopping",
    other: "Other"
  };
  const categoryLimits = budget.categoryLimits || {};
  travelCategoryLimitAmount.value = categoryLimits[travelCategoryLimitCategory.value] === undefined
    ? ""
    : String(categoryLimits[travelCategoryLimitCategory.value]);
  travelCategoryLimitList.replaceChildren();
  Object.entries(categoryLimits).forEach(([category, limit]) => {
    const totals = categoryTotals.get(category) || { estimated: 0, actual: 0, actualCount: 0, expenseCount: 0 };
    const item = document.createElement("li");
    const label = document.createElement("strong");
    label.textContent = `${categoryLabels[category] || category}: limit ${formatBudgetAmount(limit, budget.currency)}`;
    const detail = document.createElement("span");
    detail.textContent = `Est. ${formatBudgetAmount(totals.estimated, budget.currency)} · Actual ${formatBudgetAmount(totals.actual, budget.currency)}`;
    item.append(label, detail);
    travelCategoryLimitList.append(item);
  });
  travelExpenseCategoryList.replaceChildren();
  travelExpenseBreakdownEmpty.hidden = categoryTotals.size > 0;
  [...categoryTotals.entries()]
    .sort(([, totalsA], [, totalsB]) => totalsB.actual - totalsA.actual || totalsB.estimated - totalsA.estimated)
    .forEach(([category, totals]) => {
      const percentage = spent > 0 ? (totals.actual / spent) * 100 : 0;
      const item = document.createElement("li");
      item.className = "travel-expense-category";
      item.dataset.category = category;
      const label = document.createElement("span");
      label.textContent = categoryLabels[category] || category;
      const bar = document.createElement("div");
      bar.className = "travel-expense-category-bar";
      bar.setAttribute("role", "progressbar");
      bar.setAttribute("aria-label", `${label.textContent} spending`);
      bar.setAttribute("aria-valuemin", "0");
      bar.setAttribute("aria-valuemax", "100");
      bar.setAttribute("aria-valuenow", String(Math.round(percentage)));
      const barFill = document.createElement("span");
      barFill.style.width = `${percentage}%`;
      bar.append(barFill);
      const costs = document.createElement("div");
      costs.className = "travel-expense-category-costs";
      const total = document.createElement("strong");
      total.textContent = `Est. ${formatBudgetAmount(totals.estimated, budget.currency)} · Actual ${formatBudgetAmount(totals.actual, budget.currency)}`;
      const detail = document.createElement("small");
      detail.textContent = `Actual recorded for ${totals.actualCount} of ${totals.expenseCount} costs`;
      costs.append(total, detail);
      const categoryLimit = categoryLimits[category];
      if (categoryLimit !== undefined) {
        const warning = document.createElement("small");
        if (totals.actual > categoryLimit) {
          warning.textContent = `Actual spending exceeds the ${formatBudgetAmount(categoryLimit, budget.currency)} limit.`;
          warning.className = "over";
          item.dataset.limitState = "over";
        } else if (totals.estimated > categoryLimit) {
          warning.textContent = `Estimate exceeds the ${formatBudgetAmount(categoryLimit, budget.currency)} limit.`;
          warning.className = "over";
          item.dataset.limitState = "over";
        } else if (totals.actualCount < totals.expenseCount) {
          warning.textContent = `Within limit so far; ${totals.expenseCount - totals.actualCount} cost${totals.expenseCount - totals.actualCount === 1 ? "" : "s"} pending.`;
          warning.className = "pending";
          item.dataset.limitState = "pending";
        } else {
          warning.textContent = `Within ${formatBudgetAmount(categoryLimit, budget.currency)} limit.`;
          warning.className = "within";
          item.dataset.limitState = "within";
        }
        costs.append(warning);
      }
      item.append(label, bar, costs);
      travelExpenseCategoryList.append(item);
    });
  const dailyTotals = new Map();
  const itineraryByDay = new Map();
  (activeTrip?.itinerary || []).forEach((event) => {
    const eventDay = typeof event.dateTime === "string" ? event.dateTime.slice(0, 10) : "";
    if (!eventDay) return;
    const events = itineraryByDay.get(eventDay) || [];
    events.push(event);
    itineraryByDay.set(eventDay, events);
  });
  budget.expenses.forEach((expense) => {
    const day = expense.date || "";
    const totals = dailyTotals.get(day) || { estimated: 0, actual: 0, actualCount: 0, expenseCount: 0, entries: [] };
    totals.estimated += expense.estimatedAmount ?? expense.amount;
    totals.expenseCount += 1;
    if (expense.actualEntered) {
      totals.actual += expense.amount;
      totals.actualCount += 1;
    }
    totals.entries.push(expense);
    dailyTotals.set(day, totals);
  });
  travelExpenseDailyList.replaceChildren();
  travelExpenseDailyEmpty.hidden = dailyTotals.size > 0;
  [...dailyTotals.entries()]
    .sort(([dayA], [dayB]) => dayA && dayB ? dayA.localeCompare(dayB) : dayA ? -1 : dayB ? 1 : 0)
    .forEach(([day, totals]) => {
      const row = document.createElement("li");
      const disclosure = document.createElement("details");
      disclosure.className = "travel-expense-day";
      const summary = document.createElement("summary");
      const label = document.createElement("strong");
      label.textContent = day ? formatTripDate(day) : "Date not set";
      const amounts = document.createElement("span");
      amounts.textContent = `Est. ${formatBudgetAmount(totals.estimated, budget.currency)} · Actual ${formatBudgetAmount(totals.actual, budget.currency)}`;
      const detail = document.createElement("small");
      detail.textContent = `Actual recorded for ${totals.actualCount} of ${totals.expenseCount} costs`;
      const summaryCopy = document.createElement("span");
      summaryCopy.className = "travel-expense-day-summary-copy";
      summaryCopy.append(label, amounts, detail);
      summary.append(summaryCopy);
      const itineraryEvents = day ? itineraryByDay.get(day) || [] : [];
      if (itineraryEvents.length) {
        const itinerarySection = document.createElement("div");
        itinerarySection.className = "travel-expense-day-itinerary";
        const heading = document.createElement("strong");
        heading.textContent = "Itinerary that day";
        const eventsList = document.createElement("ul");
        itineraryEvents
          .slice()
          .sort((eventA, eventB) => eventA.dateTime.localeCompare(eventB.dateTime))
          .forEach((event) => {
            const eventItem = document.createElement("li");
            const eventTitle = document.createElement("strong");
            eventTitle.textContent = event.title;
            const eventDetails = document.createElement("span");
            eventDetails.textContent = [formatItineraryDateTime(event.dateTime), event.location].filter(Boolean).join(" · ");
            eventItem.append(eventTitle, eventDetails);
            eventsList.append(eventItem);
          });
        itinerarySection.append(heading, eventsList);
        disclosure.append(summary, itinerarySection);
      } else {
        disclosure.append(summary);
      }
      const costs = document.createElement("ul");
      costs.className = "travel-expense-day-costs";
      totals.entries.forEach((expense) => {
        const cost = document.createElement("li");
        const name = document.createElement("strong");
        name.textContent = expense.title;
        const category = document.createElement("span");
        category.textContent = categoryLabels[expense.category] || expense.category;
        const amount = document.createElement("span");
        amount.textContent = `Est. ${formatBudgetAmount(expense.estimatedAmount ?? expense.amount, budget.currency)} · Actual ${expense.actualEntered ? formatBudgetAmount(expense.amount, budget.currency) : "not entered"}`;
        cost.append(name, category, amount);
        costs.append(cost);
      });
      disclosure.append(costs);
      row.append(disclosure);
      travelExpenseDailyList.append(row);
    });
  if (activeTrip && budget.expenses.length === 0) {
    const empty = document.createElement("li");
    empty.className = "travel-expense-empty";
    empty.textContent = "No costs recorded yet. Add one when planning or after you pay.";
    travelExpenseList.append(empty);
  }
  budget.expenses.forEach((expense) => {
    const item = document.createElement("li");
    item.className = "travel-expense-item";
    const copy = document.createElement("div");
    copy.className = "travel-expense-copy";
    const title = document.createElement("strong");
    title.textContent = expense.title;
    const category = document.createElement("span");
    const transportTypeLabels = {
      "own-car": "Own car",
      "public-transit": "Public transport",
      boat: "Boat / ferry",
      taxi: "Taxi / rideshare",
      other: "Other transport"
    };
    const transportLabel = expense.category === "transport" && expense.transportType && expense.transportType !== "manual"
      ? ` · ${transportTypeLabels[expense.transportType] || "Transport"}`
      : "";
    category.textContent = `${categoryLabels[expense.category] || expense.category}${transportLabel} · est. ${formatBudgetAmount(expense.estimatedAmount ?? expense.amount, budget.currency)}`;
    copy.append(title, category);
    if (expense.date) {
      const expenseDate = document.createElement("span");
      expenseDate.className = "travel-expense-date";
      expenseDate.textContent = formatTripDate(expense.date);
      copy.append(expenseDate);
    }
    const varianceLabel = document.createElement("span");
    varianceLabel.className = "travel-expense-variance";
    if (expense.actualEntered) {
      const difference = expense.amount - (expense.estimatedAmount ?? expense.amount);
      varianceLabel.classList.add(difference > 0 ? "over" : difference < 0 ? "under" : "even");
      varianceLabel.textContent = difference > 0
        ? `Over estimate by ${formatBudgetAmount(difference, budget.currency)}`
        : difference < 0
          ? `Under estimate by ${formatBudgetAmount(Math.abs(difference), budget.currency)}`
          : "On estimate";
    } else {
      varianceLabel.textContent = "Actual not entered";
    }
    copy.append(varianceLabel);
    const payer = document.createElement("select");
    payer.className = "travel-expense-payer";
    payer.setAttribute("aria-label", `Who paid for ${expense.title}`);
    const noPayer = document.createElement("option");
    noPayer.value = "";
    noPayer.textContent = "Who paid? (optional)";
    payer.append(noPayer);
    travelerNames.forEach((name, index) => {
      const option = document.createElement("option");
      option.value = String(index);
      option.textContent = name;
      payer.append(option);
    });
    payer.value = Number.isInteger(expense.paidBy) ? String(expense.paidBy) : "";
    payer.addEventListener("change", () => {
      const paidBy = payer.value === "" ? null : Number(payer.value);
      const currentBudget = getActiveBudget();
      persistActiveBudget({
        ...currentBudget,
        expenses: currentBudget.expenses.map((entry) => entry.id === expense.id ? { ...entry, paidBy } : entry)
      });
    });
    copy.append(payer);
    const editPanel = document.createElement("div");
    editPanel.className = "travel-expense-editor";
    editPanel.hidden = true;
    const makeEditorField = (labelText, control) => {
      const label = document.createElement("label");
      label.append(document.createTextNode(labelText), control);
      return label;
    };
    const editTitle = document.createElement("input");
    editTitle.type = "text";
    editTitle.maxLength = 80;
    editTitle.value = expense.title;
    editTitle.setAttribute("aria-label", `Edit title for ${expense.title}`);
    const editDate = document.createElement("input");
    editDate.type = "date";
    editDate.value = expense.date || "";
    editDate.setAttribute("aria-label", `Edit date for ${expense.title}`);
    const editEstimate = document.createElement("input");
    editEstimate.type = "number";
    editEstimate.min = "0";
    editEstimate.max = "100000000";
    editEstimate.step = "0.01";
    editEstimate.value = String(expense.estimatedAmount ?? expense.amount);
    editEstimate.setAttribute("aria-label", `Edit estimate for ${expense.title}`);
    const editCategory = document.createElement("select");
    Object.entries(categoryLabels).forEach(([value, name]) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = name;
      editCategory.append(option);
    });
    editCategory.value = expense.category;
    editCategory.setAttribute("aria-label", `Edit category for ${expense.title}`);
    const editTransport = document.createElement("select");
    [["manual", "Manual estimate"], ["own-car", "Own car"], ["public-transit", "Public transport"], ["boat", "Boat or ferry"], ["taxi", "Taxi or rideshare"], ["other", "Other transport"]]
      .forEach(([value, name]) => {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = name;
        editTransport.append(option);
      });
    editTransport.value = expense.transportType || "manual";
    editTransport.setAttribute("aria-label", `Edit transport type for ${expense.title}`);
    const editParticipants = document.createElement("div");
    editParticipants.className = "travel-expense-edit-participants";
    const participantSet = new Set(expense.participants || travelerNames.map((_, index) => index));
    travelerNames.forEach((name, index) => {
      const label = document.createElement("label");
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.value = String(index);
      checkbox.checked = participantSet.has(index);
      label.append(checkbox, document.createTextNode(name));
      editParticipants.append(label);
    });
    editPanel.append(
      makeEditorField("Cost name", editTitle),
      makeEditorField("Date (optional)", editDate),
      makeEditorField("Estimated cost", editEstimate),
      makeEditorField("Category", editCategory),
      makeEditorField("Transport type", editTransport),
      makeEditorField("Shared by", editParticipants)
    );
    const editActions = document.createElement("div");
    editActions.className = "travel-expense-editor-actions";
    const saveEdit = document.createElement("button");
    saveEdit.type = "button";
    saveEdit.textContent = "Save changes";
    const cancelEdit = document.createElement("button");
    cancelEdit.type = "button";
    cancelEdit.textContent = "Cancel";
    editActions.append(saveEdit, cancelEdit);
    editPanel.append(editActions);
    const actions = document.createElement("div");
    actions.className = "travel-expense-actions";
    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.className = "travel-expense-edit-button";
    editButton.textContent = "Edit";
    editButton.setAttribute("aria-label", `Edit ${expense.title}`);
    editButton.addEventListener("click", () => {
      editPanel.hidden = false;
      editButton.hidden = true;
      editTitle.focus();
    });
    cancelEdit.addEventListener("click", () => {
      editPanel.hidden = true;
      editButton.hidden = false;
    });
    saveEdit.addEventListener("click", () => {
      const titleValue = editTitle.value.trim();
      const estimateValue = Number(editEstimate.value);
      const participants = [...editParticipants.querySelectorAll('input[type="checkbox"]:checked')]
        .map((checkbox) => Number(checkbox.value));
      if (!titleValue || titleValue.length > 80) {
    travelBudgetStatus.textContent = "Enter a cost name up to 80 characters.";
        editTitle.focus();
        return;
      }
      if (!Number.isFinite(estimateValue) || estimateValue < 0 || estimateValue > 100000000) {
        travelBudgetStatus.textContent = "Enter a valid estimate from 0 to 100,000,000.";
        editEstimate.focus();
        return;
      }
      if (!participants.length) {
        travelBudgetStatus.textContent = "Choose at least one traveler to share this cost.";
        return;
      }
      const currentBudget = getActiveBudget();
      persistActiveBudget({
        ...currentBudget,
        expenses: currentBudget.expenses.map((entry) => entry.id === expense.id ? {
          ...entry,
          title: titleValue,
          date: editDate.value,
          estimatedAmount: estimateValue,
          category: editCategory.value,
          participants,
          ...(editCategory.value === "transport" ? { transportType: editTransport.value } : { transportType: undefined, transportDetails: undefined }),
          ...(editCategory.value === "transport" && editTransport.value !== "own-car" ? { transportDetails: undefined } : {})
        } : entry)
      });
      travelBudgetStatus.textContent = `Updated "${titleValue}".`;
    });
    const amount = document.createElement("input");
    amount.className = "travel-expense-actual-input";
    amount.type = "number";
    amount.min = "0";
    amount.step = "0.01";
    amount.value = expense.actualEntered ? String(expense.amount) : "";
    amount.placeholder = "Not paid";
    amount.setAttribute("aria-label", `Actual paid for ${expense.title}`);
    amount.title = `Actual paid (${budget.currency}); update this after the trip`;
    amount.addEventListener("change", () => {
      const actualEntered = amount.value.trim() !== "";
      const actualAmount = actualEntered ? Number(amount.value) : 0;
      if (!Number.isFinite(actualAmount) || actualAmount < 0 || actualAmount > 100000000) {
        amount.value = expense.actualEntered ? String(expense.amount) : "";
        travelBudgetStatus.textContent = "Enter a valid actual amount.";
        return;
      }
      const currentBudget = getActiveBudget();
      persistActiveBudget({
        ...currentBudget,
        expenses: currentBudget.expenses.map((entry) => entry.id === expense.id ? { ...entry, amount: actualAmount, actualEntered } : entry)
      });
    });
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "travel-expense-remove";
    remove.setAttribute("aria-label", `Remove ${expense.title}`);
    remove.textContent = "×";
    remove.addEventListener("click", () => {
      const removedIndex = budget.expenses.findIndex((entry) => entry.id === expense.id);
      if (!persistActiveBudget({
        ...budget,
        expenses: budget.expenses.filter((entry) => entry.id !== expense.id)
      })) return;
      showToast(`Removed "${expense.title}".`, {
        label: "Undo",
        onClick: () => {
          const restoredBudget = getActiveBudget();
          const restoredExpenses = [...restoredBudget.expenses];
          restoredExpenses.splice(Math.max(0, removedIndex), 0, expense);
          persistActiveBudget({ ...restoredBudget, expenses: restoredExpenses });
          showToast("Expense restored.");
        }
      });
    });
    actions.append(editButton, remove);
    item.append(copy, amount, actions, editPanel);
    travelExpenseList.append(item);
  });
  const isReady = Boolean(activeTrip);
  [
    travelBudgetLimit,
    travelBudgetCurrency,
    travelBudgetTravelers,
    travelBudgetTravelerNames,
    travelCategoryLimitCategory,
    travelCategoryLimitAmount,
    saveTravelCategoryLimitButton,
    travelExpenseTitle,
    travelExpenseDate,
    travelExpenseEstimate,
    travelExpenseAmount,
    travelExpenseCategory,
    travelExpenseTransportType,
    addTravelExpense
  ].forEach((element) => { element.disabled = !isReady; });
  updateTravelTransportEstimator();
  travelBudgetStatus.textContent = isReady
    ? `${budget.expenses.length} cost${budget.expenses.length === 1 ? "" : "s"} recorded · manual tracking only`
    : "Save the trip before tracking costs.";
  renderTripSetupGuide();
}

function updateTravelSettlement(key, settled) {
  const budget = getActiveBudget();
  const settledTransfers = new Set(budget.settledTransfers || []);
  if (settled) settledTransfers.add(key);
  else settledTransfers.delete(key);
  persistActiveBudget({ ...budget, settledTransfers: [...settledTransfers] });
}

async function copyTravelSettlementSummary() {
  const activeTrip = getActiveTravelKit();
  const budget = getActiveBudget();
  if (!activeTrip) return;
  const travelerNames = getBudgetTravelerNames(budget);
  const balances = getTravelActualBalances(budget, travelerNames.length);
  const originalPlan = createTravelSettlementPlan(balances);
  const settledKeys = new Set(budget.settledTransfers || []);
  const settled = originalPlan.filter((transfer) => settledKeys.has(transfer.key));
  settled.forEach((transfer) => {
    balances[transfer.from] += transfer.cents;
    balances[transfer.to] -= transfer.cents;
  });
  const pending = createTravelSettlementPlan(balances);
  const formatTransfer = (transfer) => `${travelerNames[transfer.from]} pays ${travelerNames[transfer.to]} ${formatBudgetAmount(transfer.cents / 100, budget.currency)}`;
  const lines = [
    `${activeTrip.name} · settlement summary`,
    "",
    "Still to settle:",
    ...(pending.length ? pending.map((transfer) => `• ${formatTransfer(transfer)}`) : ["• No payments remaining."]),
    ...(settled.length ? ["", "Marked settled:", ...settled.map((transfer) => `• ${formatTransfer(transfer)}`)] : []),
    "",
    "Suggested split only. No money was moved by UseHandy."
  ];
  try {
    if (!navigator.clipboard?.writeText) throw new Error("Clipboard access is unavailable.");
    await navigator.clipboard.writeText(lines.join("\n"));
    travelBudgetSettlementCopyStatus.textContent = "Settlement summary copied.";
  } catch {
    travelBudgetSettlementCopyStatus.textContent = "Could not copy. Check clipboard permissions and try again.";
  }
}

copyTravelSettlementSummaryButton.addEventListener("click", copyTravelSettlementSummary);

travelBudgetLimit.addEventListener("change", () => {
  const budget = getActiveBudget();
  const limit = Number(travelBudgetLimit.value);
  if (!Number.isFinite(limit) || limit < 0) {
    travelBudgetStatus.textContent = "Enter a valid budget.";
    return;
  }
  persistActiveBudget({ ...budget, limit });
});

travelBudgetCurrency.addEventListener("change", () => {
  persistActiveBudget({ ...getActiveBudget(), currency: travelBudgetCurrency.value });
});

travelBudgetTravelers.addEventListener("change", () => {
  const travelers = Number(travelBudgetTravelers.value);
  if (!Number.isInteger(travelers) || travelers < 1 || travelers > 100) {
    travelBudgetStatus.textContent = "Enter a whole number of travelers from 1 to 100.";
    travelBudgetTravelers.value = String(getActiveBudget().travelers || 1);
    return;
  }
  const budget = getActiveBudget();
  const expenses = budget.expenses.map((expense) => {
    const participants = (expense.participants || Array.from({ length: budget.travelers || 1 }, (_, index) => index))
      .filter((index) => index < travelers);
    return {
      ...expense,
      participants: participants.length ? participants : [0],
      paidBy: Number.isInteger(expense.paidBy) && expense.paidBy < travelers ? expense.paidBy : null
    };
  });
  persistActiveBudget({ ...budget, travelers, expenses });
  travelBudgetStatus.textContent = "Traveler count updated; expense splits were adjusted to the remaining travelers.";
});

travelCategoryLimitCategory.addEventListener("change", () => {
  const limit = getActiveBudget().categoryLimits?.[travelCategoryLimitCategory.value];
  travelCategoryLimitAmount.value = limit === undefined ? "" : String(limit);
});

saveTravelCategoryLimitButton.addEventListener("click", () => {
  if (!getActiveTravelKit()) return;
  const category = travelCategoryLimitCategory.value;
  const categoryLimits = { ...getActiveBudget().categoryLimits };
  if (travelCategoryLimitAmount.value.trim() === "") {
    delete categoryLimits[category];
    persistActiveBudget({ ...getActiveBudget(), categoryLimits });
    travelCategoryLimitStatus.textContent = `Removed the ${category} limit.`;
    return;
  }
  const limit = Number(travelCategoryLimitAmount.value);
  if (!Number.isFinite(limit) || limit < 0 || limit > 100000000) {
    travelCategoryLimitStatus.textContent = "Enter a valid limit from 0 to 100,000,000.";
    return;
  }
  categoryLimits[category] = limit;
  persistActiveBudget({ ...getActiveBudget(), categoryLimits });
  travelCategoryLimitStatus.textContent = `Saved the ${category} limit at ${formatBudgetAmount(limit, getActiveBudget().currency)}.`;
});

travelBudgetTravelerNames.addEventListener("change", () => {
  const budget = getActiveBudget();
  const travelerNames = travelBudgetTravelerNames.value.split(",")
    .map((name) => name.trim().slice(0, 60))
    .filter(Boolean)
    .slice(0, budget.travelers || 1);
  persistActiveBudget({ ...budget, travelerNames });
});

function addTravelBudgetExpense() {
  const activeTrip = getActiveTravelKit();
  if (!activeTrip) return;
  const title = travelExpenseTitle.value.trim();
  const estimatedAmount = Number(travelExpenseEstimate.value);
  const amount = travelExpenseAmount.value.trim() === "" ? 0 : Number(travelExpenseAmount.value);
  if (!title) {
    travelBudgetStatus.textContent = "Enter a cost name.";
    return;
  }
  if (!Number.isFinite(estimatedAmount) || estimatedAmount < 0 || estimatedAmount > 100000000) {
    travelBudgetStatus.textContent = "Enter a valid estimated cost.";
    return;
  }
  if (!Number.isFinite(amount) || amount < 0 || amount > 100000000) {
    travelBudgetStatus.textContent = "Enter a valid actual amount.";
    return;
  }
  const budget = getActiveBudget();
  if (budget.expenses.length >= maximumBudgetExpenses) {
    travelBudgetStatus.textContent = `You can track up to ${maximumBudgetExpenses} trip costs.`;
    return;
  }
  const participants = [...travelExpenseParticipantOptions.querySelectorAll('input[name="travelExpenseParticipant"]:checked')]
    .map((checkbox) => Number(checkbox.value));
  if (!participants.length) {
    travelBudgetStatus.textContent = "Choose at least one traveler to split this cost.";
    return;
  }
  const carDistanceKm = Number(travelCarDistance.value);
  const carFuelEfficiency = Number(travelCarEfficiency.value);
  const carFuelPrice = Number(travelCarFuelPrice.value);
  const carExtras = travelCarExtras.value.trim() === "" ? 0 : Number(travelCarExtras.value);
  const hasCarInputs = travelCarDistance.value !== ""
    && travelCarEfficiency.value !== ""
    && travelCarFuelPrice.value !== ""
    && Number.isFinite(carDistanceKm) && carDistanceKm > 0
    && Number.isFinite(carFuelEfficiency) && carFuelEfficiency > 0
    && Number.isFinite(carFuelPrice) && carFuelPrice >= 0
    && Number.isFinite(carExtras) && carExtras >= 0;
  const transportDetails = travelExpenseTransportType.value === "own-car" && hasCarInputs ? {
    distanceKm: carDistanceKm,
    fuelEfficiencyKmPerLiter: carFuelEfficiency,
    fuelPricePerLiter: carFuelPrice,
    extras: carExtras
  } : undefined;
  const expense = {
    id: globalThis.crypto?.randomUUID?.()
      || `expense-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    title,
    date: travelExpenseDate.value,
    amount,
    actualEntered: travelExpenseAmount.value.trim() !== "",
    estimatedAmount,
    participants,
    paidBy: null,
    category: travelExpenseCategory.value,
    ...(travelExpenseCategory.value === "transport" ? {
      transportType: travelExpenseTransportType.value,
      ...(transportDetails ? { transportDetails } : {})
    } : {})
  };
  if (!persistActiveBudget({ ...budget, expenses: [...budget.expenses, expense] })) return;
  travelExpenseTitle.value = "";
  travelExpenseDate.value = "";
  travelExpenseEstimate.value = "";
  travelExpenseAmount.value = "";
  travelCarDistance.value = "";
  travelCarEfficiency.value = "";
  travelCarFuelPrice.value = "";
  travelCarExtras.value = "";
  travelBudgetStatus.textContent = "Estimated cost added. Update actual paid when you know it.";
}

function updateTravelTransportEstimator() {
  const isTransport = travelExpenseCategory.value === "transport";
  travelExpenseTransportType.disabled = !isTransport || !getActiveTravelKit();
  travelCarEstimator.hidden = !isTransport || travelExpenseTransportType.value !== "own-car";
  if (travelCarEstimator.hidden) return;
  const distanceKm = Number(travelCarDistance.value);
  const fuelEfficiency = Number(travelCarEfficiency.value);
  const fuelPrice = Number(travelCarFuelPrice.value);
  const extras = travelCarExtras.value.trim() === "" ? 0 : Number(travelCarExtras.value);
  if (!(distanceKm > 0) || !(fuelEfficiency > 0) || !(fuelPrice >= 0) || !(extras >= 0)) {
    travelCarEstimateStatus.textContent = "Enter distance, fuel efficiency, and fuel price to calculate an estimate.";
    return;
  }
  const estimate = (distanceKm / fuelEfficiency) * fuelPrice + extras;
  if (!Number.isFinite(estimate) || estimate > 100000000) {
    travelCarEstimateStatus.textContent = "Those values are too large to calculate.";
    return;
  }
  travelExpenseEstimate.value = estimate.toFixed(2);
  travelCarEstimateStatus.textContent = `Estimated fuel, tolls, and parking: ${formatBudgetAmount(estimate, travelBudgetCurrency.value)}. Uses the fuel price you entered, not live market data.`;
}

[travelExpenseCategory, travelExpenseTransportType].forEach((element) => {
  element.addEventListener("change", updateTravelTransportEstimator);
});
[travelCarDistance, travelCarEfficiency, travelCarFuelPrice, travelCarExtras].forEach((element) => {
  element.addEventListener("input", updateTravelTransportEstimator);
});
travelBudgetCurrency.addEventListener("change", updateTravelTransportEstimator);

document.querySelectorAll("[data-transport-preset]").forEach((button) => {
  button.addEventListener("click", () => {
    travelExpenseTitle.value = button.dataset.transportPreset;
    travelExpenseCategory.value = "transport";
    travelExpenseTransportType.value = button.dataset.transportType;
    travelExpenseEstimate.value = "";
    travelExpenseAmount.value = "";
    travelCarDistance.value = "";
    travelCarEfficiency.value = "";
    travelCarFuelPrice.value = "";
    travelCarExtras.value = "";
    travelExpenseCategory.dispatchEvent(new Event("change", { bubbles: true }));
    travelExpenseTransportType.dispatchEvent(new Event("change", { bubbles: true }));
    updateTravelTransportEstimator();
    travelExpenseEstimate.focus();
    travelBudgetStatus.textContent = `Added ${button.dataset.transportPreset} to the expense form. Enter the estimate and choose who shares it.`;
  });
});

let travelKitSaveInProgress = false;
travelKitForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (travelKitSaveInProgress) return;
  let trip;
  try {
    trip = validateTravelKit(getTravelKitFormValues());
  } catch (error) {
    travelKitStatus.textContent = error.message;
    return;
  }
  const existingTrip = getActiveTravelKit();
  if (!existingTrip) {
    travelKitSaveInProgress = true;
    try {
      const limit = travelKitStore.trips.length < maximumFreeTravelKits
        ? maximumFreeTravelKits
        : await getTravelKitLimit();
      if (travelKitStore.trips.length >= limit) {
        travelKitStatus.textContent = limit === maximumFreeTravelKits
          ? `Free accounts can save up to ${maximumFreeTravelKits} trips. Upgrade to Premium for up to ${maximumTravelKits}.`
          : `Premium accounts can save up to ${maximumTravelKits} trips.`;
        return;
      }
    } catch (error) {
      console.error("Could not verify the saved-trip limit.", error);
      travelKitStatus.textContent = error.message || "Could not verify the saved-trip limit. Try again.";
      return;
    } finally {
      travelKitSaveInProgress = false;
    }
  }
  const id = existingTrip?.id || createTravelKitId();
  const savedTrip = {
    id,
    ...trip,
    ...(existingTrip?.completedAt ? { completedAt: existingTrip.completedAt } : {}),
    checklist: existingTrip?.checklist || (
      travelKitDraftChecklist.length
        ? travelKitDraftChecklist
        : activeTravelPlanningSuggestion
          ? travelChecklistTemplates.essentials
            .map((item) => createChecklistItem(item))
            .filter(Boolean)
          : []
    ),
    itinerary: existingTrip?.itinerary || [],
    budget: existingTrip?.budget || {
      limit: 0,
      currency: trip.destinationCurrency || trip.homeCurrency || "USD",
      expenses: []
    }
  };
  const trips = existingTrip
    ? travelKitStore.trips.map((item) => item.id === id ? savedTrip : item)
    : [...travelKitStore.trips, savedTrip];
  if (!persistTravelKitStore({ activeId: id, trips })) return;
  clearTravelKitDraftForCurrentTrip();
  activeTravelKitId = id;
  travelKitPanel.classList.toggle("is-first-trip", false);
  travelKitOpenPanel.hidden = false;
  travelKitRegionalDetails.open = true;
  travelKitPlanningDetails.open = true;
  travelKitDraftChecklist = [];
  travelKitDraftDirty = false;
  renderTravelKitSelector();
  setTravelKitFormValues(savedTrip);
  renderTravelChecklist();
  renderTravelItinerary();
  renderTravelBudget();
  updateTravelKitActions();
  window.renderTripItineraryNotes?.();
  window.renderTripItineraryDays?.();
  travelKitStatus.textContent = "Saved just now on this device. Sign in and sync to use this trip on another device.";
});

function handleTravelKitFormChange() {
  clearSecureTripLink();
  if (!getActiveTravelKit()) travelKitDraftDirty = true;
  updateTravelKitActions();
  scheduleTravelKitDraftSave();
}

travelKitForm.addEventListener("input", handleTravelKitFormChange);
travelKitForm.addEventListener("change", handleTravelKitFormChange);
document.querySelector("#travelKitCountry").addEventListener("input", () => {
  updateTravelRegionSuggestions();
  updateTravelPlanningSuggestion();
});
document.querySelector("#travelKitRegion").addEventListener("input", () => {
  updateTravelCitySuggestions();
  updateTravelPlanningSuggestion();
});
document.querySelector("#travelKitDestination").addEventListener("input", applyTravelCitySuggestion);
document.querySelector("#travelKitHomeCurrency").addEventListener("change", updateTravelPlanningSuggestion);
document.querySelector("#travelKitDestinationCurrency").addEventListener("change", () => {
  travelPlanningManualChoices.destinationCurrency = true;
  updateTravelPlanningSuggestion();
});
document.querySelector("#travelKitTimeZone").addEventListener("change", () => {
  travelPlanningManualChoices.timeZone = true;
  updateTravelPlanningSuggestion();
});
document.querySelector("#travelKitStartDate").addEventListener("change", () => {
  updateTripDateSummary();
  handleTravelKitFormChange();
});
document.querySelector("#travelKitEndDate").addEventListener("change", () => {
  updateTripDateSummary();
  handleTravelKitFormChange();
});
travelKitSelector.addEventListener("change", () => selectTravelKit(travelKitSelector.value));
travelKitViewFilter.addEventListener("change", applyTravelKitViewFilter);
completeTravelKitButton.addEventListener("click", () => {
  setActiveTravelKitCompleted(!getActiveTravelKit()?.completedAt);
});
window.addEventListener("pagehide", saveTravelKitDraftNow);
document.querySelector("#openTravelKitAccount").addEventListener("click", () => {
  document.querySelector("#accountButton")?.click();
});
document.querySelector("#openTravelKitBackup").addEventListener("click", () => {
  const backupSettings = document.querySelector(".backup-settings");
  backupSettings.open = true;
  backupSettings.scrollIntoView({ behavior: "smooth", block: "center" });
  document.querySelector("#exportSettingsBackup").focus({ preventScroll: true });
});
arrivalModeToggle.addEventListener("click", () => {
  setArrivalModeOpen(!arrivalModeOpen);
  if (arrivalModeOpen) arrivalModeClose.focus({ preventScroll: true });
});
arrivalModeClose.addEventListener("click", () => {
  setArrivalModeOpen(false);
  arrivalModeToggle.focus({ preventScroll: true });
});
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || !arrivalModeOpen || !arrivalMode.contains(document.activeElement)) return;
  setArrivalModeOpen(false);
  arrivalModeToggle.focus({ preventScroll: true });
});
arrivalModeCopyLocation.addEventListener("click", async () => {
  const location = arrivalModeEventLocation.textContent;
  if (!location) return;
  try {
    await copyText(location);
    showToast("Address copied.");
  } catch (error) {
    console.error("Could not copy the Arrival Mode address.", error);
    window.prompt("Copy this address:", location);
  }
});
arrivalModeShareCard.addEventListener("click", () => previewActiveTripShare({ arrivalCard: true }));
shareArrivalCardFromPreview.addEventListener("click", async () => {
  await shareActiveTrip({ arrivalCard: true });
  if (travelSharePreview.open) travelSharePreview.close();
});
saveSharedArrivalOfflineButton.addEventListener("click", updateSaveArrivalOfflinePreview);
includeArrivalTripNoteOffline.addEventListener("change", () => {
  const payload = currentSharedArrivalOfflineRecord?.payload;
  const includeNote = includeArrivalTripNoteOffline.checked && Boolean(payload?.q);
  saveArrivalOfflineNotePreviewSection.hidden = !includeNote;
  saveArrivalOfflineNotePreview.textContent = includeNote ? payload.q : "";
  const saved = readSavedArrivalOfflineRecord();
  const keepLocalEdits = saved
    && saved.payload.n === payload?.n
    && saved.payload.d === payload?.d
    && saved.localEdits;
  saveArrivalOfflinePrivacy.textContent = `This copy stays on this device and does not change the shared link. ${includeNote ? "The trip note above will be stored." : "The trip note will be excluded."} Private day/activity notes, budget, and packing details are never stored in this arrival card.${keepLocalEdits ? " Existing device-only address/note edits will be kept." : ""}`;
});
document.querySelector("#closeSaveArrivalOfflinePreview").addEventListener("click", () => saveArrivalOfflinePreview.close());
document.querySelector("#cancelSaveArrivalOfflinePreview").addEventListener("click", () => saveArrivalOfflinePreview.close());
document.querySelector("#confirmSaveArrivalOffline").addEventListener("click", saveSharedArrivalOfflineCopy);
openSavedArrivalOfflineButton.addEventListener("click", openSavedArrivalCard);
checkSavedArrivalUpdatesButton.addEventListener("click", checkSavedArrivalCardForUpdates);
replaceSavedArrivalOfflineButton.addEventListener("click", replaceSavedArrivalCardWithLiveUpdate);
editSavedArrivalCardButton.addEventListener("click", openSavedArrivalCardEditor);
document.querySelector("#closeSavedArrivalEdit").addEventListener("click", () => savedArrivalEditDialog.close());
document.querySelector("#cancelSavedArrivalEdit").addEventListener("click", () => savedArrivalEditDialog.close());
document.querySelector("#saveSavedArrivalEdit").addEventListener("click", saveSavedArrivalLocalEdits);
resetSavedArrivalEditsButton.addEventListener("click", resetSavedArrivalLocalEdits);
openSavedArrivalCardFromKit?.addEventListener("click", openSavedArrivalCard);
removeSavedArrivalCardFromKit?.addEventListener("click", removeSavedArrivalOfflineCard);
checkSavedArrivalOfflineReadinessButton?.addEventListener("click", () => {
  void refreshArrivalOfflineReadiness();
});
window.addEventListener("storage", (event) => {
  if (event.key === savedArrivalCardStorageKey) {
    renderSavedArrivalCardShortcut();
    if (currentSharedArrivalOfflineRecord) refreshArrivalOfflineControls();
  }
});
arrivalModeEditChecklist.addEventListener("click", () => {
  document.querySelector("#travelChecklist").scrollIntoView({ behavior: "smooth", block: "center" });
  travelChecklistItem.focus({ preventScroll: true });
});
tripTodayOpenTimeline.addEventListener("click", () => {
  document.querySelector("#travelItinerary").scrollIntoView({ behavior: "smooth", block: "start" });
  travelEventTitle.focus({ preventScroll: true });
});
tripTodayOpenChecklist.addEventListener("click", () => {
  document.querySelector("#travelChecklist").scrollIntoView({ behavior: "smooth", block: "center" });
  travelChecklistItem.focus({ preventScroll: true });
});
tripReadiness.addEventListener("click", (event) => {
  const button = event.target.closest("[data-trip-brief-target]");
  if (!button || !getActiveTravelKit()) return;

  const destinations = {
    dates: { element: document.querySelector("#travelKitStartDate"), panel: travelKitRegionalDetails },
    packing: { element: travelChecklistItem, panel: travelKitPlanningDetails },
    itinerary: { element: travelEventTitle, panel: travelKitPlanningDetails },
    budget: { element: travelBudgetLimit, panel: travelKitPlanningDetails }
  };
  const destination = destinations[button.dataset.tripBriefTarget];
  if (!destination?.element) return;

  if (destination.panel) destination.panel.open = true;
  destination.element.scrollIntoView({ behavior: "smooth", block: "center" });
  destination.element.focus({ preventScroll: true });
});
tripPreflightDate.addEventListener("change", () => saveTripPreflightDate(tripPreflightDate.value));
clearTripPreflightDateButton.addEventListener("click", () => saveTripPreflightDate(""));
tripPreflightChecklist.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-preflight-action]");
  const trip = getActiveTravelKit();
  if (!button || !trip || button.dataset.tripId !== trip.id) return;
  const action = button.dataset.preflightAction;
  if (action === "dates") {
    const startDate = document.querySelector("#travelKitStartDate");
    const endDate = document.querySelector("#travelKitEndDate");
    const target = !startDate.value ? startDate : endDate;
    target.scrollIntoView({ behavior: "smooth", block: "center" });
    target.focus({ preventScroll: true });
  } else if (action === "itinerary") {
    document.querySelector("#travelItinerary").scrollIntoView({ behavior: "smooth", block: "center" });
    travelEventTitle.focus({ preventScroll: true });
  } else if (action === "packing") {
    document.querySelector("#travelChecklist").scrollIntoView({ behavior: "smooth", block: "center" });
    travelChecklistItem.focus({ preventScroll: true });
  } else if (action === "arrival") {
    if (readSavedArrivalOfflineRecord()?.payload.n === trip.name
      && readSavedArrivalOfflineRecord()?.payload.d === getTravelKitDestinationLabel(trip)) {
      openSavedArrivalCard();
      return;
    }
    currentSharedArrivalOfflineRecord = {
      ...makeSharedArrivalOfflineRecord(createArrivalCardPayload(trip), null, new Date().toISOString(), getArrivalCardUrl(trip)),
      isOfflineCopy: false
    };
    updateSaveArrivalOfflinePreview();
  }
});
arrivalModeEditNextEvent.addEventListener("click", () => {
  const eventId = arrivalModeEditNextEvent.dataset.eventId;
  if (!eventId) return;
  setArrivalModeOpen(false);
  editTravelTimelineEvent(eventId);
});
travelChecklistTemplateButtons.forEach((button) => {
  button.addEventListener("click", () => {
    addChecklistItems(travelChecklistTemplates[button.dataset.checklistTemplate] || []);
  });
});
travelChecklistEssentialsFirstButton.addEventListener("click", () => {
  travelChecklistEssentialsFirst = !travelChecklistEssentialsFirst;
  renderTravelChecklist();
});
tripSetupGuideDismiss.addEventListener("click", () => {
  const reminderKey = tripSetupGuide.dataset.reminderKey;
  if (reminderKey) dismissedTripPrepReminders.add(reminderKey);
  tripSetupGuide.hidden = true;
});
tripSetupReminders.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-setup-action]");
  if (!button) return;
  const action = button.dataset.setupAction;
  if (action === "packing") {
    document.querySelector("#travelChecklist").scrollIntoView({ behavior: "smooth", block: "center" });
    addChecklistItems(travelChecklistTemplates.essentials);
    travelChecklistItem.focus({ preventScroll: true });
    return;
  }
  if (action === "budget") {
    document.querySelector("#travelBudget").scrollIntoView({ behavior: "smooth", block: "center" });
    travelBudgetLimit.focus({ preventScroll: true });
    return;
  }
  const dateField = document.querySelector(`#travelKit${getActiveTravelKit()?.startDate ? "End" : "Start"}Date`);
  dateField?.scrollIntoView({ behavior: "smooth", block: "center" });
  dateField?.focus({ preventScroll: true });
});
markTravelChecklistCompleteButton.addEventListener("click", () => {
  const checklist = getActiveChecklist();
  if (!checklist.length) return;
  if (!persistActiveChecklist(checklist.map((item) => ({ ...item, done: true })))) return;
  travelChecklistStatus.textContent = "All packing items marked as packed.";
});
clearTravelChecklistCompleteButton.addEventListener("click", () => {
  const checklist = getActiveChecklist();
  if (!checklist.length) return;
  const remaining = checklist.filter((item) => !item.done);
  const removed = checklist.filter((item) => item.done);
  if (!persistActiveChecklist(remaining)) return;
  travelChecklistStatus.textContent = `Cleared ${removed.length} packed item${removed.length === 1 ? "" : "s"} from the checklist.`;
  showToast("Packed items cleared.", {
    label: "Undo",
    onClick: () => {
      persistActiveChecklist(checklist);
      showToast("Checklist restored.");
    }
  });
});
copyTravelChecklistButton.addEventListener("click", async () => {
  const activeTrip = getActiveTravelKit();
  const checklist = getActiveChecklist();
  if (!checklist.length) return;
  const text = [
    `${activeTrip?.name || document.querySelector("#travelKitName").value.trim() || "Travel"} packing checklist`,
    ...checklist.map((item) => `${item.done ? "[x]" : "[ ]"} ${item.text}`)
  ].join("\n");
  try {
    await copyText(text);
    travelChecklistStatus.textContent = "Packing checklist copied.";
  } catch (error) {
    console.error("Could not copy the Travel Kit packing checklist.", error);
    travelChecklistStatus.textContent = "Could not copy the checklist. Check clipboard permissions.";
  }
});
addTravelChecklistItem.addEventListener("click", () => {
  const item = travelChecklistItem.value;
  travelChecklistItem.value = "";
  addChecklistItems([item]);
});
travelChecklistItem.addEventListener("keydown", (event) => {
  if (event.key !== "Enter") return;
  event.preventDefault();
  addTravelChecklistItem.click();
});
addTravelEvent.addEventListener("click", addTravelTimelineEvent);
cancelTravelEventEdit.addEventListener("click", () => {
  resetTravelTimelineEditor();
  renderTravelItinerary();
  travelItineraryStatus.textContent = "Event edit canceled.";
});
travelEventTitle.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    addTravelTimelineEvent();
  }
});
exportTravelCalendarButton.addEventListener("click", () => {
  const kit = getActiveTravelKit();
  if (!kit) return;
  try {
    const activityEvents = getItineraryActivityCalendarEvents(kit);
    const events = [...getActiveItinerary(), ...activityEvents];
    if (!events.length) {
      travelItineraryStatus.textContent = "Add a dated itinerary activity or timeline event before exporting.";
      return;
    }
    downloadIcsCalendar(
      `${safeDownloadName(kit.name)}-itinerary.ics`,
      kit,
      events
    );
    travelItineraryStatus.textContent = activityEvents.length
      ? "Trip calendar downloaded with dated itinerary activities."
      : "Trip calendar downloaded.";
  } catch (error) {
    console.error("Could not export itinerary activities to the trip calendar.", error);
    travelItineraryStatus.textContent = "Could not export itinerary activities. Check the saved trip data.";
  }
});
exportTravelExpensesButton.addEventListener("click", () => {
  const kit = getActiveTravelKit();
  if (!kit) return;
  downloadTravelExpenseCsv(kit, getActiveBudget());
  travelBudgetStatus.textContent = "Expense CSV downloaded.";
});
addTravelExpense.addEventListener("click", addTravelBudgetExpense);
travelExpenseTitle.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    addTravelBudgetExpense();
  }
});
mobileTravelSave.addEventListener("click", () => travelKitForm.requestSubmit());
newTravelKitButton.addEventListener("click", () => {
  if (hasUnsavedTravelKitChanges() && !window.confirm("Discard your unsaved Travel Kit changes?")) return;
  showTravelKit(null);
});
startFirstTravelKit.addEventListener("click", () => {
  travelKitEmpty.hidden = true;
  travelKitForm.querySelector("#travelKitName").focus();
});
duplicateTravelKitButton.addEventListener("click", () => {
  void duplicateActiveTravelKit();
});
savePackingTemplateButton.addEventListener("click", () => {
  openPersonalPackingTemplates();
  newPackingTemplateName.focus({ preventScroll: true });
});
managePackingTemplatesButton.addEventListener("click", openPersonalPackingTemplates);
document.querySelector("#saveNewPackingTemplate").addEventListener("click", saveCurrentPackingListAsTemplate);
exportPersonalPackingTemplatesButton.addEventListener("click", exportPersonalPackingTemplates);
importPersonalPackingTemplatesButton.addEventListener("click", () => personalPackingTemplatesFile.click());
personalPackingTemplatesFile.addEventListener("change", () => {
  void previewPersonalPackingTemplateImport(personalPackingTemplatesFile.files?.[0]);
});
personalTemplateImportList.addEventListener("change", updatePersonalTemplateImportSummary);
document.querySelector("#confirmPersonalTemplateImport").addEventListener("click", confirmPersonalPackingTemplateImport);
document.querySelector("#cancelPersonalTemplateImport").addEventListener("click", cancelPersonalPackingTemplateImport);
newPackingTemplateName.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    saveCurrentPackingListAsTemplate();
  }
});
personalPackingTemplateList.addEventListener("click", handlePersonalPackingTemplateAction);
document.querySelector("#closeMyPackingTemplates").addEventListener("click", () => {
  cancelPersonalPackingTemplateImport();
  myPackingTemplatesDialog.close();
});
myPackingTemplatesDialog.addEventListener("cancel", () => cancelPersonalPackingTemplateImport());
document.querySelector("#keepPackingTemplatesLocal").addEventListener("click", () => {
  document.querySelector("#personalTemplateSyncGuideDetails").open = false;
  personalTemplateStatus.textContent = "No change made. Your packing templates remain on this device until you choose to sync or export them.";
});
openPersonalTemplateAccountButton.addEventListener("click", () => {
  document.querySelector("#accountButton")?.click();
});
window.addEventListener("handy:settings-changed", (event) => {
  if (event.detail?.key === personalPackingTemplatesKey && myPackingTemplatesDialog.open) {
    void refreshPersonalPackingTemplateSyncStatus();
  }
});
window.addEventListener("handy:cloud-sync-status-changed", () => {
  if (myPackingTemplatesDialog.open) void refreshPersonalPackingTemplateSyncStatus();
});
window.addEventListener("focus", () => {
  if (myPackingTemplatesDialog.open) {
    renderPersonalPackingTemplates();
    void refreshPersonalPackingTemplateSyncStatus();
  }
});
const personalTemplateAccountModal = document.querySelector("#accountModal");
if (personalTemplateAccountModal && typeof MutationObserver === "function") {
  new MutationObserver(() => {
    if (personalTemplateAccountModal.hidden && myPackingTemplatesDialog.open) {
      renderPersonalPackingTemplates();
      void refreshPersonalPackingTemplateSyncStatus();
    }
  }).observe(personalTemplateAccountModal, { attributes: true, attributeFilter: ["hidden"] });
}
document.querySelector("#cancelMyPackingTemplates")?.addEventListener("click", () => myPackingTemplatesDialog.close());
newTravelKitFromTemplateButton.addEventListener("click", () => openTripTemplatePicker("new"));
duplicateWithTemplateButton.addEventListener("click", () => openTripTemplatePicker("duplicate"));

function getSelectedTripTemplateItems() {
  const fallback = tripTemplateCatalog[selectedTripTemplate]?.items || [];
  return tripTemplateSelections.get(selectedTripTemplate) || [...fallback];
}

function renderTripTemplatePicker() {
  const template = tripTemplateCatalog[selectedTripTemplate];
  const selectedItems = getSelectedTripTemplateItems();
  document.querySelectorAll("[data-trip-template]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.tripTemplate === selectedTripTemplate));
  });
  tripTemplatePreviewName.textContent = template.name;
  tripTemplatePreviewDescription.textContent = template.description;
  tripTemplateItemCount.textContent = `${selectedItems.length} selected`;
  tripTemplateItems.replaceChildren();
  template.items.forEach((text, index) => {
    const item = document.createElement("li");
    const input = document.createElement("input");
    input.type = "checkbox";
    input.id = `trip-template-item-${selectedTripTemplate}-${index}`;
    input.checked = selectedItems.includes(text);
    const label = document.createElement("label");
    label.htmlFor = input.id;
    label.textContent = text;
    input.addEventListener("change", () => {
      const next = getSelectedTripTemplateItems();
      if (input.checked && !next.includes(text)) next.push(text);
      if (!input.checked) {
        const itemIndex = next.indexOf(text);
        if (itemIndex >= 0) next.splice(itemIndex, 1);
      }
      tripTemplateSelections.set(selectedTripTemplate, next);
      tripTemplateItemCount.textContent = `${next.length} selected`;
      tripTemplateEmpty.hidden = next.length > 0;
    });
    item.append(input, label);
    tripTemplateItems.append(item);
  });
  tripTemplateEmpty.hidden = selectedItems.length > 0;
  applyTripTemplateNewButton.hidden = tripTemplateMode !== "new";
  applyTripTemplateDuplicateButton.hidden = tripTemplateMode !== "duplicate";
}

function openTripTemplatePicker(mode) {
  if (mode === "duplicate" && !getActiveTravelKit()) {
    travelKitStatus.textContent = "Select a saved trip before making a template duplicate.";
    return;
  }
  if (mode === "duplicate" && !travelKitFormMatchesSaved()) {
    travelKitStatus.textContent = "Save your trip changes before duplicating it with a template.";
    return;
  }
  tripTemplateMode = mode;
  selectedTripTemplate = "weekend";
  renderTripTemplatePicker();
  tripTemplateDialog.showModal();
}

function applyTripTemplateToNewTrip() {
  const selectedItems = getSelectedTripTemplateItems();
  if (selectedItems.length > maximumChecklistItems) {
    tripTemplateEmpty.hidden = false;
    tripTemplateEmpty.textContent = `Choose no more than ${maximumChecklistItems} packing items.`;
    return;
  }
  if (hasUnsavedTravelKitChanges() && !window.confirm("Discard unsaved trip changes and start a new trip from this template?")) return;
  try {
    localStorage.removeItem(`${activeTravelKitStorageKey}:draft`);
  } catch (error) {
    console.warn("Could not clear the previous trip draft before applying a template.", error);
  }
  clearTravelKitDraftForCurrentTrip();
  tripTemplateDialog.close();
  travelKitViewFilter.value = "active";
  previousTravelKitFilter = "active";
  try { localStorage.setItem("handy-travel-kit-view-filter", "active"); } catch (error) {
    console.warn("Could not save the Active trips view.", error);
  }
  showTravelKit(null);
  document.querySelector("#travelKitName").value = tripTemplateCatalog[selectedTripTemplate].name;
  document.querySelector("#travelKitName").dispatchEvent(new Event("input", { bubbles: true }));
  addChecklistItems(selectedItems);
  travelKitStatus.textContent = `Template applied. Review the packing list, then add a destination and save your trip.`;
  document.querySelector("#travelKitDestination").focus({ preventScroll: true });
}

function applyTripTemplateToDuplicate() {
  if (!getActiveTravelKit() || !travelKitFormMatchesSaved()) {
    tripTemplateDialog.close();
    travelKitStatus.textContent = "Save your trip changes before duplicating it.";
    return;
  }
  tripTemplateDialog.close();
  void duplicateActiveTravelKit(getSelectedTripTemplateItems());
}

document.querySelectorAll("[data-trip-template]").forEach((button) => {
  button.addEventListener("click", () => {
    selectedTripTemplate = button.dataset.tripTemplate;
    renderTripTemplatePicker();
  });
});
document.querySelector("#closeTripTemplateDialog").addEventListener("click", () => tripTemplateDialog.close());
document.querySelector("#cancelTripTemplate").addEventListener("click", () => tripTemplateDialog.close());
applyTripTemplateNewButton.addEventListener("click", applyTripTemplateToNewTrip);
applyTripTemplateDuplicateButton.addEventListener("click", applyTripTemplateToDuplicate);

async function duplicateActiveTravelKit(checklistTemplateItems = null) {
  const activeTrip = getActiveTravelKit();
  if (!activeTrip) return;
  if (travelKitSaveInProgress) return;
  travelKitSaveInProgress = true;
  try {
    const limit = travelKitStore.trips.length < maximumFreeTravelKits
      ? maximumFreeTravelKits
      : await getTravelKitLimit();
    if (travelKitStore.trips.length >= limit) {
      travelKitStatus.textContent = limit === maximumFreeTravelKits
        ? `Free accounts can save up to ${maximumFreeTravelKits} trips. Upgrade to Premium for up to ${maximumTravelKits}.`
        : `Premium accounts can save up to ${maximumTravelKits} trips.`;
      return;
    }
  } catch (error) {
    console.error("Could not verify the saved-trip limit.", error);
    travelKitStatus.textContent = error.message || "Could not verify the saved-trip limit. Try again.";
    return;
  } finally {
    travelKitSaveInProgress = false;
  }
  if (travelKitFormMatchesSaved() === false) {
    travelKitStatus.textContent = "Save your changes before duplicating this trip.";
    return;
  }
  const id = createTravelKitId();
  const { completedAt: _completedAt, ...tripToDuplicate } = activeTrip;
  const copy = {
    ...tripToDuplicate,
    id,
    name: `${activeTrip.name} copy`.slice(0, 50),
    checklist: checklistTemplateItems
      ? checklistTemplateItems.map((text) => createChecklistItem(text)).filter(Boolean)
      : (activeTrip.checklist || []).map((item) => ({ ...item, done: false })),
    itinerary: (activeTrip.itinerary || []).map((event) => ({ ...event, id: createChecklistItem(event.title)?.id || event.id })),
    budget: {
      ...activeTrip.budget,
      expenses: (activeTrip.budget?.expenses || []).map((expense) => ({ ...expense }))
    }
  };
  const trips = [...travelKitStore.trips, copy];
  if (!persistTravelKitStore({ activeId: id, trips })) return;
  travelKitViewFilter.value = "active";
  previousTravelKitFilter = "active";
  try { localStorage.setItem("handy-travel-kit-view-filter", "active"); } catch (error) {
    console.warn("Could not save the Active trips view.", error);
  }
  showTravelKit(id);
  travelKitStatus.textContent = `Duplicated as "${copy.name}".`;
}
resetTravelChecklistButton.addEventListener("click", () => {
  const checklist = getActiveChecklist();
  if (!checklist.length) return;
  if (!window.confirm("Reset all checklist items to incomplete?")) return;
  const resetChecklist = checklist.map((item) => ({ ...item, done: false }));
  if (!persistActiveChecklist(resetChecklist)) return;
  showToast("Checklist reset.", {
    label: "Undo",
    onClick: () => {
      persistActiveChecklist(checklist);
      showToast("Checklist restored.");
    }
  });
});
deleteTravelKitButton.addEventListener("click", () => {
  const activeTrip = getActiveTravelKit();
  if (!activeTrip) return;
  const message = hasUnsavedTravelKitChanges()
    ? `Delete "${activeTrip.name}" and discard your unsaved changes?`
    : `Delete "${activeTrip.name}"?`;
  if (!window.confirm(message)) return;
  const deletedIndex = travelKitStore.trips.findIndex((trip) => trip.id === activeTrip.id);
  const trips = travelKitStore.trips.filter((trip) => trip.id !== activeTrip.id);
  const currentFilter = travelKitViewFilter.value;
  const nextId = trips.find((trip) =>
    currentFilter === "all" || (currentFilter === "completed" ? Boolean(trip.completedAt) : !trip.completedAt)
  )?.id || null;
  if (!persistTravelKitStore({ activeId: nextId, trips })) return;
  showTravelKit(nextId);
  travelKitStatus.textContent = `Deleted "${activeTrip.name}".`;
  showToast(`Deleted "${activeTrip.name}".`, {
    label: "Undo",
    onClick: () => {
      const restoredTrips = [...travelKitStore.trips];
      restoredTrips.splice(Math.max(0, deletedIndex), 0, activeTrip);
      if (!persistTravelKitStore({ activeId: activeTrip.id, trips: restoredTrips })) return;
      showTravelKit(activeTrip.id);
      travelKitStatus.textContent = `Restored "${activeTrip.name}".`;
      showToast("Travel Kit restored.");
    }
  });
});

travelKitActionButtons.forEach((button) => {
  button.addEventListener("click", async () => {
    if (!travelKitFormMatchesSaved()) return;
    const kit = getActiveTravelKit();
    const action = button.dataset.travelAction;
    const actions = {
      currency: ["currency", undefined, {
        from: kit.homeCurrency,
        to: kit.destinationCurrency,
        amount: "100"
      }],
      clock: ["world-clock", undefined, { timeZone: kit.timeZone }],
      units: ["unit-converter", undefined, {
        category: "length",
        from: "kilometer",
        to: "mile",
        value: "1"
      }],
      qr: ["qr", "create", { qrText: getTravelQrText(kit) }]
    };
    const selectedAction = actions[action];
    if (!selectedAction) return;
    const opened = await openLinkedTool(...selectedAction);
    if (opened) travelKitStatus.textContent = `Opened ${button.textContent.toLowerCase()} using "${kit.name}".`;
  });
});

copySharedTripButton.addEventListener("click", copyActiveTripLink);
shareSharedTripButton.addEventListener("click", shareActiveTrip);
quickShareTripButton?.addEventListener("click", shareActiveTrip);
quickPrintTripButton?.addEventListener("click", printActiveTrip);
qrSharedTripButton.addEventListener("click", createActiveTripQr);
printSharedTripButton.addEventListener("click", printActiveTrip);
createSecureTripLinkButton.addEventListener("click", createSecureTripLink);
previewTripShareButton?.addEventListener("click", previewActiveTripShare);
revokeSecureTripLinkButton.addEventListener("click", revokeSecureTripLink);
copySecureTripLinkButton.addEventListener("click", copySecureTripLink);
secureTripExpiry.addEventListener("change", updateSecureTripLinkSummary);
shareActivityNotes.addEventListener("change", updateSecureTripLinkSummary);
document.querySelector("#closeTravelSharePreview")?.addEventListener("click", () => travelSharePreview.close());
document.querySelector("#closeTravelSharePreviewFooter")?.addEventListener("click", () => travelSharePreview.close());
document.querySelector("#sharedArrivalReply").addEventListener("click", (event) => {
  const button = event.target.closest("button[data-trip-reply]");
  if (button) sendSharedArrivalReply(button.dataset.tripReply, button);
});
document.querySelector("#closeSharedTrip").addEventListener("click", () => {
  const url = new URL(window.location.href);
  url.searchParams.delete("trip");
  url.searchParams.delete("share");
  url.searchParams.delete("arrival");
  url.searchParams.delete("savedArrival");
  window.history.replaceState(window.history.state, "", url);
  document.querySelector("#sharedTripView").hidden = true;
  document.querySelector("#travelKit").scrollIntoView({ behavior: "smooth", block: "start" });
});

try {
  const savedViewFilter = localStorage.getItem("handy-travel-kit-view-filter");
  if (["active", "completed", "all"].includes(savedViewFilter)) {
    travelKitViewFilter.value = savedViewFilter;
    previousTravelKitFilter = savedViewFilter;
  }
} catch (error) {
  console.warn("Could not load the Travel Kit view filter.", error);
}
travelKitStore = loadSavedTravelKitStore();
activeTravelKitId = travelKitStore.activeId;
const selectedTripForFilter = travelKitStore.trips.find((trip) => trip.id === activeTravelKitId);
if (travelKitViewFilter.value === "active" && selectedTripForFilter?.completedAt) {
  activeTravelKitId = travelKitStore.trips.find((trip) => !trip.completedAt)?.id || null;
} else if (travelKitViewFilter.value === "completed" && selectedTripForFilter && !selectedTripForFilter.completedAt) {
  activeTravelKitId = travelKitStore.trips.find((trip) => trip.completedAt)?.id || null;
}
const initialActiveTravelKit = getActiveTravelKit();
travelKitPanel.classList.toggle("is-first-trip", !initialActiveTravelKit);
travelKitOpenPanel.hidden = !initialActiveTravelKit;
travelKitRegionalDetails.open = Boolean(initialActiveTravelKit);
travelKitPlanningDetails.open = Boolean(initialActiveTravelKit);
renderTravelKitSelector();
if (activeTravelKitId) {
  const activeTrip = getActiveTravelKit();
  if (activeTrip) setTravelKitFormValues(activeTrip);
}
restoreTravelKitDraft();
updateTravelRegionSuggestions();
updateTravelPlanningSuggestion();
updateTripDateSummary();
renderTravelChecklist();
renderTravelItinerary();
renderTravelBudget();
updateTravelKitActions();
renderSavedArrivalCardShortcut();
if (!travelKitStatus.textContent) {
  travelKitStatus.textContent = travelKitStore.trips.length
    ? "Select a saved trip or start a new one."
    : "Save a trip to keep its details on this device.";
}

function isBackupRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function validateTravelKit(value) {
  const currencyCodes = new Set(["USD", "EUR", "GBP", "JPY", "AUD", "CAD", "CHF", "CNY", "INR", "PHP", "SGD", "AED", "NZD"]);
  const timeZones = new Set([
    "Asia/Tokyo",
    "Asia/Manila",
    "Asia/Shanghai",
    "Asia/Singapore",
    "Asia/Dubai",
    "Asia/Seoul",
    "Asia/Bangkok",
    "Asia/Ho_Chi_Minh",
    "Asia/Taipei",
    "Asia/Kuala_Lumpur",
    "Asia/Kolkata",
    "Europe/London",
    "Europe/Paris",
    "Europe/Berlin",
    "Europe/Rome",
    "Europe/Madrid",
    "Europe/Amsterdam",
    "Europe/Zurich",
    "Europe/Dublin",
    "Europe/Lisbon",
    "America/New_York",
    "America/Chicago",
    "America/Denver",
    "America/Phoenix",
    "Pacific/Honolulu",
    "America/Los_Angeles",
    "America/Toronto",
    "America/Vancouver",
    "America/Edmonton",
    "Australia/Sydney",
    "Australia/Brisbane",
    "Australia/Perth",
    "Australia/Adelaide",
    "Australia/Darwin",
    "Australia/Hobart",
    "Australia/Melbourne",
    "Pacific/Auckland",
    "Africa/Johannesburg",
    "America/Sao_Paulo"
  ]);
  if (!isBackupRecord(value)) throw new Error("Travel Kit settings are invalid.");
  if (typeof value.name !== "string" || !value.name.trim() || value.name.trim().length > 50) {
    throw new Error("Enter a kit name up to 50 characters.");
  }
  if (
    typeof value.destination !== "string"
    || !value.destination.trim()
    || value.destination.trim().length > 80
  ) throw new Error("Enter a destination up to 80 characters.");
  // Preserve existing free-text destinations; only add structured parts when a user chooses them.
  const destinationCountry = value.destinationCountry ?? "";
  const destinationRegion = value.destinationRegion ?? "";
  if (
    typeof destinationCountry !== "string" || destinationCountry.length > 60
    || typeof destinationRegion !== "string" || destinationRegion.length > 60
  ) throw new Error("Keep the country and region under 60 characters each.");
  if (!currencyCodes.has(value.homeCurrency) || !currencyCodes.has(value.destinationCurrency)) {
    throw new Error("Choose supported currencies for your Travel Kit.");
  }
  if (!timeZones.has(value.timeZone)) throw new Error("Choose a supported destination time zone.");
  const startDate = value.startDate ?? "";
  const endDate = value.endDate ?? "";
  if (typeof startDate !== "string" || typeof endDate !== "string") {
    throw new Error("Trip dates are invalid.");
  }
  if (startDate && !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
    throw new Error("Trip start date is invalid.");
  }
  if (endDate && !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
    throw new Error("Trip end date is invalid.");
  }
  if (startDate && endDate && endDate < startDate) {
    throw new Error("Trip end date cannot be before the start date.");
  }
  const qrNote = value.qrNote ?? "";
  if (typeof qrNote !== "string" || qrNote.length > 500) {
    throw new Error("Keep the QR note under 500 characters.");
  }
  const completedAt = value.completedAt ?? null;
  if (completedAt !== null && (typeof completedAt !== "string" || !Number.isFinite(Date.parse(completedAt)))) {
    throw new Error("Trip completion date is invalid.");
  }
  return {
    name: value.name.trim(),
    destination: value.destination.trim(),
    destinationCountry: destinationCountry.trim(),
    destinationRegion: destinationRegion.trim(),
    homeCurrency: value.homeCurrency,
    destinationCurrency: value.destinationCurrency,
    timeZone: value.timeZone,
    startDate,
    endDate,
    qrNote: qrNote.trim(),
    ...(completedAt ? { completedAt } : {})
  };
}

function validateTravelChecklist(value) {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > maximumChecklistItems) {
    throw new Error("Travel checklist data is invalid.");
  }
  const ids = new Set();
  return value.map((item) => {
    if (
      !isBackupRecord(item)
      || typeof item.id !== "string"
      || !item.id
      || item.id.length > 80
      || typeof item.text !== "string"
      || !item.text.trim()
      || item.text.trim().length > 80
      || typeof item.done !== "boolean"
    ) throw new Error("A travel checklist item is invalid.");
    if (ids.has(item.id)) throw new Error("Travel checklist item IDs must be unique.");
    if (item.essential !== undefined && typeof item.essential !== "boolean") {
      throw new Error("Travel checklist priority is invalid.");
    }
    ids.add(item.id);
    return {
      id: item.id,
      text: item.text.trim(),
      done: item.done,
      ...(typeof item.essential === "boolean" ? { essential: item.essential } : {})
    };
  });
}

function validateTravelItinerary(value) {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > maximumItineraryEvents) {
    throw new Error("Trip timeline data is invalid.");
  }
  const ids = new Set();
  return value.map((event) => {
    if (
      !isBackupRecord(event)
      || typeof event.id !== "string"
      || !event.id
      || event.id.length > 80
      || typeof event.title !== "string"
      || !event.title.trim()
      || event.title.trim().length > 80
      || typeof event.dateTime !== "string"
      || Number.isNaN(new Date(event.dateTime).getTime())
      || typeof event.location !== "string"
      || event.location.length > 100
      || typeof event.notes !== "string"
      || event.notes.length > 200
    ) throw new Error("A trip timeline event is invalid.");
    if (ids.has(event.id)) throw new Error("Trip timeline event IDs must be unique.");
    ids.add(event.id);
    return {
      id: event.id,
      title: event.title.trim(),
      dateTime: event.dateTime,
      location: event.location.trim(),
      notes: event.notes.trim()
    };
  });
}

function isValidTravelExpenseDate(value) {
  if (value === "") return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function validateTravelBudget(value) {
  const currencyCodes = new Set(["USD", "EUR", "GBP", "JPY", "AUD", "CAD", "CHF", "CNY", "INR", "PHP", "SGD", "AED", "NZD"]);
  const categories = new Set(["transport", "lodging", "food", "activities", "shopping", "other"]);
  if (value === undefined) return { limit: 0, currency: "USD", travelers: 1, travelerNames: [], categoryLimits: {}, expenses: [], settledTransfers: [] };
  if (!isBackupRecord(value) || !Number.isFinite(value.limit) || value.limit < 0 || value.limit > 100000000) {
    throw new Error("Trip budget limit is invalid.");
  }
  if (!currencyCodes.has(value.currency) || !Array.isArray(value.expenses) || value.expenses.length > maximumBudgetExpenses) {
    throw new Error("Trip budget data is invalid.");
  }
  if (value.travelers !== undefined && (!Number.isInteger(value.travelers) || value.travelers < 1 || value.travelers > 100)) {
    throw new Error("Trip budget traveler count is invalid.");
  }
  const travelers = value.travelers ?? 1;
  const categoryCodes = ["transport", "lodging", "food", "activities", "shopping", "other"];
  const categoryLimits = value.categoryLimits ?? {};
  if (!isBackupRecord(categoryLimits) || Object.entries(categoryLimits).some(([category, amount]) =>
    !categoryCodes.includes(category) || !Number.isFinite(amount) || amount < 0 || amount > 100000000
  )) throw new Error("Trip category limits are invalid.");
  if (value.travelerNames !== undefined && (
    !Array.isArray(value.travelerNames)
    || value.travelerNames.length > travelers
    || value.travelerNames.some((name) => typeof name !== "string" || name.trim().length > 60)
  )) throw new Error("Trip traveler names are invalid.");
  if (value.settledTransfers !== undefined && (
    !Array.isArray(value.settledTransfers)
    || value.settledTransfers.length > 100
    || value.settledTransfers.some((key) => {
      if (typeof key !== "string") return true;
      const match = /^(\d+)-(\d+)-(\d+)$/.exec(key);
      return !match
        || Number(match[1]) >= travelers
        || Number(match[2]) >= travelers
        || match[1] === match[2]
        || Number(match[3]) <= 0
        || Number(match[3]) > 10000000000000;
    })
    || new Set(value.settledTransfers).size !== value.settledTransfers.length
  )) throw new Error("Settled trip transfers are invalid.");
  const ids = new Set();
  const expenses = value.expenses.map((expense) => {
    if (
      !isBackupRecord(expense)
      || typeof expense.id !== "string"
      || !expense.id
      || expense.id.length > 80
      || typeof expense.title !== "string"
      || !expense.title.trim()
      || expense.title.trim().length > 80
      || (expense.date !== undefined && (typeof expense.date !== "string" || !isValidTravelExpenseDate(expense.date)))
      || !Number.isFinite(expense.amount)
      || expense.amount < 0
      || expense.amount > 100000000
      || (expense.estimatedAmount !== undefined && (!Number.isFinite(expense.estimatedAmount) || expense.estimatedAmount < 0 || expense.estimatedAmount > 100000000))
      || (expense.actualEntered !== undefined && typeof expense.actualEntered !== "boolean")
      || (expense.participants !== undefined && (
        !Array.isArray(expense.participants)
        || expense.participants.length === 0
        || expense.participants.some((index) => !Number.isInteger(index) || index < 0 || index >= travelers)
        || new Set(expense.participants).size !== expense.participants.length
      ))
      || (expense.paidBy !== undefined && expense.paidBy !== null && (!Number.isInteger(expense.paidBy) || expense.paidBy < 0 || expense.paidBy >= travelers))
      || !categories.has(expense.category)
      || (expense.transportType !== undefined && !["manual", "own-car", "public-transit", "boat", "taxi", "other"].includes(expense.transportType))
      || (expense.transportDetails !== undefined && (
        !isBackupRecord(expense.transportDetails)
        || !Number.isFinite(expense.transportDetails.distanceKm)
        || expense.transportDetails.distanceKm <= 0
        || expense.transportDetails.distanceKm > 1000000
        || !Number.isFinite(expense.transportDetails.fuelEfficiencyKmPerLiter)
        || expense.transportDetails.fuelEfficiencyKmPerLiter <= 0
        || expense.transportDetails.fuelEfficiencyKmPerLiter > 1000
        || !Number.isFinite(expense.transportDetails.fuelPricePerLiter)
        || expense.transportDetails.fuelPricePerLiter < 0
        || expense.transportDetails.fuelPricePerLiter > 1000000
        || !Number.isFinite(expense.transportDetails.extras)
        || expense.transportDetails.extras < 0
        || expense.transportDetails.extras > 100000000
      ))
    ) throw new Error("A trip expense is invalid.");
    if (ids.has(expense.id)) throw new Error("Trip expense IDs must be unique.");
    ids.add(expense.id);
    return {
      id: expense.id,
      title: expense.title.trim(),
      date: expense.date || "",
      amount: expense.amount,
      actualEntered: expense.actualEntered === undefined ? expense.amount > 0 : expense.actualEntered,
      estimatedAmount: expense.estimatedAmount === undefined ? expense.amount : expense.estimatedAmount,
      participants: expense.participants === undefined ? Array.from({ length: travelers }, (_, index) => index) : [...expense.participants],
      paidBy: expense.paidBy ?? null,
      category: expense.category,
      ...(expense.transportType ? { transportType: expense.transportType } : {}),
      ...(expense.transportDetails ? { transportDetails: { ...expense.transportDetails } } : {})
    };
  });
  return {
    limit: value.limit,
    currency: value.currency,
    travelers,
    travelerNames: (value.travelerNames || []).map((name) => name.trim()),
    categoryLimits,
    expenses,
    settledTransfers: value.settledTransfers || []
  };
}

function validateTravelKitStore(value) {
  if (!isBackupRecord(value)) throw new Error("Travel Kits are missing or invalid.");
  if (!Array.isArray(value.trips)) {
    const legacyId = "legacy-travel-kit";
    return {
      activeId: legacyId,
      trips: [{
        id: legacyId,
        ...validateTravelKit(value),
        checklist: [],
        itinerary: [],
        budget: { limit: 0, currency: "USD", travelers: 1, expenses: [] }
      }]
    };
  }
  if (value.trips.length > maximumTravelKits) {
    throw new Error(`Travel Kits can contain up to ${maximumTravelKits} trips.`);
  }
  const trips = value.trips.map((trip) => {
    if (!isBackupRecord(trip) || typeof trip.id !== "string" || !trip.id || trip.id.length > 80) {
      throw new Error("A saved Travel Kit has an invalid ID.");
    }
    return {
      id: trip.id,
      ...validateTravelKit(trip),
      checklist: validateTravelChecklist(trip.checklist),
      itinerary: validateTravelItinerary(trip.itinerary),
      budget: validateTravelBudget(trip.budget)
    };
  });
  const ids = new Set(trips.map((trip) => trip.id));
  if (ids.size !== trips.length) throw new Error("Travel Kits must have unique IDs.");
  const activeId = value.activeId ?? null;
  if (activeId !== null && (typeof activeId !== "string" || !ids.has(activeId))) {
    throw new Error("The selected Travel Kit is invalid.");
  }
  return { activeId, trips };
}

function validateBackupData(data) {
  if (!isBackupRecord(data)) throw new Error("Backup settings are missing or invalid.");
  if (Object.keys(data).some((key) => !backupKeys.includes(key))) {
    throw new Error("This backup contains unsupported settings.");
  }

  const toolNames = new Set(toolCards.map((card) => card.querySelector("h3").textContent));
  const currencyCodes = new Set(["USD", "EUR", "GBP", "JPY", "AUD", "CAD", "CHF", "CNY", "INR", "PHP", "SGD", "AED", "NZD"]);
  const converterUnits = {
    length: new Set(["meter", "kilometer", "centimeter", "mile", "foot", "inch"]),
    weight: new Set(["kilogram", "gram", "pound", "ounce"]),
    temperature: new Set(["celsius", "fahrenheit", "kelvin"]),
    area: new Set(["squareMeter", "squareKilometer", "squareFoot", "acre"])
  };
  const validated = {};

  for (const [key, value] of Object.entries(data)) {
    if (key === favoritesKey || key === recentKey) {
      const maximum = key === favoritesKey ? toolNames.size : 4;
      const toolList = Array.isArray(value) ? value.map(canonicalToolName) : value;
      if (
        !Array.isArray(toolList)
        || toolList.length > maximum
        || toolList.some((name) => typeof name !== "string" || !toolNames.has(name))
        || new Set(toolList).size !== toolList.length
      ) throw new Error("Backup favorites or recent tools are invalid.");
      validated[key] = [...toolList];
    } else if (key === "handy-theme") {
      if (value !== "light" && value !== "dark") throw new Error("Backup theme is invalid.");
      validated[key] = value;
    } else if (key === toolLayoutKey) {
      if (!isBackupRecord(value) || !Array.isArray(value.order) || !Array.isArray(value.hidden)) {
        throw new Error("Backup tool layout is invalid.");
      }
      const order = value.order.map(canonicalToolName);
      const hidden = value.hidden.map(canonicalToolName);
      if (
        order.length > customizableToolNames.length
        || hidden.length > customizableToolNames.length
        || order.some((name) => !toolLayoutKeySet.has(name))
        || hidden.some((name) => !toolLayoutKeySet.has(name))
        || new Set(order).size !== order.length
        || new Set(hidden).size !== hidden.length
      ) throw new Error("Backup tool layout is invalid.");
      validated[key] = { order, hidden };
    } else if (key === toolUsageKey) {
      if (!isBackupRecord(value)) throw new Error("Backup tool usage is invalid.");
      const usage = {};
      for (const [storedName, count] of Object.entries(value)) {
        const name = canonicalToolName(storedName);
        if (
          !toolLayoutKeySet.has(name)
          || Object.hasOwn(usage, name)
          || !Number.isInteger(count)
          || count < 0
          || count > 100000
        ) {
          throw new Error("Backup tool usage is invalid.");
        }
        usage[name] = count;
      }
      validated[key] = usage;
    } else if (key === personalizationPresetKey) {
      if (value !== "work" && value !== "travel" && value !== "study") {
        throw new Error("Backup personalization preset is invalid.");
      }
      validated[key] = value;
    } else if (key === mobileQuickActionsKey) {
      if (!Array.isArray(value) || value.length < 1 || value.length > 3) {
        throw new Error("Backup mobile quick actions are invalid.");
      }
      const validActions = new Set([
        "home", "tools", "saved", "scan", "calculator", "timer",
        "world-clock", "currency", "unit-converter", "bill-splitter", "recipe-scaler", "favorite"
      ]);
      if (value.some((action) => !validActions.has(action))
        || new Set(value).size !== value.length) {
        throw new Error("Backup mobile quick actions are invalid.");
      }
      validated[key] = [...value];
    } else if (key === "handy-currency-pair") {
      if (
        !isBackupRecord(value)
        || !currencyCodes.has(value.from)
        || !currencyCodes.has(value.to)
        || (typeof value.amount !== "string" && typeof value.amount !== "number")
        || String(value.amount).length > 64
        || (String(value.amount).trim() !== "" && (!Number.isFinite(Number(value.amount)) || Number(value.amount) < 0))
      ) throw new Error("Backup currency preferences are invalid.");
      validated[key] = { from: value.from, to: value.to, amount: String(value.amount) };
    } else if (key === "handy-currency-live-rates") {
      const hasPhpRate = Number.isFinite(value?.rates?.PHP) && value.rates.PHP > 0;
      if (
        !isBackupRecord(value)
        || typeof value.updatedAt !== "string"
        || !Number.isFinite(Date.parse(value.updatedAt))
        || !isBackupRecord(value.rates)
        || [...currencyCodes].some((code) =>
          code !== "PHP" && (!Number.isFinite(value.rates[code]) || value.rates[code] <= 0)
        )
        || (value.rates.PHP !== undefined && !hasPhpRate)
        || (value.phpUsesReferenceRate !== undefined && typeof value.phpUsesReferenceRate !== "boolean")
      ) throw new Error("Backup currency rates are invalid.");
      validated[key] = {
        rates: { ...value.rates, PHP: hasPhpRate ? value.rates.PHP : 57, USD: 1 },
        updatedAt: value.updatedAt,
        phpUsesReferenceRate: value.phpUsesReferenceRate === true || !hasPhpRate
      };
    } else if (key === "handy-currency-favorites") {
      if (!Array.isArray(value) || value.length > 8) {
        throw new Error("Backup currency favorites are invalid.");
      }
      const favorites = [];
      const seen = new Set();
      for (const pair of value) {
        if (
          !isBackupRecord(pair)
          || !currencyCodes.has(pair.from)
          || !currencyCodes.has(pair.to)
        ) throw new Error("Backup currency favorites are invalid.");
        const pairKey = `${pair.from}:${pair.to}`;
        if (!seen.has(pairKey)) {
          seen.add(pairKey);
          favorites.push({ from: pair.from, to: pair.to });
        }
      }
      validated[key] = favorites;
    } else if (key === "handy-currency-recent") {
      if (!Array.isArray(value) || value.length > 8) {
        throw new Error("Backup recent currency conversions are invalid.");
      }
      const recent = [];
      for (const entry of value) {
        if (
          !isBackupRecord(entry)
          || !currencyCodes.has(entry.from)
          || !currencyCodes.has(entry.to)
          || typeof entry.amount !== "string"
          || entry.amount.length > 64
          || typeof entry.result !== "string"
          || entry.result.length > 64
        ) throw new Error("Backup recent currency conversions are invalid.");
        recent.push({
          from: entry.from,
          to: entry.to,
          amount: entry.amount,
          result: entry.result
        });
      }
      validated[key] = recent;
    } else if (key === "handy-world-clock") {
      if (!Array.isArray(value) || value.length < 1 || value.length > 12) {
        throw new Error("Backup world clock preferences are invalid.");
      }
      try {
        value.forEach((timeZone) => new Intl.DateTimeFormat("en-US", { timeZone }));
      } catch {
        throw new Error("Backup contains an invalid world clock time zone.");
      }
      validated[key] = [...value];
    } else if (key === "handy-world-clock-meeting") {
      const timeToMinutes = (time) => {
        const match = typeof time === "string" && /^(\d{2}):(\d{2})$/.exec(time);
        return match ? Number(match[1]) * 60 + Number(match[2]) : null;
      };
      const start = isBackupRecord(value) ? timeToMinutes(value.start) : null;
      const end = isBackupRecord(value) ? timeToMinutes(value.end) : null;
      if (
        start === null
        || end === null
        || start >= end
        || ![15, 30, 45, 60].includes(value.duration)
      ) throw new Error("Backup world clock meeting preferences are invalid.");
      validated[key] = { start: value.start, end: value.end, duration: value.duration };
    } else if (key === "handy-unit-converter") {
      if (
        !isBackupRecord(value)
        || !Object.hasOwn(converterUnits, value.category)
        || !converterUnits[value.category].has(value.from)
        || !converterUnits[value.category].has(value.to)
        || (typeof value.value !== "string" && typeof value.value !== "number")
        || String(value.value).length > 64
        || (String(value.value).trim() !== "" && !Number.isFinite(Number(value.value)))
      ) throw new Error("Backup unit converter preferences are invalid.");
      validated[key] = {
        category: value.category,
        from: value.from,
        to: value.to,
        value: String(value.value)
      };
    } else if (key === "handy-unit-converter-favorites") {
      if (!Array.isArray(value) || value.length > 8) {
        throw new Error("Backup unit converter favorites are invalid.");
      }
      const validCategories = new Set(["length", "weight", "temperature", "area"]);
      const unitsByCategory = {
        length: new Set(["meter", "kilometer", "centimeter", "mile", "foot", "inch"]),
        weight: new Set(["kilogram", "gram", "pound", "ounce"]),
        temperature: new Set(["celsius", "fahrenheit", "kelvin"]),
        area: new Set(["squareMeter", "squareKilometer", "squareFoot", "acre"])
      };
      const seen = new Set();
      const favorites = [];
      for (const pair of value) {
        if (
          !isBackupRecord(pair)
          || !validCategories.has(pair.category)
          || !unitsByCategory[pair.category].has(pair.from)
          || !unitsByCategory[pair.category].has(pair.to)
        ) throw new Error("Backup unit converter favorites are invalid.");
        const keyValue = `${pair.category}:${pair.from}:${pair.to}`;
        if (!seen.has(keyValue)) {
          seen.add(keyValue);
          favorites.push({ category: pair.category, from: pair.from, to: pair.to });
        }
      }
      validated[key] = favorites;
    } else if (key === "handy-unit-converter-recent") {
      if (!Array.isArray(value) || value.length > 8) {
        throw new Error("Backup unit converter recent conversions are invalid.");
      }
      const validCategories = new Set(["length", "weight", "temperature", "area"]);
      const unitsByCategory = {
        length: new Set(["meter", "kilometer", "centimeter", "mile", "foot", "inch"]),
        weight: new Set(["kilogram", "gram", "pound", "ounce"]),
        temperature: new Set(["celsius", "fahrenheit", "kelvin"]),
        area: new Set(["squareMeter", "squareKilometer", "squareFoot", "acre"])
      };
      const recent = [];
      for (const entry of value) {
        if (
          !isBackupRecord(entry)
          || !validCategories.has(entry.category)
          || !unitsByCategory[entry.category].has(entry.from)
          || !unitsByCategory[entry.category].has(entry.to)
          || typeof entry.value !== "string"
          || entry.value.length > 64
          || typeof entry.result !== "string"
          || entry.result.length > 64
        ) throw new Error("Backup unit converter recent conversions are invalid.");
        recent.push({
          category: entry.category,
          from: entry.from,
          to: entry.to,
          value: entry.value,
          result: entry.result
        });
      }
      validated[key] = recent;
    } else if (key === "handy-timer-duration") {
      if (
        !isBackupRecord(value)
        || !Number.isFinite(value.minutes)
        || value.minutes < 0
        || value.minutes > 999
        || !Number.isFinite(value.seconds)
        || value.seconds < 0
        || value.seconds > 59
      ) throw new Error("Backup timer settings are invalid.");
      validated[key] = { minutes: value.minutes, seconds: value.seconds };
    } else if (key === personalPackingTemplatesKey) {
      validated[key] = validatePersonalPackingTemplates(value);
    } else if (key === travelKitStorageKey) {
      validated[key] = validateTravelKitStore(value);
    }
  }

  return validated;
}

function readSettingsBackupData() {
  const data = {};
  for (const key of backupKeys) {
    const stored = localStorage.getItem(getSettingsStorageKey(key));
    if (stored === null) continue;
    data[key] = key === "handy-theme" ? stored : JSON.parse(stored);
  }
  return validateBackupData(data);
}

function restoreSettingsBackup(data) {
  const storageKeys = backupKeys.map((key) => getSettingsStorageKey(key));
  const previous = new Map(storageKeys.map((key) => [key, localStorage.getItem(key)]));
  try {
    storageKeys.forEach((key) => localStorage.removeItem(key));
    Object.entries(data).forEach(([key, value]) => {
      const storageKey = getSettingsStorageKey(key);
      localStorage.setItem(storageKey, key === "handy-theme" ? value : JSON.stringify(value));
    });
  } catch (error) {
    for (const [key, value] of previous) {
      try {
        if (value === null) localStorage.removeItem(key);
        else localStorage.setItem(key, value);
      } catch (restoreError) {
        console.error(`Could not restore the previous ${key} setting.`, restoreError);
      }
    }
    throw error;
  }
}

window.readSettingsBackupData = readSettingsBackupData;
window.validateSettingsBackupData = (data) => validateBackupData(data);
window.restoreSettingsBackupData = (data) => {
  restoreSettingsBackup(validateBackupData(data));
};

function backupValuesMatch(left, right) {
  if (left === right) return true;
  if (left === null || right === null || typeof left !== typeof right) return false;
  if (Array.isArray(left) !== Array.isArray(right)) return false;
  if (Array.isArray(left)) {
    return left.length === right.length
      && left.every((value, index) => backupValuesMatch(value, right[index]));
  }
  if (typeof left !== "object") return false;
  const leftKeys = Object.keys(left).sort();
  const rightKeys = Object.keys(right).sort();
  return leftKeys.length === rightKeys.length
    && leftKeys.every((key, index) =>
      key === rightKeys[index] && backupValuesMatch(left[key], right[key])
    );
}

function getBackupSettingLabel(key) {
  const labels = {
    "handy-favorite-tools": "Favorite tools",
    "handy-recent-tools": "Recent tools",
    "handy-tool-layout": "Tool layout",
    "handy-tool-usage": "Tool usage",
    "handy-personalization-preset": "Personalization",
    "handy-mobile-quick-actions": "Mobile shortcuts",
    "handy-theme": "Theme",
    "handy-currency-pair": "Currency converter",
    "handy-currency-live-rates": "Saved currency rates",
    "handy-currency-favorites": "Favorite currencies",
    "handy-currency-recent": "Recent conversions",
    "handy-world-clock": "World clock",
    "handy-world-clock-meeting": "Meeting planner",
    "handy-unit-converter": "Unit converter",
    "handy-unit-converter-favorites": "Favorite unit conversions",
    "handy-unit-converter-recent": "Recent unit conversions",
    "handy-timer-duration": "Timer",
    [personalPackingTemplatesKey]: "Personal packing templates"
  };
  if (labels[key]) return labels[key];
  return key.replace(/^handy-/, "")
    .split(/[-_]/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function getBackupValuePreview(value) {
  const shorten = (text) => text.length > 72 ? `${text.slice(0, 69)}...` : text;
  if (value === null || value === undefined) return "Not set";
  if (typeof value === "string") return value.trim() ? shorten(value.trim()) : "Empty";
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) {
    if (!value.length) return "None";
    const labels = value.slice(0, 3).map((item) => {
      if (typeof item === "string" || typeof item === "number") return shorten(String(item));
      if (!item || typeof item !== "object") return "";
      const labelKey = ["name", "label", "title", "city", "code", "id"]
        .find((key) => typeof item[key] === "string" || typeof item[key] === "number");
      return labelKey ? shorten(String(item[labelKey])) : "";
    }).filter(Boolean);
    if (!labels.length) return `${value.length} saved item${value.length === 1 ? "" : "s"}`;
    const more = value.length > 3 ? `, +${value.length - 3} more` : "";
    return `${labels.join(", ")}${more}`;
  }
  if (typeof value === "object") {
    if (typeof value.from === "string" && typeof value.to === "string") {
      return `${value.from} to ${value.to}`;
    }
    const fields = Object.entries(value)
      .filter(([, fieldValue]) =>
        typeof fieldValue === "string"
        || typeof fieldValue === "number"
        || typeof fieldValue === "boolean"
      )
      .slice(0, 3)
      .map(([key, fieldValue]) => `${key}: ${shorten(String(fieldValue))}`);
    if (fields.length) return fields.join(", ");
    const fieldCount = Object.keys(value).length;
    return fieldCount ? `${fieldCount} saved field${fieldCount === 1 ? "" : "s"}` : "Empty";
  }
  return "Not set";
}

function getBackupTripLabel(trip) {
  if (!trip || typeof trip !== "object") return "Saved trip";
  const name = typeof trip.name === "string" && trip.name.trim()
    ? trip.name.trim()
    : "Unnamed trip";
  const destination = getTravelKitDestinationLabel(trip);
  return destination && destination !== name ? `${name} — ${destination}` : name;
}

function renderBackupRestoreChanges(currentData, backupData) {
  const changes = [];
  const hasCurrent = (key) => Object.prototype.hasOwnProperty.call(currentData, key);
  const hasBackup = (key) => Object.prototype.hasOwnProperty.call(backupData, key);
  const addChange = (category, action, label, details, selection) => {
    changes.push({ category, action, label, details, ...selection });
  };

  backupKeys.filter((key) => key !== travelKitStorageKey).forEach((key) => {
    const inCurrent = hasCurrent(key);
    const inBackup = hasBackup(key);
    if (!inCurrent && !inBackup) return;
    if (inCurrent && inBackup && backupValuesMatch(currentData[key], backupData[key])) return;

    const label = getBackupSettingLabel(key);
    if (!inCurrent && inBackup) {
      addChange(
        "setting-added",
        "Add setting",
        label,
        `Backup value: ${getBackupValuePreview(backupData[key])}`,
        { type: "setting", key, operation: "add" }
      );
    } else if (inCurrent && !inBackup) {
      addChange(
        "setting-removed",
        "Remove setting",
        label,
        `Current value: ${getBackupValuePreview(currentData[key])}`,
        { type: "setting", key, operation: "remove" }
      );
    } else {
      addChange(
        "setting-changed",
        "Change setting",
        label,
        `Current: ${getBackupValuePreview(currentData[key])}\nBackup: ${getBackupValuePreview(backupData[key])}`,
        { type: "setting", key, operation: "change" }
      );
    }
  });

  const currentTravelKit = currentData[travelKitStorageKey];
  const backupTravelKit = backupData[travelKitStorageKey];
  const currentTrips = Array.isArray(currentTravelKit?.trips) ? currentTravelKit.trips : [];
  const backupTrips = Array.isArray(backupTravelKit?.trips) ? backupTravelKit.trips : [];
  const currentTripsById = new Map(currentTrips.map((trip) => [trip.id, trip]));
  const backupTripIds = new Set(backupTrips.map((trip) => trip.id));

  backupTrips.forEach((backupTrip) => {
    const currentTrip = currentTripsById.get(backupTrip.id);
    if (!currentTrip) {
      addChange(
        "trip-added",
        "Add trip",
        getBackupTripLabel(backupTrip),
        "This trip is in the backup only.",
        { type: "trip", tripId: backupTrip.id, operation: "add" }
      );
    } else if (!backupValuesMatch(currentTrip, backupTrip)) {
      const currentLabel = getBackupTripLabel(currentTrip);
      const backupLabel = getBackupTripLabel(backupTrip);
      addChange(
        "trip-updated",
        "Update trip",
        backupLabel,
        currentLabel === backupLabel
          ? "Trip details differ from the current version."
          : `Current: ${currentLabel}\nBackup: ${backupLabel}`,
        { type: "trip", tripId: backupTrip.id, operation: "update" }
      );
    }
  });
  currentTrips.forEach((currentTrip) => {
    if (!backupTripIds.has(currentTrip.id)) {
      addChange(
        "trip-removed",
        "Remove trip",
        getBackupTripLabel(currentTrip),
        "This trip is not in the backup.",
        { type: "trip", tripId: currentTrip.id, operation: "remove" }
      );
    }
  });

  const currentActiveId = currentTravelKit?.activeId ?? null;
  const backupActiveId = backupTravelKit?.activeId ?? null;
  if (currentActiveId !== backupActiveId) {
    const getActiveTripLabel = (travelKit, activeId) => {
      if (activeId === null) return "None";
      const trip = travelKit?.trips?.find((item) => item.id === activeId);
      return trip ? getBackupTripLabel(trip) : "Unavailable";
    };
    addChange(
      "active-trip",
      "Change active trip",
      "Active trip selection",
      `Current: ${getActiveTripLabel(currentTravelKit, currentActiveId)}\nBackup: ${getActiveTripLabel(backupTravelKit, backupActiveId)}`,
      { type: "active-trip", operation: "change" }
    );
  }

  pendingBackupCurrentData = currentData;
  pendingBackupChanges = changes.map((change) => ({ ...change, selected: true }));
  backupChangeList.replaceChildren();
  pendingBackupChanges.forEach((change, index) => {
    const item = document.createElement("li");
    item.className = `backup-change-item ${change.category}`;
    const label = document.createElement("label");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = true;
    checkbox.setAttribute("aria-label", `${change.action}: ${change.label}`);
    checkbox.addEventListener("change", () => {
      pendingBackupChanges[index].selected = checkbox.checked;
      updateBackupRestoreSelectionControls();
    });
    const title = document.createElement("strong");
    title.textContent = `${change.action}: ${change.label}`;
    const content = document.createElement("span");
    content.className = "backup-change-content";
    content.append(title);
    if (change.details) {
      const details = document.createElement("span");
      details.textContent = change.details;
      content.append(details);
    }
    label.append(checkbox, content);
    item.append(label);
    backupChangeList.append(item);
  });
  updateBackupRestoreSelectionControls();
}

function getBackupRestoreSelectionSummary(selectedChanges, totalChanges) {
  if (!totalChanges) {
    return "This backup matches the current saved settings. Restoring it will not change anything.";
  }
  if (!selectedChanges.length) return "No changes selected. Select at least one change to restore.";

  const counts = {
    "setting-added": 0,
    "setting-changed": 0,
    "setting-removed": 0,
    "trip-added": 0,
    "trip-updated": 0,
    "trip-removed": 0,
    "active-trip": 0
  };
  selectedChanges.forEach(({ category }) => { counts[category] += 1; });

  const summaryParts = [];
  [
    ["setting-added", "add", "setting group"],
    ["setting-changed", "change", "setting group"],
    ["setting-removed", "remove", "setting group"],
    ["trip-added", "add", "trip"],
    ["trip-updated", "update", "trip"],
    ["trip-removed", "remove", "trip"]
  ].forEach(([category, verb, label]) => {
    const count = counts[category];
    if (count) summaryParts.push(`${verb} ${count} ${label}${count === 1 ? "" : "s"}`);
  });
  if (counts["active-trip"]) summaryParts.push("change the active trip");
  const selectedSummary = `Restoring selected changes will ${summaryParts.join(", ")}.`;
  return selectedChanges.length === totalChanges
    ? selectedSummary
    : `${selectedSummary} ${selectedChanges.length} of ${totalChanges} changes selected.`;
}

function buildSelectedBackupRestoreData(currentData, backupData, changes) {
  const selectedChanges = changes.filter((change) => change.selected);
  if (!selectedChanges.length) throw new Error("Select at least one change to restore.");
  if (selectedChanges.length === changes.length) return validateBackupData(backupData);

  const restored = JSON.parse(JSON.stringify(currentData));
  selectedChanges.filter((change) => change.type === "setting").forEach((change) => {
    if (change.operation === "remove") delete restored[change.key];
    else restored[change.key] = backupData[change.key];
  });

  const currentTravelKit = currentData[travelKitStorageKey];
  const backupTravelKit = backupData[travelKitStorageKey];
  const trips = Array.isArray(currentTravelKit?.trips) ? [...currentTravelKit.trips] : [];
  const backupTrips = Array.isArray(backupTravelKit?.trips) ? backupTravelKit.trips : [];
  const selectedTripChanges = selectedChanges.filter((change) => change.type === "trip");

  selectedTripChanges.forEach((change) => {
    const tripIndex = trips.findIndex((trip) => trip.id === change.tripId);
    if (change.operation === "remove") {
      if (tripIndex >= 0) trips.splice(tripIndex, 1);
      return;
    }

    const backupTrip = backupTrips.find((trip) => trip.id === change.tripId);
    if (!backupTrip) throw new Error("A selected trip is missing from the backup.");
    if (tripIndex >= 0) {
      trips[tripIndex] = backupTrip;
      return;
    }

    const backupIndex = backupTrips.findIndex((trip) => trip.id === change.tripId);
    let insertIndex = -1;
    for (let index = backupIndex - 1; index >= 0; index -= 1) {
      const previousIndex = trips.findIndex((trip) => trip.id === backupTrips[index].id);
      if (previousIndex >= 0) {
        insertIndex = previousIndex + 1;
        break;
      }
    }
    if (insertIndex < 0) {
      for (let index = backupIndex + 1; index < backupTrips.length; index += 1) {
        const nextIndex = trips.findIndex((trip) => trip.id === backupTrips[index].id);
        if (nextIndex >= 0) {
          insertIndex = nextIndex;
          break;
        }
      }
    }
    trips.splice(insertIndex < 0 ? trips.length : insertIndex, 0, backupTrip);
  });

  const activeTripChange = selectedChanges.find((change) => change.type === "active-trip");
  const activeId = activeTripChange
    ? backupTravelKit?.activeId ?? null
    : currentTravelKit?.activeId ?? null;
  if (activeId !== null && !trips.some((trip) => trip.id === activeId)) {
    throw new Error("Select the trip change for the active trip, or keep the current trip selection.");
  }

  if (selectedTripChanges.length || activeTripChange) {
    if (!backupTravelKit && !trips.length && activeId === null) {
      delete restored[travelKitStorageKey];
    } else {
      restored[travelKitStorageKey] = {
        ...(currentTravelKit || {}),
        activeId,
        trips
      };
    }
  }
  return validateBackupData(restored);
}

function updateBackupRestoreSelectionControls() {
  const totalChanges = pendingBackupChanges.length;
  const selectedChanges = pendingBackupChanges.filter((change) => change.selected);
  selectAllBackupChanges.disabled = totalChanges === 0;
  selectAllBackupChanges.checked = totalChanges > 0 && selectedChanges.length === totalChanges;
  selectAllBackupChanges.indeterminate =
    selectedChanges.length > 0 && selectedChanges.length < totalChanges;
  backupChangeSummary.textContent =
    getBackupRestoreSelectionSummary(selectedChanges, totalChanges);

  let selectionError = "";
  if (selectedChanges.length) {
    try {
      buildSelectedBackupRestoreData(
        pendingBackupCurrentData || {},
        pendingBackupData || {},
        pendingBackupChanges
      );
    } catch (error) {
      selectionError = error instanceof Error ? error.message : "The selected changes cannot be restored.";
    }
  }
  if (selectionError) {
    backupChangeSummary.textContent += ` ${selectionError}`;
    backupStatus.textContent = selectionError;
  }
  confirmBackupRestore.disabled = selectedChanges.length === 0 || Boolean(selectionError);
}

function resetBackupRestoreReview() {
  pendingBackupData = null;
  pendingBackupCurrentData = null;
  pendingBackupChanges = [];
  backupChangeList.replaceChildren();
  backupChangeSummary.textContent = "";
  selectAllBackupChanges.checked = false;
  selectAllBackupChanges.indeterminate = false;
  selectAllBackupChanges.disabled = true;
  confirmBackupRestore.disabled = true;
  confirmBackupRestore.textContent = "Restore selected changes";
}

function insertSelectedBackupChanges() {
  const shouldSelectAll = selectAllBackupChanges.checked;
  pendingBackupChanges.forEach((change, index) => {
    change.selected = shouldSelectAll;
    const checkbox = backupChangeList.querySelectorAll('input[type="checkbox"]')[index];
    if (checkbox) checkbox.checked = shouldSelectAll;
  });
  updateBackupRestoreSelectionControls();
}

function downloadSettingsBackup(data, fileNamePrefix) {
  const exportedAt = new Date().toISOString();
  const backup = {
    format: backupFormat,
    version: 1,
    exportedAt,
    data: validateBackupData(data)
  };
  const fileName = `${fileNamePrefix}-${exportedAt.slice(0, 10)}.json`;
  const objectUrl = URL.createObjectURL(
    new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" })
  );
  const download = document.createElement("a");
  download.href = objectUrl;
  download.download = fileName;
  document.body.append(download);
  try {
    download.click();
  } finally {
    download.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  }
  return fileName;
}

function createLastRestoreUndoRecord(data) {
  const createdAt = new Date();
  return {
    format: "handy-settings-restore-undo",
    version: 1,
    createdAt: createdAt.toISOString(),
    expiresAt: new Date(createdAt.getTime() + restoreUndoRetentionMs).toISOString(),
    data: validateBackupData(data)
  };
}

function readLastRestoreUndoRecord() {
  const stored = localStorage.getItem(lastRestoreUndoKey);
  if (!stored) return null;

  try {
    const record = JSON.parse(stored);
    if (
      !isBackupRecord(record)
      || record.format !== "handy-settings-restore-undo"
      || record.version !== 1
      || typeof record.createdAt !== "string"
      || !Number.isFinite(Date.parse(record.createdAt))
      || typeof record.expiresAt !== "string"
      || !Number.isFinite(Date.parse(record.expiresAt))
    ) throw new Error("The saved undo point is invalid.");

    if (Date.parse(record.expiresAt) <= Date.now()) {
      localStorage.removeItem(lastRestoreUndoKey);
      return null;
    }
    return {
      ...record,
      data: validateBackupData(record.data)
    };
  } catch (error) {
    try {
      localStorage.removeItem(lastRestoreUndoKey);
    } catch (cleanupError) {
      console.error("Could not remove the invalid Handy restore undo point.", cleanupError);
    }
    throw new Error(`The saved undo point could not be used: ${error.message}`);
  }
}

function showLastRestoreUndo(record) {
  pendingBackupUndo = record;
  const expiresAt = new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(record.expiresAt));
  backupUndoStatus.textContent =
    `Undo is available until ${expiresAt}. This undo point is stored on this device only.`;
  backupUndoPanel.hidden = false;
  const backupDetails = document.querySelector(".backup-settings");
  if (backupDetails) backupDetails.open = true;
}

function clearLastRestoreUndoUi() {
  pendingBackupUndo = null;
  backupUndoPanel.hidden = true;
  backupUndoStatus.textContent = "";
}

function initializeLastRestoreUndo() {
  try {
    const record = readLastRestoreUndoRecord();
    if (record) showLastRestoreUndo(record);
  } catch (error) {
    console.error("Could not load the Handy restore undo point.", error);
    backupStatus.textContent =
      "The saved undo point is unavailable. Use the downloaded safety backup if you need to revert.";
    const backupDetails = document.querySelector(".backup-settings");
    if (backupDetails) backupDetails.open = true;
  }
}

exportSettingsBackupButton.addEventListener("click", () => {
  try {
    const fileName = downloadSettingsBackup(readSettingsBackupData(), "handy-backup");
    backupStatus.textContent =
      `Backup downloaded as ${fileName}. Calculator history and QR text were not included.`;
    showToast("Handy backup downloaded.");
  } catch (error) {
    console.error("Could not create the Handy settings backup.", error);
    backupStatus.textContent = "Backup could not be created. Check your saved settings and try again.";
  }
});

importSettingsBackupButton.addEventListener("click", () => settingsBackupFile.click());

selectAllBackupChanges.addEventListener("change", insertSelectedBackupChanges);

settingsBackupFile.addEventListener("change", async () => {
  const file = settingsBackupFile.files[0];
  settingsBackupFile.value = "";
  if (!file) return;

  resetBackupRestoreReview();
  backupPreview.hidden = true;
  try {
    if (file.size > 1024 * 1024) throw new Error("Backup file is too large.");
    let backup;
    try {
      backup = JSON.parse(await file.text());
    } catch {
      throw new Error("Backup file is not valid JSON.");
    }
    if (
      !isBackupRecord(backup)
      || backup.format !== backupFormat
      || backup.version !== 1
      || typeof backup.exportedAt !== "string"
      || !Number.isFinite(Date.parse(backup.exportedAt))
    ) throw new Error("This is not a supported Handy backup.");
    const data = validateBackupData(backup.data);
    const currentData = readSettingsBackupData();
    pendingBackupData = data;
    document.querySelector("#backupPreviewDate").textContent =
      new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" })
        .format(new Date(backup.exportedAt));
    document.querySelector("#backupPreviewFormat").textContent =
      `Handy backup v${backup.version}`;
    document.querySelector("#backupPreviewFavorites").textContent =
      String(Array.isArray(data["handy-favorite-tools"]) ? data["handy-favorite-tools"].length : 0);
    document.querySelector("#backupPreviewTrips").textContent =
      String(data["handy-travel-kit"]?.trips?.length || 0);
    document.querySelector("#backupPreviewWorldClock").textContent =
      Array.isArray(data["handy-world-clock"]) ? `${data["handy-world-clock"].length} cities` : "None";
    const preset = data["handy-personalization-preset"];
    document.querySelector("#backupPreviewPreset").textContent =
      preset ? `${preset[0].toUpperCase()}${preset.slice(1)} mode` : "Custom layout";
    renderBackupRestoreChanges(currentData, data);
    backupPreview.hidden = false;
    backupStatus.textContent = "Backup verified. Review the preview, then restore or cancel.";
    backupPreview.scrollIntoView({ block: "nearest" });
  } catch (error) {
    resetBackupRestoreReview();
    backupPreview.hidden = true;
    backupStatus.textContent = error instanceof Error ? error.message : "Backup could not be restored.";
  }
});

confirmBackupRestore.addEventListener("click", () => {
  if (!pendingBackupData) return;
  const selectedChanges = pendingBackupChanges.filter((change) => change.selected);
  if (!selectedChanges.length) {
    backupStatus.textContent = "No changes selected. Nothing was restored.";
    return;
  }

  let currentData;
  let restoredData;
  try {
    currentData = readSettingsBackupData();
    if (!backupValuesMatch(currentData, pendingBackupCurrentData)) {
      renderBackupRestoreChanges(currentData, pendingBackupData);
      backupStatus.textContent =
        "Saved settings changed since this preview. Review the updated changes before restoring.";
      return;
    }
    restoredData = buildSelectedBackupRestoreData(
      currentData,
      pendingBackupData,
      pendingBackupChanges
    );
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "The selected changes cannot be restored.";
    backupStatus.textContent = errorMessage;
    return;
  }

  const confirmation = `Restore ${selectedChanges.length} selected change${selectedChanges.length === 1 ? "" : "s"}? Unselected settings and trips will remain unchanged. Calculator history and QR text will remain unchanged.`;
  if (!window.confirm(confirmation)) {
    backupStatus.textContent = "Restore canceled. No settings were changed.";
    return;
  }

  let safetyBackupFileName = "";
  try {
    safetyBackupFileName = downloadSettingsBackup(currentData, "handy-safety-before-restore");
    restoreSettingsBackup(restoredData);
    let undoNotice = "";
    try {
      const undoRecord = createLastRestoreUndoRecord(currentData);
      localStorage.setItem(lastRestoreUndoKey, JSON.stringify(undoRecord));
      showLastRestoreUndo(undoRecord);
      undoNotice = " One-click undo is available for seven days.";
    } catch (undoError) {
      console.error("Could not save an in-app Handy restore undo point.", undoError);
      try {
        localStorage.removeItem(lastRestoreUndoKey);
      } catch (cleanupError) {
        console.error("Could not remove the previous Handy restore undo point.", cleanupError);
      }
      clearLastRestoreUndoUi();
      undoNotice = " In-app undo could not be saved; use the downloaded safety backup if you need to revert.";
    }
    backupPreview.hidden = true;
    resetBackupRestoreReview();
    backupStatus.textContent =
      `Selected changes restored. Safety backup downloaded as ${safetyBackupFileName}.${undoNotice} Reloading to apply your settings…`;
    showToast("Backup restored.");
    setTimeout(() => window.location.reload(), 500);
  } catch (error) {
    console.error("Could not restore the Handy backup.", error);
    const errorMessage = error instanceof Error ? error.message : "Backup could not be restored.";
    backupStatus.textContent = safetyBackupFileName
      ? `Restore failed. Safety backup downloaded as ${safetyBackupFileName}. ${errorMessage}`
      : `Restore stopped because a safety backup could not be created. ${errorMessage}`;
  }
});

cancelBackupRestore.addEventListener("click", () => {
  resetBackupRestoreReview();
  backupPreview.hidden = true;
  backupStatus.textContent = "Restore canceled.";
});

undoBackupRestoreButton.addEventListener("click", () => {
  let undoData;
  let currentData;
  try {
    const undoRecord = readLastRestoreUndoRecord();
    if (!undoRecord) {
      clearLastRestoreUndoUi();
      backupStatus.textContent = "The undo point has expired or is no longer available.";
      return;
    }
    pendingBackupUndo = undoRecord;
    undoData = undoRecord.data;
    currentData = readSettingsBackupData();
  } catch (error) {
    console.error("Could not prepare the Handy restore undo.", error);
    clearLastRestoreUndoUi();
    backupStatus.textContent =
      "Undo could not start because the saved undo point or current settings could not be read.";
    return;
  }

  if (!window.confirm(
    "Undo the last restore? This replaces the current settings with their pre-restore state. A safety backup of the current settings will be downloaded first."
  )) {
    backupStatus.textContent = "Undo canceled. No settings were changed.";
    return;
  }

  let safetyBackupFileName = "";
  try {
    safetyBackupFileName = downloadSettingsBackup(currentData, "handy-safety-before-undo");
    restoreSettingsBackup(undoData);
  } catch (error) {
    console.error("Could not undo the Handy restore.", error);
    const errorMessage = error instanceof Error ? error.message : "Undo could not be completed.";
    backupStatus.textContent = safetyBackupFileName
      ? `Undo failed. Safety backup downloaded as ${safetyBackupFileName}. ${errorMessage}`
      : `Undo stopped because a safety backup could not be created. ${errorMessage}`;
    return;
  }

  let cleanupWarning = "";
  try {
    localStorage.removeItem(lastRestoreUndoKey);
  } catch (error) {
    console.error("Could not clear the used Handy restore undo point.", error);
    cleanupWarning = " The undo point could not be cleared from this device.";
  }
  clearLastRestoreUndoUi();
  backupStatus.textContent =
    `Last restore undone. Safety backup downloaded as ${safetyBackupFileName}.${cleanupWarning} Reloading to apply your settings…`;
  showToast("Last restore undone.");
  setTimeout(() => window.location.reload(), 500);
});

initializeLastRestoreUndo();

const clearLocalDataButton = document.querySelector("#clearLocalData");
const privacyStatus = document.querySelector("#privacyStatus");
const feedbackCategory = document.querySelector("#feedbackCategory");
const feedbackDetails = document.querySelector("#feedbackDetails");
const saveFeedbackButton = document.querySelector("#saveFeedback");
const exportFeedbackButton = document.querySelector("#exportFeedback");
const openFeedbackIssueButton = document.querySelector("#openFeedbackIssue");
const feedbackStatus = document.querySelector("#feedbackStatus");

clearLocalDataButton.addEventListener("click", () => {
  if (!window.confirm("Clear all Handy preferences, favorites, history, and cached tool data stored in this browser?")) {
    privacyStatus.textContent = "Local data was not cleared.";
    return;
  }

  try {
    const handyKeys = [
      ...backupKeys,
      lastRestoreUndoKey,
      "handy-calculator-history",
      "handy-qr-settings",
      "handy-qr-templates",
      "handy-qr-scan-history",
      "handy-diagnostics-last-checked",
      recentSearchesKey,
      personalizationPresetKey,
      personalPackingTemplatesChangedAtKey,
      feedbackDraftKey
    ];
    handyKeys.forEach((key) => localStorage.removeItem(
      backupKeys.includes(key) || key === personalPackingTemplatesChangedAtKey
        ? getSettingsStorageKey(key)
        : key
    ));
    for (let index = localStorage.length - 1; index >= 0; index -= 1) {
      const key = localStorage.key(index);
      if (
        key?.startsWith("handy-sync-undo:")
        || key?.startsWith(travelKitAccountStoragePrefix)
      ) localStorage.removeItem(key);
    }
    sessionStorage.removeItem("handy-last-qr-result");
    privacyStatus.textContent = "Handy local data cleared. Reloading…";
    showToast("Handy local data cleared.");
    setTimeout(() => window.location.reload(), 500);
  } catch (error) {
    console.error("Could not clear Handy local data.", error);
    privacyStatus.textContent = "Local data could not be cleared. Please check browser storage settings.";
  }
});

function readFeedbackDraft() {
  try {
    const draft = JSON.parse(localStorage.getItem(feedbackDraftKey) || "null");
    if (!draft || typeof draft !== "object") return null;
    if (!["bug", "feature", "accessibility", "praise"].includes(draft.category)) return null;
    if (typeof draft.details !== "string") return null;
    return draft;
  } catch {
    return null;
  }
}

function getFeedbackText() {
  return [
    "Handy feedback",
    `Category: ${feedbackCategory.value}`,
    "",
    feedbackDetails.value.trim() || "(No details provided)"
  ].join("\n");
}

const savedFeedback = readFeedbackDraft();
if (savedFeedback) {
  feedbackCategory.value = savedFeedback.category;
  feedbackDetails.value = savedFeedback.details;
  feedbackStatus.textContent = "Feedback draft restored.";
}

saveFeedbackButton.addEventListener("click", () => {
  try {
    localStorage.setItem(feedbackDraftKey, JSON.stringify({
      category: feedbackCategory.value,
      details: feedbackDetails.value.slice(0, 2000)
    }));
    feedbackStatus.textContent = "Feedback draft saved on this device.";
  } catch (error) {
    console.error("Could not save the feedback draft.", error);
    feedbackStatus.textContent = "The feedback draft could not be saved.";
  }
});

exportFeedbackButton.addEventListener("click", () => {
  const blob = new Blob([getFeedbackText()], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const download = document.createElement("a");
  download.href = url;
  download.download = "handy-feedback.txt";
  document.body.append(download);
  download.click();
  download.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
  feedbackStatus.textContent = "Feedback text exported.";
});

openFeedbackIssueButton.addEventListener("click", () => {
  const title = encodeURIComponent(`Handy feedback: ${feedbackCategory.value}`);
  const body = encodeURIComponent(getFeedbackText());
  window.open(
    `https://github.com/Reynaldsapico123/Handy/issues/new?title=${title}&body=${body}`,
    "_blank",
    "noopener,noreferrer"
  );
  feedbackStatus.textContent = "GitHub issue form opened. Nothing was sent automatically.";
});

const cloudFeedbackForm = document.querySelector("#handyCloudFeedbackForm");
const cloudFeedbackRatingButtons = [...document.querySelectorAll("[data-feedback-rating]")];
const cloudFeedbackCategory = document.querySelector("#handyFeedbackCategory");
const cloudFeedbackDetails = document.querySelector("#handyFeedbackDetails");
const cloudFeedbackAuthStatus = document.querySelector("#handyFeedbackAuthStatus");
const cloudFeedbackSignIn = document.querySelector("#handyFeedbackSignIn");
const cloudFeedbackSubmit = document.querySelector("#handyFeedbackSubmit");
const cloudFeedbackStatus = document.querySelector("#handyFeedbackStatus");
let selectedFeedbackRating = 0;
let cloudFeedbackSession = null;

packingChecklistFeedbackButton.addEventListener("click", () => {
  window.navigateHandyPage("feedback");
  cloudFeedbackCategory.value = "feature";
  cloudFeedbackDetails.value = "Travel Kit mobile packing checklist feedback:\n\nWhat felt easy or confusing? What would you change?\n\nDevice/browser (optional): ";
  cloudFeedbackStatus.textContent = "Review the prompt, choose a rating, and sign in if you want to submit. Nothing was sent.";
  cloudFeedbackRatingButtons[0]?.focus({ preventScroll: true });
});

async function ensureFeedbackAccountLoaded() {
  await loadScript("account.js");
  if (typeof window.handyGetFeedbackSession !== "function") {
    throw new Error("Account feedback is unavailable.");
  }
  return window.handyGetFeedbackSession();
}

async function refreshHandyFeedbackAuth() {
  try {
    const session = await ensureFeedbackAccountLoaded();
    cloudFeedbackSession = session;
    if (session.user) {
      cloudFeedbackAuthStatus.textContent = `Signed in as ${session.user.email || "your Handy account"}.`;
      cloudFeedbackSignIn.hidden = true;
      cloudFeedbackSubmit.disabled = selectedFeedbackRating === 0;
    } else {
      cloudFeedbackAuthStatus.textContent = "Sign in to send feedback to your Handy account.";
      cloudFeedbackSignIn.hidden = false;
      cloudFeedbackSubmit.disabled = true;
    }
  } catch (error) {
    console.error("Could not check the feedback account.", error);
    cloudFeedbackSession = null;
    cloudFeedbackAuthStatus.textContent = "Account feedback is unavailable right now.";
    cloudFeedbackSignIn.hidden = false;
    cloudFeedbackSubmit.disabled = true;
  }
}
window.refreshHandyFeedbackAuth = refreshHandyFeedbackAuth;

cloudFeedbackRatingButtons.forEach((button) => {
  button.addEventListener("click", () => {
    selectedFeedbackRating = Number(button.dataset.feedbackRating);
    cloudFeedbackRatingButtons.forEach((ratingButton) => {
      ratingButton.setAttribute(
        "aria-checked",
        String(ratingButton === button)
      );
    });
    cloudFeedbackSubmit.disabled =
      selectedFeedbackRating === 0 || !cloudFeedbackSession?.user;
  });
});

cloudFeedbackSignIn.addEventListener("click", () => {
  if (typeof window.openHandyAccount === "function") {
    window.openHandyAccount();
  }
});

cloudFeedbackForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!selectedFeedbackRating) {
    cloudFeedbackStatus.textContent = "Choose a rating before sending.";
    return;
  }
  const details = cloudFeedbackDetails.value.trim();
  if (!details) {
    cloudFeedbackStatus.textContent = "Add a few details before sending.";
    cloudFeedbackDetails.focus();
    return;
  }
  cloudFeedbackSubmit.disabled = true;
  cloudFeedbackStatus.textContent = "Sending feedback…";
  try {
    const session = await ensureFeedbackAccountLoaded();
    const { error } = await session.insertFeedback({
      rating: selectedFeedbackRating,
      category: cloudFeedbackCategory.value,
      details: details.slice(0, 2000),
      page: getCurrentHandyPage(),
      appVersion: "1.0.0",
      buildId: document.querySelector('meta[name="handy-build"]')?.content || "unknown"
    });
    if (error) throw error;
    cloudFeedbackStatus.textContent = "Thanks—your feedback was sent.";
    cloudFeedbackDetails.value = "";
  } catch (error) {
    console.error("Could not send Handy feedback.", error);
    cloudFeedbackStatus.textContent =
      error.message === "Sign in to send feedback."
        ? "Sign in before sending feedback."
        : "Feedback could not be sent. Try again.";
  } finally {
    await refreshHandyFeedbackAuth();
  }
});

const diagnosticConnection = document.querySelector("#diagnosticConnection");
const diagnosticMode = document.querySelector("#diagnosticMode");
const diagnosticWorker = document.querySelector("#diagnosticWorker");
const diagnosticCache = document.querySelector("#diagnosticCache");
const diagnosticCacheVersion = document.querySelector("#diagnosticCacheVersion");
const diagnosticCacheEntries = document.querySelector("#diagnosticCacheEntries");
const diagnosticPendingUpdate = document.querySelector("#diagnosticPendingUpdate");
const diagnosticLastChecked = document.querySelector("#diagnosticLastChecked");
const diagnosticVersion = document.querySelector("#diagnosticVersion");
const diagnosticBuild = document.querySelector("#diagnosticBuild");
const diagnosticProduction = document.querySelector("#diagnosticProduction");
const diagnosticUpdateHistory = document.querySelector("#diagnosticUpdateHistory");
const diagnosticsStatus = document.querySelector("#diagnosticsStatus");
const offlineRecoveryStatus = document.querySelector("#offlineRecoveryStatus");
const refreshDiagnosticsButton = document.querySelector("#refreshDiagnostics");
const copyDiagnosticsButton = document.querySelector("#copyDiagnostics");
const clearUpdateHistoryButton = document.querySelector("#clearUpdateHistory");

async function refreshDiagnostics() {
  const checkedAt = new Date();
  diagnosticLastChecked.textContent = new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(checkedAt);
  localStorage.setItem("handy-diagnostics-last-checked", checkedAt.toISOString());
  diagnosticVersion.textContent =
    document.querySelector('meta[name="handy-version"]')?.content || "Unknown";
  diagnosticBuild.textContent =
    document.querySelector('meta[name="handy-build"]')?.content || "Unknown";
  diagnosticProduction.textContent =
    document.querySelector('meta[name="handy-production-url"]')?.content || "Unknown";
  let updateHistory = [];
  try {
    const saved = JSON.parse(localStorage.getItem(updateHistoryKey) || "[]");
    updateHistory = Array.isArray(saved) ? saved.slice(0, 5) : [];
  } catch {
    updateHistory = [];
  }
  diagnosticUpdateHistory.textContent = updateHistory.length
    ? updateHistory.map((entry) => `${entry.build} · ${entry.at}`).join("; ")
    : "No updates recorded";
  diagnosticConnection.textContent = navigator.onLine ? "Online" : "Offline";
  diagnosticMode.textContent = isInstalledApp()
    ? "Installed PWA"
    : window.matchMedia("(display-mode: browser)").matches
      ? "Browser"
      : "Standard web";

  if (!("serviceWorker" in navigator)) {
    diagnosticWorker.textContent = "Unavailable";
    diagnosticPendingUpdate.textContent = "Unavailable";
  } else {
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      diagnosticWorker.textContent = navigator.serviceWorker.controller
        ? registration?.active
          ? "Active and controlling"
          : "Controlling"
        : registration
          ? "Registered, waiting for activation"
          : "Not registered";
      diagnosticPendingUpdate.textContent = registration?.waiting
        ? "Update waiting"
        : registration?.installing
          ? "Update installing"
          : "No pending update";
    } catch (error) {
      console.error("Could not read service-worker diagnostics.", error);
      diagnosticWorker.textContent = "Status unavailable";
      diagnosticPendingUpdate.textContent = "Status unavailable";
    }
  }

  if (!("caches" in window)) {
    diagnosticCache.textContent = "Unavailable";
    diagnosticCacheVersion.textContent = "Unavailable";
  } else {
    try {
      const cacheNames = await caches.keys();
      const handyCaches = cacheNames.filter((name) => name.startsWith("handy-"));
      diagnosticCache.textContent = handyCaches.length
        ? `${handyCaches.length} Handy cache${handyCaches.length === 1 ? "" : "s"} found`
        : "No Handy cache found";
      diagnosticCacheVersion.textContent = handyCaches.join(", ") || "None";
      let cachedEntries = 0;
      await Promise.all(handyCaches.map(async (name) => {
        const cache = await caches.open(name);
        cachedEntries += (await cache.keys()).length;
      }));
      diagnosticCacheEntries.textContent = handyCaches.length
        ? `${cachedEntries} cached request${cachedEntries === 1 ? "" : "s"}`
        : "No cached requests";
      offlineRecoveryStatus.textContent = handyCaches.length
        ? "Offline recovery ready. A cached app version is available."
        : "Offline recovery missing. Refresh while online to create the cache.";
    } catch (error) {
      console.error("Could not read offline-cache diagnostics.", error);
      diagnosticCache.textContent = "Status unavailable";
      diagnosticCacheVersion.textContent = "Status unavailable";
      diagnosticCacheEntries.textContent = "Status unavailable";
      offlineRecoveryStatus.textContent = "Offline recovery status unavailable.";
    }
  }
}

refreshDiagnosticsButton.addEventListener("click", async () => {
  await refreshDiagnostics();
  diagnosticsStatus.textContent = "Diagnostics refreshed.";
});

copyDiagnosticsButton.addEventListener("click", async () => {
  await refreshDiagnostics();
  const summary = [
    `Handy diagnostics`,
    `App version: ${diagnosticVersion.textContent}`,
    `Build: ${diagnosticBuild.textContent}`,
    `Production: ${diagnosticProduction.textContent}`,
    `Connection: ${diagnosticConnection.textContent}`,
    `App mode: ${diagnosticMode.textContent}`,
    `Service worker: ${diagnosticWorker.textContent}`,
    `Offline cache: ${diagnosticCache.textContent}`,
    `Cache version: ${diagnosticCacheVersion.textContent}`,
    `Cached assets: ${diagnosticCacheEntries.textContent}`,
    `Pending update: ${diagnosticPendingUpdate.textContent}`,
    `Last checked: ${diagnosticLastChecked.textContent}`,
    `Update history: ${diagnosticUpdateHistory.textContent}`
  ].join("\n");

  try {
    if (!navigator.clipboard?.writeText) throw new Error("Clipboard access is unavailable.");
    await navigator.clipboard.writeText(summary);
    diagnosticsStatus.textContent = "Diagnostics copied.";
  } catch (error) {
    console.error("Could not copy diagnostics.", error);
    diagnosticsStatus.textContent = "Clipboard unavailable.";
  }
});

clearUpdateHistoryButton.addEventListener("click", () => {
  localStorage.removeItem(updateHistoryKey);
  sessionStorage.removeItem("handy-update-dismissed");
  diagnosticUpdateHistory.textContent = "No updates recorded";
  diagnosticsStatus.textContent = "Update history cleared.";
});


const accountButton = document.querySelector("#accountButton");

accountButton?.addEventListener("click", async () => {
  try {
    await loadScript("account.js");
    if (typeof window.openHandyAccount === "function") {
      window.openHandyAccount();
    }
  } catch (error) {
    console.error("Could not load Handy account.", error);
    showToast("Account could not be loaded.");
  }
});

if (new URLSearchParams(window.location.search).get("openAccount") === "1") {
  const cleanUrl = new URL(window.location.href);
  cleanUrl.searchParams.delete("openAccount");
  window.history.replaceState(window.history.state, "", cleanUrl);
  window.addEventListener("load", () => accountButton?.click(), { once: true });
}

const welcomeModal = document.querySelector("#welcomeModal");
const welcomeBack = document.querySelector("#welcomeBack");
const welcomeNext = document.querySelector("#welcomeNext");
const welcomeSkip = document.querySelector("#welcomeSkip");
const welcomeSteps = [...document.querySelectorAll("[data-welcome-step]")];
const welcomeProgress = welcomeModal.querySelectorAll(".welcome-progress span");
let welcomeStepIndex = 0;

function dismissWelcome({ completed = false } = {}) {
  localStorage.setItem(welcomeDismissedKey, "true");
  if (completed) {
    localStorage.removeItem("handy-welcome-skipped");
  } else {
    localStorage.setItem("handy-welcome-skipped", "true");
  }
  welcomeModal.hidden = true;
}

function renderWelcomeStep() {
  welcomeSteps.forEach((step, index) => {
    step.hidden = index !== welcomeStepIndex;
  });
  welcomeProgress.forEach((dot, index) => {
    dot.classList.toggle("active", index === welcomeStepIndex);
  });
  welcomeBack.disabled = welcomeStepIndex === 0;
  welcomeNext.textContent = welcomeStepIndex === welcomeSteps.length - 1
    ? "Start using Handy"
    : "Next";
}

welcomeBack.addEventListener("click", () => {
  welcomeStepIndex = Math.max(0, welcomeStepIndex - 1);
  renderWelcomeStep();
});

welcomeNext.addEventListener("click", () => {
  if (welcomeStepIndex < welcomeSteps.length - 1) {
    welcomeStepIndex += 1;
    renderWelcomeStep();
  } else {
    dismissWelcome({ completed: true });
  }
});

welcomeModal.querySelectorAll("[data-close-welcome]").forEach((button) => {
  button.addEventListener("click", () => dismissWelcome());
});

welcomeSkip.addEventListener("click", () => dismissWelcome());

window.addEventListener("load", () => {
  const directTool = new URL(window.location.href).searchParams.has("tool");
  const embedded = new URL(window.location.href).searchParams.has("embed");
  const sharedTrip = new URL(window.location.href).searchParams.has("trip");
  const currentPage = getCurrentHandyPage();
  const directPage = currentPage !== "home";
  if (directTool || embedded || sharedTrip || directPage || localStorage.getItem(welcomeDismissedKey) === "true") return;
  welcomeStepIndex = 0;
  renderWelcomeStep();
  window.openAccessibleModal(welcomeModal);
  welcomeModal.hidden = false;
});

window.addEventListener("online", refreshDiagnostics);
window.addEventListener("offline", refreshDiagnostics);
window.addEventListener("load", refreshDiagnostics);
window.addEventListener("handy-cache-recovery", (event) => {
  if (offlineRecoveryStatus) {
    offlineRecoveryStatus.textContent =
      `Offline recovery: ${event.detail?.message || "Status unavailable."}`;
  }
  if (event.detail?.state === "blocked") refreshDiagnostics();
});
refreshDiagnostics();

document.querySelector(".learn-link").addEventListener("click", (event) => {
  event.preventDefault();
  openLinkedTool("guides");
});

