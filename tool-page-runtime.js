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
      embeddedDocument.body.classList.toggle("dark", localStorage.getItem("handy-theme") === "dark");
      embeddedDocument.body.style.paddingBottom = "0";
      const header = embeddedDocument.querySelector(".header");
      if (header) header.style.display = "none";
      const footer = embeddedDocument.querySelector("footer");
      if (footer) footer.style.display = "none";
      const main = embeddedDocument.querySelector("#mainContent");
      if (main) main.style.height = "100vh";

      if (frame.classList.contains("page-embed-tool")) {
        const loading = frame.parentElement?.querySelector(".tool-loading");
        let observer;
        const revealTool = () => {
          const modal = embeddedDocument.querySelector(".tool-modal");
          if (!modal || modal.hidden) return false;
          frame.classList.add("is-ready");
          if (loading) loading.hidden = true;
          observer?.disconnect();
          return true;
        };
        observer = new MutationObserver(revealTool);
        observer.observe(embeddedDocument.body, {
          attributes: true,
          attributeFilter: ["hidden"],
          childList: true,
          subtree: true
        });
        if (!revealTool() && loading) {
          window.setTimeout(() => {
            if (!frame.classList.contains("is-ready")) {
              loading.textContent = "This tool is taking longer than expected. Reload the page to try again.";
            }
          }, 10000);
        }
      }
    } catch {
      // Keep the native tool page available if same-origin access is blocked.
    }
  }, true);
})();
