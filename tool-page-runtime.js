(() => {
  const welcomeKey = "handy-welcome-dismissed";
  let previousWelcomeValue = null;
  let couldReadStorage = false;

  try {
    previousWelcomeValue = localStorage.getItem(welcomeKey);
    localStorage.setItem(welcomeKey, "true");
    couldReadStorage = true;
  } catch {
    // The embedded section remains usable if browser storage is unavailable.
  }

  window.addEventListener("pagehide", () => {
    if (!couldReadStorage) return;
    try {
      if (previousWelcomeValue === null) localStorage.removeItem(welcomeKey);
      else localStorage.setItem(welcomeKey, previousWelcomeValue);
    } catch {
      // Storage may be disabled after the page has loaded.
    }
  }, { once: true });

  document.addEventListener("load", (event) => {
    const frame = event.target;
    if (!(frame instanceof HTMLIFrameElement) || !frame.classList.contains("page-embed")) return;
    try {
      const embeddedDocument = frame.contentDocument;
      if (!embeddedDocument?.body) return;
      embeddedDocument.body.classList.add("handy-embedded-app");
      embeddedDocument.body.style.paddingBottom = "0";
      const header = embeddedDocument.querySelector(".header");
      if (header) header.style.display = "none";
      const footer = embeddedDocument.querySelector("footer");
      if (footer) footer.style.display = "none";
      const main = embeddedDocument.querySelector("#mainContent");
      if (main) main.style.height = "100vh";
    } catch {
      // Keep the native tool page available if same-origin access is blocked.
    }
  }, true);
})();
