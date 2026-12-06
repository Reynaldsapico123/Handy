(() => {
  const themeToggle = document.querySelector("#themeToggle");
  const accountButton = document.querySelector("#accountButton");
  const menuToggle = document.querySelector("#menuToggle");
  const mobileMenu = document.querySelector("#mobileMenu");
  const connectionStatus = document.querySelector("#connectionStatus");
  const connectionStatusText = document.querySelector("#connectionStatusText");

  function setTheme(isDark) {
    document.body.classList.toggle("dark", isDark);
    themeToggle?.setAttribute("aria-label", isDark ? "Switch to light mode" : "Switch to dark mode");
    themeToggle?.setAttribute("aria-pressed", String(isDark));
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.content = isDark ? "#171820" : "#f7f8fc";
  }

  let isDark = false;
  try { isDark = localStorage.getItem("handy-theme") === "dark"; } catch {}
  setTheme(isDark);

  themeToggle?.addEventListener("click", () => {
    isDark = !document.body.classList.contains("dark");
    try { localStorage.setItem("handy-theme", isDark ? "dark" : "light"); } catch {}
    setTheme(isDark);
  });

  function closeMenu() {
    if (!mobileMenu || !menuToggle) return;
    mobileMenu.hidden = true;
    menuToggle.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", "Open navigation menu");
  }
  menuToggle?.addEventListener("click", () => {
    if (!mobileMenu) return;
    const open = mobileMenu.hidden;
    mobileMenu.hidden = !open;
    menuToggle.classList.toggle("open", open);
    menuToggle.setAttribute("aria-expanded", String(open));
    menuToggle.setAttribute("aria-label", open ? "Close navigation menu" : "Open navigation menu");
  });
  mobileMenu?.querySelectorAll("a").forEach((link) => link.addEventListener("click", closeMenu));
  document.addEventListener("keydown", (event) => { if (event.key === "Escape") closeMenu(); });

  function updateConnection() {
    const online = navigator.onLine;
    if (connectionStatus) connectionStatus.dataset.state = online ? "online" : "offline";
    if (connectionStatusText) connectionStatusText.textContent = online ? "Online" : "Offline";
  }
  window.addEventListener("online", updateConnection);
  window.addEventListener("offline", updateConnection);
  updateConnection();

  accountButton?.addEventListener("click", () => {
    try { localStorage.setItem("handy-welcome-dismissed", "true"); } catch {}
    window.location.assign("/?openAccount=1");
  });
})();
