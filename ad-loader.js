(() => {
  const loadAdsterraBanner = () => {
    if (!["usehandy.online", "www.usehandy.online"].includes(window.location.hostname)) return;
    const container = document.getElementById("adsterra-banner");
    if (!container) return;

    window.atOptions = {
      key: "5328d0f437aa3959075485df90831b7d",
      format: "iframe",
      height: 50,
      width: 320,
      params: {}
    };
    const script = document.createElement("script");
    script.async = true;
    script.dataset.cfasync = "false";
    script.src = "https://bauval.org/22/5328d0f437aa3959075485df90831b7d";
    container.append(script);
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", loadAdsterraBanner, { once: true });
  } else {
    loadAdsterraBanner();
  }
})();
