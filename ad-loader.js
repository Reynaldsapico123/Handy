(() => {
  const loadAdsterraBanner = () => {
    const hostname = window.location.hostname;
    const isAdFrame = hostname === "handy-ads.pages.dev" && window.location.pathname === "/ad-frame/";
    const isSite = ["usehandy.online", "www.usehandy.online"].includes(hostname);
    if (!isAdFrame && !isSite) return;

    const container = document.getElementById("adsterra-banner");
    if (!container) return;

    if (isAdFrame) {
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
      return;
    }

    if (!isSite) return;

    const frame = document.createElement("iframe");
    frame.title = "Advertisement";
    frame.width = "320";
    frame.height = "50";
    frame.loading = "lazy";
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    frame.src = "https://handy-ads.pages.dev/ad-frame/";
    frame.setAttribute("frameborder", "0");
    frame.setAttribute(
      "sandbox",
      "allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
    );
    container.replaceChildren(frame);
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", loadAdsterraBanner, { once: true });
  } else {
    loadAdsterraBanner();
  }
})();
