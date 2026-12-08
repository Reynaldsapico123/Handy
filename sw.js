const CACHE_NAME = "handy-v20";
const APP_SHELL = [
  "/",
  "/tools/",
  "/calculator",
  "/unit-converter",
  "/bill-splitter",
  "/recipe-scaler",
  "/timer",
  "/guides",
  "/world-clock",
  "/currency",
  "/qr-code",
  "/calculator/",
  "/unit-converter/",
  "/bill-splitter/",
  "/recipe-scaler/",
  "/timer/",
  "/world-clock/",
  "/currency-converter/",
  "/qr-code-generator/",
  "/qr-code-scanner/",
  "/password-generator/",
  "/color-converter/",
  "/merge-pdf/",
  "/split-pdf/",
  "/compress-pdf/",
  "/travel-kit/",
  "/learn/",
  "/about/",
  "/privacy/",
  "/feedback/",
  "/icons/handy-192.png",
  "/icons/handy-512.png",
  "/manifest.webmanifest",
  "/ad-loader.js",
  "/favicon.svg",
  "/social-preview.svg"
];
const TOOL_ASSETS = [
  "/script.js",
  "/travel-kit-app.js",
  "/styles.css",
  "/styles-home.css",
  "/app-style-loader.js",
  "/app-script-loader.js",
  "/tools-directory.js",
  "/itinerary-notes.js",
  "/calculator.js",
  "/calculator.css",
  "/unit-converter.js",
  "/unit-converter.css",
  "/bill-splitter.js",
  "/fragments/bill-splitter.html",
  "/bill-splitter.css",
  "/recipe-scaler.js",
  "/fragments/recipe-scaler.html",
  "/recipe-scaler.css",
  "/fragments/calculator.html",
  "/fragments/color-converter.html",
  "/fragments/currency.html",
  "/fragments/guides.html",
  "/fragments/password-generator.html",
  "/fragments/qr-code.html",
  "/fragments/timer.html",
  "/fragments/unit-converter.html",
  "/fragments/world-clock.html",
  "/timer.js",
  "/timer.css",
  "/guides.js",
  "/guides.css",
  "/world-clock.js",
  "/world-clock.css",
  "/currency.js",
  "/currency.css",
  "/qr-code.js",
  "/qr-code.css",
  "/password-generator.js",
  "/password-generator.css",
  "/color-converter.js",
  "/color-converter.css",
  "/merge-pdf.js",
  "/merge-pdf.css",
  "/split-pdf-tool.html",
  "/split-pdf-tool.css",
  "/split-pdf-tool.js",
  "/tool-theme.js",
  "/pdf-tool-theme.js",
  "/compress-pdf-tool.html",
  "/compress-pdf-tool.css",
  "/compress-pdf-tool.js",
  "/vendor/pdfjs.min.mjs",
  "/vendor/pdf.worker.min.mjs",
  "/node_modules/qrcode-generator/dist/qrcode.js",
  "/node_modules/jsqr/dist/jsQR.js"
];

function getBuildId(html) {
  return html.match(/<meta name="handy-build" content="([^"]+)"/)?.[1] || null;
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const response = await fetch("/");
    if (!response.ok) throw new Error("Could not load the app shell for offline caching.");
    const html = await response.text();
    const assets = [...html.matchAll(/(?:src|href)="([^"]+\.(?:css|js)(?:\?[^"]*)?)"/g)]
      .map(([, asset]) => new URL(asset, self.location.origin))
      .filter((url) => url.origin === self.location.origin)
      .map((url) => `${url.pathname}${url.search}`);
    const buildId = getBuildId(html);
    if (!buildId) throw new Error("Could not determine the app build for offline caching.");
    const toolAssets = TOOL_ASSETS.map((asset) => `${asset}?v=${encodeURIComponent(buildId)}`);
    const cache = await caches.open(CACHE_NAME);
    try {
      await cache.addAll([...new Set([...APP_SHELL, ...assets, ...toolAssets])]);
    } catch (error) {
      await caches.delete(CACHE_NAME);
      throw error;
    }
  })());
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET" || new URL(event.request.url).origin !== self.location.origin) return;
  const isApiRequest = new URL(event.request.url).pathname.startsWith("/api/");
  event.respondWith(
    (async () => {
      try {
        const response = await fetch(event.request, isApiRequest ? { cache: "reload" } : undefined);
        const cacheControl = response.headers.get("cache-control") || "";
        const isNoStore = /(?:^|,)\s*no-store\s*(?:,|$)/i.test(cacheControl);
        if (response.ok && !response.redirected && !isNoStore && !isApiRequest) {
          const cache = await caches.open(CACHE_NAME);
          if ((response.headers.get("content-type") || "").includes("text/html")) {
            const cachedShell = await cache.match("/");
            const cachedBuildId = cachedShell ? getBuildId(await cachedShell.text()) : null;
            const responseBuildId = getBuildId(await response.clone().text());
            if (cachedBuildId && cachedBuildId === responseBuildId) {
              await cache.put(event.request, response.clone());
            } else if (!responseBuildId) {
              await cache.put(event.request, response.clone());
            } else if (responseBuildId && event.request.mode === "navigate") {
              if (new URL(event.request.url).searchParams.has("embed")) return response;
              const cachedPage = await cache.match(event.request);
              if (cachedPage) return cachedPage;
              const appShell = await cache.match("/");
              if (appShell) return appShell;
            }
          } else {
            await cache.put(event.request, response.clone());
          }
        }
        return response;
      } catch (error) {
        if (!isApiRequest) {
          const cached = await caches.match(event.request);
          if (cached) return cached;
        }
        if (event.request.mode === "navigate") {
          const appShell = await caches.match("/");
          if (appShell) return appShell;
        }
        throw error;
      }
    })()
  );
});
