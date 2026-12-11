const fs = require("fs");
const http = require("http");
const path = require("path");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..", "dist");
const mimeTypes = {
  ".css": "text/css",
  ".html": "text/html",
  ".js": "text/javascript",
  ".json": "application/json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json"
};
const accessibilityTargets = [
  { name: "Calculator", trigger: '#toolGrid button[aria-label="Open Calculator"]', modal: "#calculatorModal" },
  { name: "Unit Converter", trigger: '#toolGrid button[aria-label="Open Unit Converter"]', modal: "#unitConverterModal" },
  { name: "Bill Splitter", trigger: '#toolGrid button[aria-label="Open Bill Splitter"]', modal: "#billSplitterModal" },
  { name: "Recipe Scaler", trigger: '#toolGrid button[aria-label="Open Recipe Scaler"]', modal: "#recipeScalerModal" },
  { name: "World Clock", trigger: '#toolGrid button[aria-label="Open World Clock"]', modal: "#worldClockModal" },
  { name: "Currency", trigger: '#toolGrid button[aria-label="Open Currency Exchange"]', modal: "#currencyModal" },
  { name: "Timer", trigger: '#toolGrid button[aria-label="Open Timer and Stopwatch"]', modal: "#timerModal" },
  { name: "Password Generator", trigger: '#toolGrid button[aria-label="Open Password Generator"]', modal: "#passwordModal", premium: true },
  { name: "Color Converter", trigger: '#toolGrid button[aria-label="Open Color Converter"]', modal: "#colorModal" },
  { name: "QR Code Maker", trigger: '#toolGrid button[aria-label="Open QR Code Maker"]', modal: "#qrModal" },
  { name: "QR Scanner", trigger: "#qrScanShortcut", modal: "#qrModal" },
  { name: "Helpful guides", trigger: ".learn-link", modal: "#guidesModal" },
  { name: "Handy account", trigger: "#accountButton", modal: "#accountModal" }
];
function getAccessibilityTarget(name) {
  const target = accessibilityTargets.find((item) => item.name === name);
  if (!target) throw new Error(`Unknown accessibility target: ${name}`);
  return target;
}

async function openAccessibilityTarget(page, target) {
  if (target.modal === "#accountModal") {
    await page.locator(target.trigger).click();
  } else {
    if (target.premium) await page.evaluate(() => { window.isHandyPremium = () => true; });
    const query = target.name === "QR Scanner"
      ? "Scan QR code"
      : target.name === "Currency"
        ? "Currency Exchange"
        : target.name;
    await page.keyboard.press("Control+k");
    await page.fill("#commandPaletteInput", query);
    await page.locator("#commandPaletteList [data-command-index]").first().click();
  }
  const modal = page.locator(target.modal);
  await modal.waitFor({ state: "visible" });
  await modal.evaluate(async (dialog) => {
    const panel = dialog.querySelector(":scope > section");
    if (panel) await Promise.all(panel.getAnimations().map((animation) => animation.finished));
  });
  return modal;
}

async function closeAccessibilityTarget(page, modal) {
  await page.keyboard.press("Escape");
  await modal.waitFor({ state: "hidden" });
}

const server = http.createServer((request, response) => {
  const pathname = new URL(request.url, "http://127.0.0.1").pathname;
  const requestedPath = pathname === "/"
    ? "/index.html"
    : pathname === "/tools/"
      ? "/tools/index.html"
      : decodeURIComponent(pathname);
  const filePath = path.resolve(root, `.${requestedPath}`);
  if (!filePath.startsWith(`${root}${path.sep}`)) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }

  fs.readFile(filePath, (error, data) => {
    if (error) {
      response.writeHead(404);
      response.end("Not found");
      return;
    }
    const responseData = filePath === path.join(root, "index.html")
      ? data.toString("utf8").replace(
        /(<meta name="handy-turnstile-site-key" content=")[^"]*(")/,
        "$1$2"
      )
      : data;
    response.writeHead(200, {
      "Content-Type": mimeTypes[path.extname(filePath)] || "application/octet-stream"
    });
    response.end(responseData);
  });
});

async function getAccessibilityViolations(page, scopeSelector) {
  return page.evaluate(async (selector) => {
    const scope = selector ? document.querySelector(selector) : document;
    if (!scope) throw new Error(`Accessibility audit scope not found: ${selector}`);
    const results = await window.axe.run(scope, {
      runOnly: {
        type: "tag",
        values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]
      }
    });
    return results.violations.map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      help: violation.help,
      nodes: violation.nodes.map((node) => ({
        target: node.target,
        summary: node.failureSummary
      }))
    }));
  }, scopeSelector);
}

async function assertAccessible(page, label, scopeSelector) {
  const violations = await getAccessibilityViolations(page, scopeSelector);
  const blockingViolations = violations.filter((violation) =>
    ["critical", "serious"].includes(violation.impact)
  );
  const advisoryViolations = violations.filter((violation) =>
    !["critical", "serious"].includes(violation.impact)
  );

  if (advisoryViolations.length) {
    console.warn(`${label} accessibility advisories:\n${JSON.stringify(advisoryViolations, null, 2)}`);
  }
  if (blockingViolations.length) {
    throw new Error(`Found ${blockingViolations.length} serious or critical accessibility violation(s) in ${label}:\n${JSON.stringify(blockingViolations, null, 2)}`);
  }
  console.log(`Accessibility passed (${label}): no serious or critical violations.`);
}

async function run() {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({ serviceWorkers: "block" });
    const page = await context.newPage();
    await page.addInitScript(() => {
      localStorage.setItem("handy-welcome-dismissed", "true");
      sessionStorage.setItem("handy-update-dismissed", "true");
      window.__qualityAccountSession = null;
      window.supabase = {
        createClient: () => ({
          auth: {
            getSession: async () => ({ data: { session: window.__qualityAccountSession } }),
            onAuthStateChange: () => ({
              data: { subscription: { unsubscribe() {} } }
            })
          },
          from: () => ({
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { is_premium: false }, error: null })
              })
            })
          })
        })
      };
    });
    let currencyApiMode = "success";
    await page.route("https://open.er-api.com/v6/latest/USD", async (route) => {
      if (currencyApiMode === "failure") {
        await route.fulfill({ status: 503, contentType: "text/plain", body: "Service unavailable" });
        return;
      }
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          result: "success",
          time_last_update_utc: "2026-11-24T00:00:00Z",
          rates: {
            USD: 1, EUR: 0.75, GBP: 0.8, JPY: 150, AUD: 1.5, CAD: 1.3,
            CHF: 0.9, CNY: 7, INR: 80, PHP: 58, SGD: 1.3, AED: 3.6, NZD: 1.6
          }
        })
      });
    });

    const previewUrl = `http://127.0.0.1:${server.address().port}`;
    await page.goto(`${previewUrl}/tools/`, { waitUntil: "load" });
    const toolsLayout = await page.evaluate(() => {
      const grid = document.querySelector(".tools-grid");
      const card = document.querySelector(".tool-card");
      if (!grid || !card) throw new Error("Tools directory did not render its grid and cards.");
      return {
        gridDisplay: getComputedStyle(grid).display,
        cardBorderStyle: getComputedStyle(card).borderStyle
      };
    });
    if (toolsLayout.gridDisplay !== "grid" || toolsLayout.cardBorderStyle !== "solid") {
      throw new Error(
        `Tools directory styles did not load correctly: grid=${toolsLayout.gridDisplay}, border=${toolsLayout.cardBorderStyle}.`
      );
    }
    console.log("Tools directory layout passed: cards render in a styled grid.");

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${previewUrl}/tools/`, { waitUntil: "load" });
    const mobileToolsLayout = await page.evaluate(() => {
      const grid = document.querySelector(".tools-grid");
      if (!grid) throw new Error("Tools directory did not render its grid on mobile.");
      return {
        columnCount: getComputedStyle(grid).gridTemplateColumns.split(/\s+/).length,
        horizontalOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth
      };
    });
    if (mobileToolsLayout.columnCount !== 1 || mobileToolsLayout.horizontalOverflow) {
      throw new Error(
        `Tools directory mobile layout failed: columns=${mobileToolsLayout.columnCount}, overflow=${mobileToolsLayout.horizontalOverflow}.`
      );
    }
    console.log("Tools directory mobile layout passed: single-column cards without horizontal overflow.");

    await page.setViewportSize({ width: 1280, height: 720 });
    const startedAt = Date.now();
    await page.goto(`${previewUrl}/`, { waitUntil: "load" });
    const performanceMetrics = await page.evaluate(() => {
      const navigation = performance.getEntriesByType("navigation")[0];
      const assets = performance.getEntriesByType("resource")
        .filter((entry) => /\.(?:css|js)$/.test(new URL(entry.name).pathname));
      return {
        loadTimeMs: Math.round(navigation.loadEventEnd),
        assetBytes: assets.reduce((total, asset) => total + asset.decodedBodySize, 0)
      };
    });
    performanceMetrics.loadTimeMs = Math.max(performanceMetrics.loadTimeMs, Date.now() - startedAt);

    const maxLoadTimeMs = 5000;
    // The Travel Kit planning improvements add roughly 22 KB decoded. Keep the
    // initial payload bounded while allowing this small feature-set increase;
    // the mobile Lighthouse audit below continues to enforce runtime performance.
    const maxAssetBytes = 275 * 1024;
    if (performanceMetrics.loadTimeMs > maxLoadTimeMs) {
      throw new Error(`Page load took ${performanceMetrics.loadTimeMs}ms; budget is ${maxLoadTimeMs}ms.`);
    }
    if (performanceMetrics.assetBytes > maxAssetBytes) {
      throw new Error(`Initial JS/CSS payload was ${performanceMetrics.assetBytes} bytes; budget is ${maxAssetBytes} bytes.`);
    }
    console.log(
      `Performance passed: load=${performanceMetrics.loadTimeMs}ms, JS/CSS=${performanceMetrics.assetBytes} bytes.`
    );

    await page.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
    await page.evaluate(() => window.navigateHandyPage("travelKit"));
    await page.waitForFunction(() => typeof window.getTripItineraryData === "function");
    await assertAccessible(page, "Itinerary notes section", ".itinerary-notes-section");
    await page.evaluate(() => window.navigateHandyPage("home"));
    const viewports = [
      { name: "desktop", width: 1280, height: 900 },
      { name: "mobile", width: 390, height: 844 }
    ];
    const themes = ["light", "dark"];

    await page.emulateMedia({ reducedMotion: "reduce", contrast: "more" });
    await page.goto(`http://127.0.0.1:${server.address().port}/`, { waitUntil: "load" });
    await page.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
    const preferenceState = await page.evaluate(() => ({
      reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
      highContrast: matchMedia("(prefers-contrast: more)").matches,
      overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth
    }));
    if (!preferenceState.reducedMotion) {
      throw new Error("Reduced-motion preference was not active in the quality audit.");
    }
    if (!preferenceState.highContrast) {
      throw new Error("High-contrast preference was not active in the quality audit.");
    }
    if (preferenceState.overflow) {
      throw new Error("Homepage overflows under reduced-motion/high-contrast preferences.");
    }
    await assertAccessible(page, "reduced-motion and high-contrast homepage");
    await page.emulateMedia({ reducedMotion: "no-preference", contrast: "no-preference" });

    await page.emulateMedia({ forcedColors: "active" });
    await page.goto(`http://127.0.0.1:${server.address().port}/`, { waitUntil: "load" });
    await page.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
    if (!await page.evaluate(() => matchMedia("(forced-colors: active)").matches)) {
      throw new Error("Forced-colors preference was not active in the quality audit.");
    }
    await assertAccessible(page, "forced-colors homepage");
    await page.emulateMedia({ forcedColors: "none" });

    await page.setViewportSize({ width: 640, height: 450 });
    await page.waitForTimeout(100);
    const zoomedLayout = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      overflowing: [...document.querySelectorAll("body *")]
        .filter((element) => element.getClientRects().length > 0)
        .map((element) => ({
          tag: element.tagName,
          id: element.id,
          className: typeof element.className === "string" ? element.className : "",
          right: Math.round(element.getBoundingClientRect().right)
        }))
        .filter((element) => element.right > document.documentElement.clientWidth)
        .slice(0, 10)
    }));
    const zoomedOverflow = zoomedLayout.scrollWidth > zoomedLayout.clientWidth;
    if (zoomedOverflow) {
      throw new Error(
        `Homepage overflows at 200%-zoom reflow width (640px): ` +
        `${zoomedLayout.scrollWidth}px > ${zoomedLayout.clientWidth}px\n` +
        JSON.stringify(zoomedLayout.overflowing, null, 2)
      );
    }
    console.log("Preference passed: reduced motion, high contrast, forced colors, and 200%-zoom reflow.");

    for (const viewport of viewports) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      for (const theme of themes) {
        const currentlyDark = await page.evaluate(() => document.body.classList.contains("dark"));
        if (currentlyDark !== (theme === "dark")) {
          await page.click("#themeToggle");
          await page.waitForTimeout(200);
        }
        await assertAccessible(page, `${viewport.name}, ${theme} homepage`);
        await page.evaluate(() => window.navigateHandyPage("about"));
        await assertAccessible(page, `${viewport.name}, ${theme}, About & Privacy`, "#about");
        await page.evaluate(() => window.navigateHandyPage("home"));
      }

      if (viewport.name === "mobile") {
        const mobileMetrics = await page.evaluate(() => {
          const targets = [...document.querySelectorAll(
            "#menuToggle, #themeToggle, #installApp, #qrScanShortcut"
          )]
            .filter((element) => element.getClientRects().length > 0)
            .map((element) => {
              const rect = element.getBoundingClientRect();
              return {
                name: element.getAttribute("aria-label") || element.textContent.trim() || element.id,
                width: Math.round(rect.width),
                height: Math.round(rect.height)
              };
            });
          return {
            scrollWidth: document.documentElement.scrollWidth,
            clientWidth: document.documentElement.clientWidth,
            targets
          };
        });
        if (mobileMetrics.scrollWidth > mobileMetrics.clientWidth) {
          throw new Error(`Mobile layout overflows horizontally: ${mobileMetrics.scrollWidth}px wide in a ${mobileMetrics.clientWidth}px viewport.`);
        }
        const undersizedTargets = mobileMetrics.targets.filter((target) =>
          target.width < 44 || target.height < 44
        );
        if (undersizedTargets.length) {
          throw new Error(`Mobile touch targets must be at least 44x44px:\n${JSON.stringify(undersizedTargets, null, 2)}`);
        }
        console.log(`Mobile layout passed: no horizontal overflow; ${mobileMetrics.targets.length} key touch targets are at least 44x44px.`);
      }
    }

    for (const viewport of viewports) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      for (const theme of themes) {
        const currentlyDark = await page.evaluate(() => document.body.classList.contains("dark"));
        if (currentlyDark !== (theme === "dark")) {
          await page.click("#themeToggle");
          await page.waitForTimeout(200);
        }

        for (const target of accessibilityTargets) {
          const modal = await openAccessibilityTarget(page, target);
          if (target.name === "Currency") {
            await page.waitForFunction(() =>
              document.querySelector("#currencyStatus").textContent.startsWith("Live rates · Updated")
            );
          }
          await assertAccessible(page, `${viewport.name}, ${theme}, ${target.name} dialog`, target.modal);
          if (target.name === "Handy account") {
            if (await page.locator("#accountTitle").textContent() !== "Create your account") {
              await page.click("#accountModeSwitch");
            }
            await assertAccessible(page, `${viewport.name}, ${theme}, account sign-up form`, target.modal);
            await page.click("#accountModeSwitch");
            await assertAccessible(page, `${viewport.name}, ${theme}, account sign-in form`, target.modal);
            await page.click("#accountForgotPassword");
            await assertAccessible(page, `${viewport.name}, ${theme}, account password-reset form`, target.modal);
          }
          await closeAccessibilityTarget(page, modal);
        }

        if (viewport.name === "desktop" && theme === "light") {
          await page.evaluate(() => {
            window.__qualityAccountSession = {
              user: { id: "quality-user", email: "quality@example.test" }
            };
          });
          const accountModal = await openAccessibilityTarget(
            page,
            getAccessibilityTarget("Handy account")
          );
          await assertAccessible(page, "signed-in account dialog", "#accountModal");
          await page.locator("#accountSyncConflict").evaluate((conflict) => {
            conflict.hidden = false;
          });
          await assertAccessible(page, "sync conflict choices dialog", "#accountModal");
          await page.locator("#accountSyncConflict").evaluate((conflict) => {
            conflict.hidden = true;
          });
          await closeAccessibilityTarget(page, accountModal);
          await page.evaluate(() => { window.__qualityAccountSession = null; });
        }

        const calculator = getAccessibilityTarget("Calculator");
        const calculatorModal = await openAccessibilityTarget(page, calculator);
        for (const value of ["2", "+", "3"]) {
          await page.locator(`#calculatorGrid [data-value="${value}"]`).click();
        }
        await page.locator('#calculatorGrid [data-action="equals"]').click();
        await page.locator("#calculatorHistory .history-item").first().waitFor({ state: "visible" });
        await assertAccessible(page, `${viewport.name}, ${theme}, Calculator history`, calculator.modal);
        await closeAccessibilityTarget(page, calculatorModal);

        const currency = getAccessibilityTarget("Currency");
        await context.setOffline(true);
        const offlineCurrencyModal = await openAccessibilityTarget(page, currency);
        await page.waitForFunction(() =>
          document.querySelector("#currencyStatus").textContent.startsWith("Offline · Using saved rates · Updated")
        );
        await assertAccessible(page, `${viewport.name}, ${theme}, Currency offline state`, currency.modal);
        await closeAccessibilityTarget(page, offlineCurrencyModal);
        await context.setOffline(false);

        currencyApiMode = "failure";
        const errorCurrencyModal = await openAccessibilityTarget(page, currency);
        await page.locator("#currencyRefresh").click();
        await page.waitForFunction(() => {
          const status = document.querySelector("#currencyStatus");
          return status.classList.contains("error") && status.textContent.startsWith("Refresh failed");
        });
        await assertAccessible(page, `${viewport.name}, ${theme}, Currency refresh error`, currency.modal);
        currencyApiMode = "success";
        await page.locator("#currencyRefresh").click();
        await page.waitForFunction(() =>
          document.querySelector("#currencyStatus").textContent.startsWith("Live rates · Updated")
        );
        await closeAccessibilityTarget(page, errorCurrencyModal);

        const qrScanner = getAccessibilityTarget("QR Scanner");
        const qrModal = await openAccessibilityTarget(page, qrScanner);
        await page.evaluate(() => {
          if (!navigator.mediaDevices) throw new Error("Media devices API is unavailable.");
          Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
            configurable: true,
            value: () => Promise.reject(Object.assign(new Error(), { name: "NotAllowedError" }))
          });
        });
        await page.locator("#qrCameraStart").click();
        await page.waitForFunction(() =>
          document.querySelector("#qrScanStatus").textContent ===
            "Camera permission was denied. Allow camera access or upload an image."
        );
        await assertAccessible(page, `${viewport.name}, ${theme}, QR camera permission error`, qrScanner.modal);

        const qrImage = await page.evaluate(() => {
          const code = qrcode(0, "M");
          code.addData("https://a11y-scan.example");
          code.make();
          return code.createDataURL(8, 4);
        });
        await page.locator("#qrImageInput").setInputFiles({
          name: "a11y-scan.png",
          mimeType: "image/png",
          buffer: Buffer.from(qrImage.split(",")[1], "base64")
        });
        await page.waitForFunction(() =>
          document.querySelector("#qrScanText").textContent === "https://a11y-scan.example"
        );
        await assertAccessible(page, `${viewport.name}, ${theme}, QR scan result`, qrScanner.modal);
        await closeAccessibilityTarget(page, qrModal);
      }
    }
  } finally {
    if (browser) await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
