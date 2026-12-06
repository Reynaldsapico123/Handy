(() => {
  const root = document.documentElement;
  let dark = false;
  try {
    dark = localStorage.getItem("handy-theme") === "dark";
  } catch {
    // Keep the light theme if browser storage is unavailable.
  }

  function applyTheme() {
    root.classList.toggle("theme-dark", dark);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = dark ? "#171820" : "#f7f8fc";
    const button = document.querySelector("#siteThemeToggle");
    if (button) {
      button.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
      button.setAttribute("aria-pressed", String(dark));
    }
    for (const frame of document.querySelectorAll("iframe.page-embed")) {
      try {
        frame.contentDocument?.body?.classList.toggle("dark", dark);
      } catch {
        // The iframe will still read the saved theme when it initializes.
      }
    }
  }

  applyTheme();
  document.addEventListener("DOMContentLoaded", () => {
    applyTheme();
    document.querySelector("#siteThemeToggle")?.addEventListener("click", () => {
      dark = !dark;
      try { localStorage.setItem("handy-theme", dark ? "dark" : "light"); } catch {}
      applyTheme();
    });
    document.querySelectorAll("iframe.page-embed").forEach((frame) => {
      frame.addEventListener("load", applyTheme);
    });
  }, { once: true });
  window.addEventListener("storage", (event) => {
    if (event.key !== "handy-theme") return;
    dark = event.newValue === "dark";
    applyTheme();
  });
})();
