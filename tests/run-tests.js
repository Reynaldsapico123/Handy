const http = require("http");
const fs = require("fs");
const path = require("path");
const assert = require("assert");
const { chromium } = require("playwright");
const { runServiceWorkerUpdateTest } = require("./service-worker-update");

const root = path.resolve(__dirname, "..");
const mimeTypes = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml"
};

const server = http.createServer((request, response) => {
  const requestUrl = new URL(request.url, "http://127.0.0.1");
  const requestPath = requestUrl.pathname;
  const pagePath = requestPath === "/" ? "/index.html" : requestPath;
  const requestedPath = path.extname(pagePath) ? pagePath : `${pagePath}.html`;
  const filePath = requestPath.startsWith("/fragments/")
    || requestPath.startsWith("/vendor/")
    || ["/compress-pdf-tool.html", "/compress-pdf-tool.css", "/compress-pdf-tool.js"].includes(requestPath)
    ? path.resolve(root, "dist", `.${requestPath}`)
    : requestPath !== "/" && requestPath.endsWith("/")
      ? path.resolve(root, "dist", `.${requestPath}`, "index.html")
      : path.resolve(root, `.${requestedPath}`);
  if (!filePath.startsWith(root)) {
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
    response.writeHead(200, { "Content-Type": mimeTypes[path.extname(filePath)] || "application/octet-stream" });
    response.end(responseData);
  });
});

async function run() {
  await new Promise((resolve) => server.listen(4174, "127.0.0.1", resolve));
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    serviceWorkers: "block"
  });
  const page = await context.newPage();
  const browserErrors = [];
  const requestedToolScripts = new Set();
  const requestedToolStyles = new Set();
  await page.route("**/api/billing/paymongo-status", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ available: false, publicKey: null })
  }));
  await page.route("**/api/billing/gumroad-status", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ available: false })
  }));
  await page.route("**/api/billing/gumroad-entitlement", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ available: false })
  }));
  page.on("request", (request) => {
    const pathname = new URL(request.url()).pathname;
    if (
      /\/(?:calculator|unit-converter|timer|guides|world-clock|currency|qr-code|password-generator|color-converter)\.js$/.test(pathname)
      || pathname.endsWith("/qrcode-generator/dist/qrcode.js")
      || pathname.endsWith("/jsqr/dist/jsQR.js")
      || pathname.endsWith("/vendor/qrcode.js")
      || pathname.endsWith("/vendor/jsQR.js")
    ) {
      requestedToolScripts.add(pathname);
    }
    if (/\/(?:calculator|unit-converter|timer|guides|world-clock|currency|qr-code|password-generator|color-converter)\.css$/.test(pathname)) {
      requestedToolStyles.add(pathname);
    }
  });
  page.on("console", (message) => {
    if (message.type() === "error") browserErrors.push(`console: ${message.text()}`);
  });
  page.on("pageerror", (error) => browserErrors.push(`pageerror: ${error.message}`));
  await page.addInitScript(() => {
    const listeners = {};
    const registration = {
      waiting: {
        message: null,
        postMessage(message) { this.message = message; }
      },
      installing: null,
      addEventListener(type, listener) { listeners[type] = listener; },
      dispatch(type) { listeners[type]?.(); }
    };
    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      value: {
        controller: {},
        getRegistration: async () => registration,
        register: async () => registration,
        addEventListener() {}
      }
    });
    Object.defineProperty(navigator, "share", { configurable: true, value: undefined });
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async (text) => {
          window.copiedToolLink = text;
          window.copiedCurrencyConversion = text;
          window.copiedMeetingTime = text;
          window.copiedTravelChecklist = text;
        }
      }
    });
    window.testUpdateRegistration = registration;
  });

  try {
    await page.goto("http://127.0.0.1:4174/", { waitUntil: "networkidle" });
    const cachedFragmentResult = await page.evaluate(async () => {
      const buildId = document.querySelector('meta[name="handy-build"]')?.content;
      const fragmentUrl = new URL(`/fragments/calculator.html?v=${buildId}`, window.location.href);
      const cacheName = "handy-fragment-fallback-test";
      const cache = await caches.open(cacheName);
      const originalFetch = window.fetch;
      let networkFetchUsed = false;
      await cache.put(fragmentUrl, new Response('<div id="cached-fragment">ready</div>', {
        headers: { "Content-Type": "text/html" }
      }));
      window.fetch = async (input, init) => {
        const requestUrl = new URL(input instanceof Request ? input.url : input, window.location.href);
        if (requestUrl.pathname === "/fragments/calculator.html") {
          networkFetchUsed = true;
          throw new TypeError("Simulated network failure.");
        }
        return originalFetch.call(window, input, init);
      };
      try {
        const response = await window.handyFetchToolFragment("calculator");
        return { ok: response.ok, text: await response.text(), networkFetchUsed };
      } finally {
        window.fetch = originalFetch;
        await caches.delete(cacheName);
      }
    });
    assert.deepStrictEqual(cachedFragmentResult, {
      ok: true,
      text: '<div id="cached-fragment">ready</div>',
      networkFetchUsed: false
    }, "Tool fragments should use their build-matched cached copy before network fetches.");
    assert.strictEqual(await page.evaluate(() =>
      performance.getEntriesByType("resource").some((entry) =>
        new URL(entry.name).pathname.endsWith("/itinerary-notes.js")
      )
    ), false, "Travel planning code should not load on the homepage.");
    await page.setViewportSize({ width: 390, height: 640 });
    const mobileHeader = await page.locator(".header").boundingBox();
    const mobileHomeHeadline = await page.locator(".hero.active h1").boundingBox();
    assert(mobileHeader && mobileHomeHeadline);
    assert(
      mobileHomeHeadline.y >= mobileHeader.y + mobileHeader.height,
      "The mobile homepage headline should start below the sticky header."
    );
    await page.setViewportSize({ width: 1280, height: 900 });

    const accountScopeContext = await browser.newContext({ serviceWorkers: "block" });
    try {
      const accountScopePage = await accountScopeContext.newPage();
      await accountScopePage.goto("http://127.0.0.1:4174/", { waitUntil: "networkidle" });
      await accountScopePage.evaluate(() => {
        localStorage.setItem("handy-travel-kit", JSON.stringify({
          activeId: "guest-trip",
          trips: [{
            id: "guest-trip",
            name: "Guest trip",
            destination: "Tokyo, Japan",
            homeCurrency: "USD",
            destinationCurrency: "JPY",
            timeZone: "Asia/Tokyo",
            startDate: "",
            endDate: "",
            qrNote: "",
            checklist: [],
            itinerary: [],
            budget: { limit: 0, currency: "USD", expenses: [] }
          }]
        }));
      });
      await accountScopePage.reload({ waitUntil: "networkidle" });
      const declinedImport = await accountScopePage.evaluate(async () => {
        let confirmations = 0;
        window.confirm = () => {
          confirmations += 1;
          return false;
        };
        window.isHandyPremium = () => true;
        window.setHandyTravelKitAccountScope("account-a");
        const result = await window.prepareHandyTravelKitAccountScope("account-a");
        return {
          confirmations,
          declined: result.declined,
          accountStore: localStorage.getItem("handy-travel-kit:account:account-a"),
          guestTrips: JSON.parse(localStorage.getItem("handy-travel-kit")).trips.length
        };
      });
      assert.strictEqual(declinedImport.confirmations, 1, "Importing guest trips must require confirmation.");
      assert.strictEqual(declinedImport.declined, true);
      assert.strictEqual(declinedImport.accountStore, null, "Declining must not copy guest trips.");
      assert.strictEqual(declinedImport.guestTrips, 1, "Declining must preserve guest trips.");

      const accountIsolation = await accountScopePage.evaluate(async () => {
        const accountTrip = {
          id: "account-a-trip",
          name: "Account A trip",
          destination: "Paris, France",
          homeCurrency: "USD",
          destinationCurrency: "EUR",
          timeZone: "Europe/Paris",
          startDate: "",
          endDate: "",
          qrNote: "",
          checklist: [],
          itinerary: [],
          budget: { limit: 0, currency: "USD", expenses: [] }
        };
        localStorage.setItem("handy-travel-kit:account:account-a", JSON.stringify({
          activeId: accountTrip.id,
          trips: [accountTrip]
        }));
        window.setHandyTravelKitAccountScope("account-b");
        window.confirm = () => true;
        const result = await window.prepareHandyTravelKitAccountScope("account-b");
        const accountBBackup = window.readSettingsBackupData()["handy-travel-kit"];
        window.setHandyTravelKitAccountScope("account-a");
        const accountATrips = window.readSettingsBackupData()["handy-travel-kit"].trips;
        window.setHandyTravelKitAccountScope(null);
        const guestTrips = window.readSettingsBackupData()["handy-travel-kit"].trips;
        return {
          imported: result.imported,
          accountBTrips: accountBBackup.trips.map((trip) => trip.id),
          accountATrips: accountATrips.map((trip) => trip.id),
          guestTrips: guestTrips.map((trip) => trip.id)
        };
      });
      assert.strictEqual(accountIsolation.imported, 1, "Confirmed guest import should copy trips into the selected account.");
      assert.deepStrictEqual(accountIsolation.accountBTrips, ["guest-trip"]);
      assert.deepStrictEqual(accountIsolation.accountATrips, ["account-a-trip"]);
      assert.deepStrictEqual(accountIsolation.guestTrips, ["guest-trip"]);
    } finally {
      await accountScopeContext.close();
    }
    assert.strictEqual(await page.title(), "Free Online Tools: Calculator, Converter & More | UseHandy");
    const homepageAppAssets = await page.evaluate(() =>
      performance.getEntriesByType("resource")
        .map((entry) => new URL(entry.name).pathname)
    );
    assert(homepageAppAssets.includes("/script.js"), "The homepage should load its smaller core script.");
    assert(!homepageAppAssets.includes("/travel-kit-app.js"), "The homepage should defer the expanded Travel Kit code.");
    assert.strictEqual(await page.locator(".tool-entry").count(), 14);
    assert.strictEqual(await page.locator("#tools").isVisible(), false, "Tool cards should be exclusive to the Tools page.");
    assert.strictEqual(await page.locator("#adBannerSlot").count(), 0, "The inactive ad placeholder should not be displayed.");
    await page.evaluate(() => window.navigateHandyPage("tools"));
    assert(await page.locator("#tools").isVisible(), "The Tools page should display its tool cards.");
    await page.evaluate(() => window.navigateHandyPage("home"));
    assert.strictEqual(await page.locator("#tools").isVisible(), false);
    assert.strictEqual(await page.locator(".skip-link").getAttribute("href"), "#mainContent");
    assert.strictEqual(requestedToolScripts.size, 0, "Tool scripts should stay unloaded on the home page.");
    assert.strictEqual(requestedToolStyles.size, 0, "Tool styles should stay unloaded on the home page.");
    await page.waitForSelector("#welcomeModal:not([hidden])");
    assert(await page.locator("[data-welcome-step='0']").isVisible());
    await page.click("#welcomeSkip");
    assert(await page.locator("#welcomeModal").evaluate((modal) => modal.hidden));
    assert.strictEqual(await page.evaluate(() => localStorage.getItem("handy-welcome-dismissed")), "true");
    assert.strictEqual(await page.evaluate(() => localStorage.getItem("handy-welcome-skipped")), "true");
    await page.evaluate(() => window.navigateHandyPage("feedback"));
    await page.waitForSelector("#feedback.active");
    assert.strictEqual(await page.evaluate(() => document.body.classList.contains("handy-page-mode")), true);
    await page.click('[data-feedback-rating="5"]');
    assert.strictEqual(await page.locator('[data-feedback-rating="5"]').getAttribute("aria-checked"), "true");
    await page.fill("#handyFeedbackDetails", "The new page layout is clear.");
    await page.evaluate(() => window.navigateHandyPage("home"));
    await page.reload({ waitUntil: "networkidle" });
    assert(await page.locator("#welcomeModal").evaluate((modal) => modal.hidden));
    await page.evaluate(() => {
      localStorage.removeItem("handy-welcome-dismissed");
      localStorage.removeItem("handy-welcome-skipped");
    });
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForSelector("#welcomeModal:not([hidden])");
    await page.click("#welcomeNext");
    assert(await page.locator("[data-welcome-step='1']").isVisible());
    await page.click("#welcomeBack");
    assert(await page.locator("[data-welcome-step='0']").isVisible());
    await page.click("#welcomeNext");
    await page.click("#welcomeNext");
    assert(await page.locator("[data-welcome-step='2']").isVisible());
    await page.click("#welcomeNext");
    assert(await page.locator("#welcomeModal").evaluate((modal) => modal.hidden));
    assert.strictEqual(await page.evaluate(() => localStorage.getItem("handy-welcome-dismissed")), "true");
    assert.strictEqual(await page.evaluate(() => localStorage.getItem("handy-welcome-skipped")), null);
    await page.keyboard.press("Control+Home");
    await page.evaluate(() => document.querySelector(".skip-link").focus());
    await page.keyboard.press("Enter");
    assert.strictEqual(await page.evaluate(() => document.activeElement.id), "mainContent");
    await page.reload({ waitUntil: "networkidle" });
    assert(await page.locator("#welcomeModal").evaluate((modal) => modal.hidden));
    await page.waitForSelector("#updateNotice:not([hidden])");
    await page.click("#updateLater");
    assert(await page.locator("#updateNotice").evaluate((notice) => notice.hidden));
    assert.strictEqual(await page.evaluate(() => sessionStorage.getItem("handy-update-dismissed")), "true");
    await page.evaluate(() => {
      const registration = window.testUpdateRegistration;
      registration.installing = {
        state: "installed",
        addEventListener(type, listener) {
          if (type === "statechange") listener();
        }
      };
      registration.dispatch("updatefound");
    });
    await page.evaluate(() => {
      sessionStorage.removeItem("handy-update-dismissed");
      document.querySelector("#updateNotice").hidden = false;
    });
    await page.click("#updateNow");
    assert.strictEqual(await page.evaluate(() => window.testUpdateRegistration.waiting.message), "SKIP_WAITING");
    assert(await page.locator("#updateNow").isDisabled());
    assert.strictEqual(await page.locator("#connectionStatusText").textContent(), "Online");
    const manifest = JSON.parse(fs.readFileSync(path.join(root, "manifest.webmanifest"), "utf8"));
    assert.deepStrictEqual(
      manifest.shortcuts.map((shortcut) => shortcut.url),
      ["/?tool=qr&mode=scan", "/?tool=timer"]
    );
    for (const [size, filename] of [[192, "handy-192.png"], [512, "handy-512.png"]]) {
      const icon = manifest.icons.find((item) => item.src === `/icons/${filename}`);
      assert(icon, `Manifest should include ${filename}`);
      assert.strictEqual(icon.sizes, `${size}x${size}`);
      const image = fs.readFileSync(path.join(root, "icons", filename));
      assert.strictEqual(image.readUInt32BE(16), size);
      assert.strictEqual(image.readUInt32BE(20), size);
    }
    assert(await page.locator("#installApp").isVisible());
    await page.click("#installApp");
    assert.match(await page.locator("#installAppInstructions").textContent(), /browser menu/);
    await page.evaluate(() => {
      const event = new Event("beforeinstallprompt");
      event.prompt = async () => { window.installPromptCalled = true; };
      event.userChoice = Promise.resolve({ outcome: "accepted" });
      window.dispatchEvent(event);
    });
    await page.click("#installApp");
    assert.strictEqual(await page.evaluate(() => window.installPromptCalled), true);
    await page.evaluate(() => window.dispatchEvent(new Event("appinstalled")));
    assert(await page.locator("#installAppContainer").evaluate((container) => container.hidden));

    await context.setOffline(true);
    await page.waitForFunction(() => document.querySelector("#connectionStatusText").textContent === "Offline");
    await context.setOffline(false);
    await page.waitForFunction(() => document.querySelector("#connectionStatusText").textContent === "Online");

    await page.click("#themeToggle");

    await page.evaluate(() => window.navigateHandyPage("tools"));
    await page.click("[data-tool-category='calculate']");
    assert.strictEqual(await page.locator("#toolGrid .tool-entry:visible").count(), 3);
    await page.click("[data-tool-category='all']");
    await page.evaluate(() => window.navigateHandyPage("home"));
    await page.fill("#searchInput", "timer");
    await page.keyboard.press("Enter");
    assert.strictEqual(await page.locator("#toolGrid .tool-entry:visible").count(), 1);
    assert(await page.locator("#tools").isVisible(), "Submitting a search should open the Tools page.");
    await page.evaluate(() => window.navigateHandyPage("home"));
    await page.fill("#searchInput", "");
    await page.locator("#searchInput").dispatchEvent("input");
    assert(await page.locator("[data-recent-search='timer']").isVisible());
    assert(await page.locator("body").evaluate((body) => body.classList.contains("dark")));
    await page.click("#themeToggle");

    await page.fill("#searchInput", "timer");
    assert.strictEqual(await page.locator("#searchInput").getAttribute("role"), "combobox");
    assert.strictEqual(await page.locator("#searchInput").getAttribute("aria-controls"), "searchSuggestionList");
    assert.strictEqual(await page.locator("#searchInput").getAttribute("aria-expanded"), "true");
    assert.strictEqual(await page.locator("#searchSuggestionList [role='option']").count(), 1);
    assert.match(await page.locator("#searchSuggestionStatus").textContent(), /1 tool suggestion available/);
    await page.keyboard.press("ArrowDown");
    const selectedSearchOption = page.locator("#searchSuggestionList [role='option']").first();
    assert.strictEqual(await selectedSearchOption.getAttribute("aria-selected"), "true");
    assert.strictEqual(await page.locator("#searchInput").getAttribute("aria-activedescendant"), await selectedSearchOption.getAttribute("id"));
    await page.keyboard.press("Enter");
    await page.waitForTimeout(150);
    assert.strictEqual(requestedToolScripts.size, 0, "Filtering tools should not load tool modules.");
    assert.strictEqual(await page.locator(".tool-entry:visible").count(), 1);
    assert.strictEqual(await page.locator("#searchInput").getAttribute("aria-expanded"), "false");

    await page.evaluate(() => window.navigateHandyPage("about"));
    assert(await page.locator("#about h1").isVisible());
    assert(await page.locator("#privacyPanel").isVisible());
    assert.match(await page.locator("#aboutPrivacyTitle").textContent(), /Privacy/);
    await page.evaluate(() => window.navigateHandyPage("learn"));
    await page.locator(".learn-link").click();
    await page.waitForSelector("#guidesModal:not([hidden])");
    assert(await page.locator("#guidesModal").isVisible());
    assert(await page.locator("#guidesModal").getByText("Create a Travel Kit").isVisible());
    assert(await page.locator("#guidesModal").getByText("Use Travel Kit on travel day").isVisible());
    await page.keyboard.press("Escape");

    await page.evaluate(() => window.navigateHandyPage("home"));
    await page.fill("#searchInput", "");
    await page.locator("#searchInput").dispatchEvent("input");
    await page.evaluate(() => window.navigateHandyPage("tools"));
    await page.getByRole("link", { name: /Use Calculator/ }).click();
    await page.waitForURL(/\/calculator\/$/);
    assert.strictEqual(await page.title(), "Free Online Calculator – UseHandy");
    await page.goto("http://127.0.0.1:4174/", { waitUntil: "networkidle" });

    await page.evaluate(() => window.navigateHandyPage("home"));
    await page.fill("#searchInput", "t");
    const searchOptions = page.locator("#searchSuggestionList [role='option']");
    assert((await searchOptions.count()) > 1);
    const lastSearchOptionId = await searchOptions.last().getAttribute("id");
    await page.keyboard.press("ArrowUp");
    assert.strictEqual(await page.locator("#searchInput").getAttribute("aria-activedescendant"), lastSearchOptionId);
    await page.keyboard.press("ArrowDown");
    assert.strictEqual(await page.locator("#searchInput").getAttribute("aria-activedescendant"), await searchOptions.first().getAttribute("id"));

    await page.fill("#searchInput", "no-such-tool");
    assert.strictEqual(await page.locator("#searchSuggestionList [role='option']").count(), 0);
    assert.match(await page.locator("#searchNoResults").textContent(), /No tools found/);
    assert.match(await page.locator("#searchSuggestionStatus").textContent(), /No tools found/);
    await page.evaluate(() => window.navigateHandyPage("tools"));
    await page.click(".view-all");
    assert.strictEqual(await page.locator("#searchInput").getAttribute("aria-expanded"), "false");

    await page.locator("#toolCustomizer summary").click();
    assert(await page.locator("#toolCustomizerList").isVisible());
    const qrRow = page.locator("#toolCustomizerList .tool-customizer-row", { hasText: "QR Code Generator" });
    await qrRow.locator(".tool-visibility").click();
    assert(await page.locator("#toolGrid .tool-entry", { hasText: "QR Code Generator" }).evaluate((card) => card.hidden));
    await qrRow.locator(".tool-visibility").click();
    assert(await page.locator("#toolGrid .tool-entry", { hasText: "QR Code Generator" }).evaluate((card) => !card.hidden));
    const qrPositionBeforeMove = await page.locator("#toolGrid .tool-entry").evaluateAll((cards) =>
      cards.findIndex((card) => card.querySelector("h3").textContent === "QR Code Generator")
    );
    await qrRow.locator(".tool-order-button[aria-label='Move QR Code Generator earlier']").click();
    const qrPositionAfterMove = await page.locator("#toolGrid .tool-entry").evaluateAll((cards) =>
      cards.findIndex((card) => card.querySelector("h3").textContent === "QR Code Generator")
    );
    assert.strictEqual(qrPositionAfterMove, qrPositionBeforeMove - 1);
    await page.click("[data-personalization-preset='travel']");
    assert.strictEqual(await page.locator("#toolGrid .tool-entry:not([hidden])").count(), 4);
    assert.match(await page.locator("#personalizationPresetStatus").textContent(), /Travel preset is active/);
    await page.click("#resetToolLayout");
    assert.strictEqual(await page.locator("#toolGrid .tool-entry").first().locator("h3").textContent(), "Calculator");
    await page.locator("#toast .toast-action").filter({ hasText: "Undo" }).click();
    assert.match(await page.locator("#personalizationPresetStatus").textContent(), /Travel preset is active/);
    assert.strictEqual(await page.locator("#toolGrid .tool-entry:not([hidden])").count(), 4);

    await page.evaluate(() => {
      localStorage.setItem("handy-tool-usage", JSON.stringify({ Calculator: 3 }));
      localStorage.setItem("handy-recent-searches", JSON.stringify(["timer"]));
      localStorage.setItem("handy-recent-tools", JSON.stringify(["Calculator"]));
    });
    await page.reload({ waitUntil: "networkidle" });
    await page.evaluate(() => window.navigateHandyPage ? window.navigateHandyPage("savedTools") : null);
    await page.locator("#savedTools").waitFor({ state: "visible" });
    assert.strictEqual(await page.locator("#insightTopTool").textContent(), "Calculator");
    assert.match(await page.locator("#insightTopToolDetail").textContent(), /3 opens/);
    page.once("dialog", (dialog) => dialog.accept());
    await page.click("#resetPersonalization");
    await page.waitForFunction(() =>
      localStorage.getItem("handy-tool-usage") === null
      && localStorage.getItem("handy-recent-searches") === null
      && localStorage.getItem("handy-recent-tools") === null
    );
    await page.locator("#toast .toast-action").filter({ hasText: "Undo" }).click();
    await page.waitForFunction(() =>
      localStorage.getItem("handy-tool-usage") === JSON.stringify({ Calculator: 3 })
      && localStorage.getItem("handy-recent-searches") === JSON.stringify(["timer"])
      && localStorage.getItem("handy-recent-tools") === JSON.stringify(["Calculator"])
    );

    await page.evaluate(() => {
      localStorage.setItem("handy-recent-tools", JSON.stringify(["Calculator", "Timer & Stopwatch"]));
    });
    await page.click("#clearRecent");
    await page.waitForFunction(() => localStorage.getItem("handy-recent-tools") === null);
    await page.locator("#toast .toast-action").filter({ hasText: "Undo" }).click();
    await page.waitForFunction(() =>
      localStorage.getItem("handy-recent-tools") === JSON.stringify(["Calculator", "Timer & Stopwatch"])
    );
    await page.evaluate(() => window.navigateHandyPage ? window.navigateHandyPage("tools") : null);
    await page.locator("#tools").waitFor({ state: "visible" });
    await page.locator("#toolCustomizer summary").click();
    await page.click("#resetToolLayout");

    const calculatorFavorite = page.getByRole("button", { name: "Favorite Calculator" });
    assert.strictEqual(await calculatorFavorite.getAttribute("aria-pressed"), "false");
    await calculatorFavorite.click();
    assert.strictEqual(await calculatorFavorite.getAttribute("aria-pressed"), "true");
    await calculatorFavorite.click();

    await page.goto("http://127.0.0.1:4174/?tool=calculator", { waitUntil: "networkidle" });
    await page.waitForSelector("#calculatorModal:not([hidden])");
    assert(requestedToolScripts.has("/calculator.js"), "Opening a tool should load its module.");
    assert(requestedToolStyles.has("/calculator.css"), "Opening a tool should load its styles.");
    assert.strictEqual(requestedToolScripts.has("/timer.js"), false);
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !new URL(location.href).searchParams.has("tool"));
    await page.evaluate(() => {
      const opener = document.createElement("button");
      opener.id = "calculatorTestOpener";
      opener.textContent = "Open calculator test";
      opener.addEventListener("click", () => window.openCalculator());
      document.body.append(opener);
      opener.focus();
      opener.click();
    });
    await page.waitForSelector("#calculatorModal:not([hidden])");
    assert(await page.evaluate(() => document.querySelector("#calculatorModal").contains(document.activeElement)));
    await page.evaluate(() => {
      const modal = document.querySelector("#calculatorModal");
      const focusable = [...modal.querySelectorAll(
        'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], summary, [tabindex]:not([tabindex="-1"])'
      )].filter((element) => element.getClientRects().length > 0);
      focusable.at(-1).focus();
    });
    await page.keyboard.press("Tab");
    assert(await page.evaluate(() => {
      const modal = document.querySelector("#calculatorModal");
      const focusable = [...modal.querySelectorAll(
        'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], summary, [tabindex]:not([tabindex="-1"])'
      )].filter((element) => element.getClientRects().length > 0);
      return document.activeElement === focusable[0]
        && getComputedStyle(document.activeElement).outlineWidth !== "0px";
    }));
    await page.keyboard.press("Shift+Tab");
    assert(await page.evaluate(() => {
      const modal = document.querySelector("#calculatorModal");
      const focusable = [...modal.querySelectorAll(
        'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], summary, [tabindex]:not([tabindex="-1"])'
      )].filter((element) => element.getClientRects().length > 0);
      return document.activeElement === focusable.at(-1);
    }));
    await page.click("#calculatorModal .tool-share");
    await page.waitForFunction(() => typeof window.copiedToolLink === "string" && window.copiedToolLink.includes("?tool=calculator"));
    assert.match(await page.evaluate(() => window.copiedToolLink), /[?&]tool=calculator/);
    await page.getByText("Tool link copied.").waitFor();
    await page.click('#calculatorGrid [data-value="2"]');
    await page.click('#calculatorGrid [data-value="+"]');
    await page.click('#calculatorGrid [data-value="3"]');
    await page.click('#calculatorGrid [data-action="equals"]');
    assert.strictEqual(await page.locator("#calculatorOutput").textContent(), "5");
    assert.strictEqual(await page.locator(".history-item").count(), 1);
    assert.strictEqual(await page.locator(".history-expression").textContent(), "2 + 3");
    const historyPosition = await page.locator("#calculatorHistory").evaluate((history) => history.getBoundingClientRect().top);
    const keypadPosition = await page.locator("#calculatorGrid").evaluate((keypad) => keypad.getBoundingClientRect().top);
    assert(historyPosition < keypadPosition);
    await page.fill("#calculatorHistorySearch", "does-not-exist");
    assert.strictEqual(await page.locator(".history-item").count(), 0);
    assert.strictEqual(await page.locator(".history-empty").textContent(), "No calculations match your search.");
    await page.fill("#calculatorHistorySearch", "");
    await page.getByRole("button", { name: "Delete calculation 2 + 3" }).click();
    assert.strictEqual(await page.locator(".history-item").count(), 0);
    await page.locator("#toast .toast-action").filter({ hasText: "Undo" }).click();
    assert.strictEqual(await page.locator(".history-item").count(), 1);
    await page.click("#clearCalculatorHistory");
    assert.strictEqual(await page.locator(".history-item").count(), 0);
    await page.locator("#toast .toast-action").filter({ hasText: "Undo" }).click();
    assert.strictEqual(await page.locator(".history-item").count(), 1);
    await page.click("#clearCalculatorHistory");
    await page.click("#calculatorGrid [data-action='clear']");
    await page.click("#calculatorGrid [data-value='8']");
    await page.click("#calculatorGrid [data-value='/']");
    await page.click("#calculatorGrid [data-value='0']");
    await page.click("#calculatorGrid [data-action='equals']");
    assert.strictEqual(await page.locator("#calculatorOutput").textContent(), "Cannot divide by zero");
    await page.click("#calculatorGrid [data-action='clear']");
    await page.click("#calculatorGrid [data-value='9']");
    await page.click("#calculatorGrid [data-value='9']");
    await page.click("#calculatorGrid [data-value='9']");
    await page.click("#calculatorGrid [data-value='*']");
    await page.click("#calculatorGrid [data-value='9']");
    await page.click("#calculatorGrid [data-value='9']");
    await page.click("#calculatorGrid [data-value='9']");
    await page.click("#calculatorGrid [data-action='equals']");
    assert.strictEqual(await page.locator("#calculatorOutput").textContent(), "998001");
    await page.click("#calculatorGrid [data-action='clear']");
    await page.evaluate(() => {
      const grid = document.querySelector("#calculatorGrid");
      for (let index = 0; index < 310; index += 1) grid.querySelector("[data-value='9']").click();
      grid.querySelector("[data-value='*']").click();
      for (let index = 0; index < 310; index += 1) grid.querySelector("[data-value='9']").click();
    });
    await page.click("#calculatorGrid [data-action='equals']");
    assert.strictEqual(await page.locator("#calculatorOutput").textContent(), "Result is too large");
    assert.strictEqual(new URL(page.url()).searchParams.get("tool"), "calculator");
    await page.keyboard.press("Escape");
    assert(await page.locator("#calculatorModal").evaluate((modal) => modal.hidden));
    assert(await page.locator("#calculatorTestOpener").evaluate((button) => document.activeElement === button));
    await page.locator("#calculatorTestOpener").evaluate((button) => button.remove());
    await page.waitForFunction(() => !new URL(location.href).searchParams.has("tool"));
    await page.goto("http://127.0.0.1:4174/?tool=color", { waitUntil: "networkidle" });
    await page.waitForSelector("#colorModal:not([hidden])");
    assert(requestedToolScripts.has("/color-converter.js"));
    assert(requestedToolStyles.has("/color-converter.css"));
    await page.fill("#hexInput", "#ff0000");
    assert.strictEqual(await page.locator("#rgbOutput").textContent(), "255, 0, 0");
    assert.strictEqual(await page.locator("#hslOutput").textContent(), "hsl(0, 100%, 50%)");
    assert.strictEqual(await page.locator("#cmykOutput").textContent(), "C: 0%, M: 100%, Y: 100%, K: 0%");
    await page.fill("#hexInput", "invalid");
    assert.match(await page.locator("#colorStatus").textContent(), /valid 6-digit HEX/);
    assert(await page.locator("#copyColor").isDisabled());
    await page.keyboard.press("Escape");
    await page.locator("#colorModal").waitFor({ state: "hidden" });

    await page.goto("http://127.0.0.1:4174/?tool=password", { waitUntil: "networkidle" });
    await page.waitForFunction(() => typeof window.openPasswordGenerator === "function");
    await page.keyboard.press("Escape");
    await page.locator("#passwordModal").waitFor({ state: "hidden" });
    await page.evaluate(() => {
      window.__originalPremiumCheck = window.isHandyPremium;
      window.isHandyPremium = () => false;
      window.openPasswordGenerator();
    });
    await page.waitForFunction(() => document.querySelector("#toast")?.textContent.includes("Premium feature"));
    assert(await page.locator("#passwordModal").evaluate((modal) => modal.hidden));
    assert(requestedToolScripts.has("/password-generator.js"));
    assert(requestedToolStyles.has("/password-generator.css"));
    await page.evaluate(() => {
      window.isHandyPremium = () => true;
      window.openPasswordGenerator();
    });
    await page.waitForSelector("#passwordModal:not([hidden])");
    await page.locator("#passwordLength").evaluate((slider) => {
      slider.value = "24";
      slider.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await page.click("#generatePassword");
    const generatedPassword = await page.locator("#generatedPassword").textContent();
    assert.strictEqual(generatedPassword.length, 24);
    assert(/[a-z]/.test(generatedPassword));
    assert(/[A-Z]/.test(generatedPassword));
    assert(/\d/.test(generatedPassword));
    assert(/[^A-Za-z0-9]/.test(generatedPassword));
    await page.locator("#uppercaseToggle").uncheck();
    await page.locator("#numbersToggle").uncheck();
    await page.locator("#symbolsToggle").uncheck();
    await page.click("#generatePassword");
    const lowercasePassword = await page.locator("#generatedPassword").textContent();
    assert.strictEqual(lowercasePassword.length, 24);
    assert(/^[a-z]+$/.test(lowercasePassword));
    await page.evaluate(() => { window.isHandyPremium = window.__originalPremiumCheck; });
    await page.keyboard.press("Escape");
    await page.locator("#passwordModal").waitFor({ state: "hidden" });
    assert((await page.locator(".saved-tool").count()) >= 1);

    await page.goto("http://127.0.0.1:4174/?tool=unit-converter", { waitUntil: "networkidle" });
    await page.waitForSelector("#unitConverterModal:not([hidden])");
    await page.selectOption("#unitCategory", "length");
    await page.selectOption("#unitFrom", "kilometer");
    await page.selectOption("#unitTo", "mile");
    await page.fill("#unitFromValue", "100");
    assert.strictEqual(await page.locator("#unitToValue").inputValue(), "62.137");
    await page.click("#unitSavePair");
    assert.strictEqual(await page.locator("#unitFavorites .unit-favorite").count(), 1);
    await page.click("#unitCopy");
    await page.waitForFunction(() => window.copiedToolLink === "62.137");
    assert.strictEqual(await page.locator("#unitRecentList .unit-recent-item").count(), 1);
    await page.click("#unitSwap");
    assert.strictEqual(await page.locator("#unitFrom").inputValue(), "mile");
    assert.strictEqual(await page.locator("#unitTo").inputValue(), "kilometer");
    assert.strictEqual(await page.locator("#unitFromValue").inputValue(), "62.137");
    await page.selectOption("#unitCategory", "area");
    await page.selectOption("#unitFrom", "squareKilometer");
    await page.selectOption("#unitTo", "squareFoot");
    await page.fill("#unitFromValue", "1e308");
    assert.strictEqual(await page.locator("#unitToValue").inputValue(), "Result is too large");
    assert(await page.locator("#unitCopy").isDisabled());
    await page.keyboard.press("Escape");

    await page.goto("http://127.0.0.1:4174/?tool=bill-splitter", { waitUntil: "networkidle" });
    await page.waitForSelector("#billSplitterModal:not([hidden])");
    await page.fill("#billSubtotal", "100");
    await page.fill("#billTaxRate", "10");
    await page.fill("#billTipRate", "15");
    await page.fill("#billDiners", "3");
    assert.strictEqual(await page.locator("#billTotal").textContent(), "125.00");
    assert.deepStrictEqual(await page.locator("#billShares li span").allTextContents(), [
      "Person 1",
      "Person 2",
      "Person 3"
    ]);
    assert.deepStrictEqual(await page.locator("#billShares li strong").allTextContents(), [
      "41.67",
      "41.67",
      "41.66"
    ]);
    await page.click("#billCopy");
    await page.waitForFunction(() => window.copiedToolLink.includes("Total: 125.00"));
    await page.check("#billCustomMode");
    await page.fill("#billCustomShares input[aria-label='Person 1 name, optional']", "Alex");
    await page.fill("#billCustomShares input[aria-label='Person 1 amount']", "50");
    await page.fill("#billCustomShares input[aria-label='Person 2 amount']", "50");
    await page.fill("#billCustomShares input[aria-label='Person 3 amount']", "24");
    assert(await page.locator("#billCopy").isDisabled());
    assert.match(await page.locator("#billCustomSum").textContent(), /1\.00 remaining/);
    await page.fill("#billCustomShares input[aria-label='Person 3 amount']", "25");
    assert(await page.locator("#billCopy").isEnabled());
    await page.click("#billCopy");
    await page.waitForFunction(() => window.copiedToolLink.includes("Alex: 50.00"));
    await page.fill("#billDiners", "0");
    assert(await page.locator("#billResults").evaluate((results) => results.hidden));
    await page.keyboard.press("Escape");

    await page.goto("http://127.0.0.1:4174/?tool=recipe-scaler", { waitUntil: "networkidle" });
    await page.waitForSelector("#recipeScalerModal:not([hidden])");
    await page.fill("#recipeOriginalServings", "4");
    await page.fill("#recipeTargetServings", "2");
    const firstIngredient = page.locator(".recipe-ingredient-row").first();
    await firstIngredient.locator('input[aria-label$="amount"]').fill("1.5");
    await firstIngredient.locator('input[aria-label$="unit, optional"]').fill("cup");
    await firstIngredient.locator('input[aria-label$="name"]').fill("flour");
    assert.deepStrictEqual(await page.locator("#recipeScaledIngredients li").allTextContents(), [
      "3/4 cup flour"
    ]);
    await page.click("#recipeAddIngredient");
    const secondIngredient = page.locator(".recipe-ingredient-row").nth(1);
    await secondIngredient.locator('input[aria-label$="amount"]').fill("0.5");
    await secondIngredient.locator('input[aria-label$="unit, optional"]').fill("tsp");
    await secondIngredient.locator('input[aria-label$="name"]').fill("salt");
    assert.deepStrictEqual(await page.locator("#recipeScaledIngredients li").allTextContents(), [
      "3/4 cup flour",
      "1/4 tsp salt"
    ]);
    assert(await page.locator("#recipeCopy").isEnabled());
    await page.click("#recipeCopy");
    await page.waitForFunction(() => window.copiedToolLink.includes("3/4 cup flour"));
    await page.locator(".recipe-remove-ingredient").last().click();
    assert.strictEqual(await page.locator(".recipe-ingredient-row").count(), 1);
    await page.fill("#recipeTargetServings", "0");
    assert(await page.locator("#recipeResults").evaluate((results) => results.hidden));
    assert(await page.locator("#recipeCopy").isDisabled());
    await page.keyboard.press("Escape");

    await page.goto("http://127.0.0.1:4174/?tool=timer", { waitUntil: "networkidle" });
    await page.waitForSelector("#timerModal:not([hidden])");
    assert.strictEqual(await page.locator("#timerStart").getAttribute("aria-label"), "Start timer");
    await page.click("#timerStart");
    assert.strictEqual(await page.locator("#timerStart").getAttribute("aria-label"), "Pause timer");
    await page.fill("#timerSeconds", "2");
    assert.strictEqual(await page.locator("#timerTime").textContent(), "05:02");
    await page.waitForFunction(() =>
      document.querySelector("#timerStatus").textContent.includes("Timer started")
    );
    await page.click("#timerStart");
    await page.waitForFunction(() =>
      document.querySelector("#timerStatus").textContent.includes("Timer paused at")
    );
    assert.match(await page.locator("#timerStatus").textContent(), /Timer paused at/);
    await page.click("#timerReset");
    await page.waitForFunction(() =>
      document.querySelector("#timerStatus").textContent.includes("Timer reset")
    );
    assert.match(await page.locator("#timerStatus").textContent(), /Timer reset/);
    await page.getByRole("button", { name: "Tea · 3 min" }).click();
    assert.strictEqual(await page.locator("#timerMinutes").inputValue(), "3");
    assert.strictEqual(await page.locator("#timerSeconds").inputValue(), "0");
    // --- Encrypted sync recovery drill ---
    const recoveryContext = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      serviceWorkers: "block"
    });
    const recoveryPage = await recoveryContext.newPage();
    await recoveryPage.setViewportSize({ width: 1366, height: 768 });
    await recoveryPage.route("**/api/billing/paymongo-status", (route) => route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ available: false, publicKey: null })
    }));
    await recoveryPage.route("**/api/billing/gumroad-status", (route) => route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ available: false })
    }));
    await recoveryPage.addInitScript(() => {
      localStorage.setItem("handy-welcome-dismissed", "true");
      localStorage.setItem("handy-welcome-skipped", "true");
      window.__drillSession = null;
      window.__drillCloudRow = null;
      window.__drillEncryptionKeys = null;
      window.__drillHistoryRows = [];
      window.supabase = {
        createClient: () => ({
          auth: {
            getSession: async () => ({
              data: { session: window.__drillSession }
            }),
            onAuthStateChange: () => ({
              data: { subscription: { unsubscribe() {} } }
            }),
            signInWithPassword: async ({ email }) => {
              window.__drillSession = { user: { id: "drill-user", email } };
              return {
                data: { session: window.__drillSession, user: window.__drillSession.user },
                error: null
              };
            },
            mfa: {
              listFactors: async () => ({ data: { totp: [] }, error: null }),
              getAuthenticatorAssuranceLevel: async () => ({
                data: { currentLevel: "aal1", nextLevel: "aal1" },
                error: null
              })
            },
            signOut: async () => {
              window.__drillSession = null;
              return { error: null };
            },
            signUp: async () => ({ data: {}, error: null }),
            signInWithOtp: async () => ({ error: null }),
            resetPasswordForEmail: async () => ({ error: null }),
            updateUser: async () => ({ data: {}, error: null })
          },
          channel: undefined,
          from: (table) => {
            const query = {
              filters: {},
              select: () => query,
              eq(column, value) {
                this.filters[column] = value;
                return this;
              },
              neq(column, value) {
                this.filters[`neq_${column}`] = value;
                return this;
              },
              then: async (resolve) => resolve({
                data: table === "handy_user_state_history" ? window.__drillHistoryRows : [],
                error: null
              }),
              order: () => query,
              limit: async () => ({
                data: table === "handy_user_state_history" ? window.__drillHistoryRows : [],
                error: null
              }),
              maybeSingle: async () => {
                if (table === "handy_user_state") {
                  return {
                    data: window.__drillCloudRow,
                    error: null
                  };
                }
                if (table === "handy_sync_encryption_keys") {
                  return {
                    data: window.__drillEncryptionKeys,
                    error: null
                  };
                }
                if (table === "handy_profiles") {
                  return {
                    data: { is_premium: false, premium_tier: "free" },
                    error: null
                  };
                }
                if (table === "handy_device_sessions") {
                  return { data: null, error: null };
                }
                return { data: null, error: null };
              }
            };
            return {
              select: () => query,
              upsert: async (payload) => {
                if (table === "handy_sync_encryption_keys") {
                  window.__drillEncryptionKeys = payload;
                  return { data: payload, error: null };
                }
                if (table === "handy_device_sessions") {
                  return { data: payload, error: null };
                }
                if (table === "handy_user_state") {
                  window.__drillCloudRow = {
                    state: payload.state,
                    updated_at: "2026-12-01T12:00:00.000Z",
                    revision: "00000000-0000-4000-8000-000000000010"
                  };
                  return { data: { user_id: "drill-user" }, error: null };
                }
                return { data: null, error: null };
              },
              insert: (payload) => {
                const insertQuery = {
                  select: () => insertQuery,
                  maybeSingle: async () => {
                    window.__drillCloudRow = {
                      state: payload.state,
                      updated_at: "2026-12-01T12:00:00.000Z",
                      revision: "00000000-0000-4000-8000-000000000010"
                    };
                    return { data: { user_id: "drill-user" }, error: null };
                  }
                };
                return insertQuery;
              },
              update: (payload) => {
                const filters = {};
                const updateQuery = {
                  eq: (column, value) => {
                    filters[column] = value;
                    return updateQuery;
                  },
                  neq: () => updateQuery,
                  select: () => updateQuery,
                  maybeSingle: async () => {
                    if (table === "handy_user_state_history") {
                      const row = window.__drillHistoryRows.find(
                        (candidate) => String(candidate.id) === String(filters.id)
                      );
                      if (!row) return { data: null, error: null };
                      row.state = payload.state;
                      return { data: { id: row.id, state: row.state }, error: null };
                    }
                    if (table === "handy_sync_encryption_keys") {
                      window.__drillEncryptionKeys = {
                        ...(window.__drillEncryptionKeys || {}),
                        ...payload
                      };
                      return { data: window.__drillEncryptionKeys, error: null };
                    }
                    window.__drillCloudRow = {
                      state: payload.state,
                      updated_at: "2026-12-01T12:01:00.000Z",
                      revision: "00000000-0000-4000-8000-000000000011"
                    };
                    return { data: { user_id: "drill-user" }, error: null };
                  },
                  then: async (resolve) => resolve({
                    data: [],
                    error: null
                  })
                };
                return updateQuery;
              }
            };
          }
        })
      };
    });
    await recoveryPage.goto("http://127.0.0.1:4174/", { waitUntil: "networkidle" });
    await recoveryPage.click("#accountButton");
    await recoveryPage.waitForSelector("#accountModal:not([hidden])");
    const loginPanelSize = await recoveryPage.locator(".account-panel").evaluate((panel) => ({
      width: panel.clientWidth,
      viewportWidth: window.innerWidth
    }));
    assert(loginPanelSize.width <= 480);
    assert(loginPanelSize.width < loginPanelSize.viewportWidth / 2);
    await recoveryPage.click("#accountModeSwitch");
    await recoveryPage.fill("#accountEmail", "drill@example.com");
    await recoveryPage.fill("#accountPassword", "correct-horse-123");
    await recoveryPage.click("#accountSubmit");
    await recoveryPage.waitForSelector("#accountSignedInView:not([hidden])");

    assert.strictEqual(await recoveryPage.locator("#accountTitle").textContent(), "Your Handy account");
    assert.strictEqual(await recoveryPage.locator("#accountTabOverview").getAttribute("aria-selected"), "true");
    const accountWindowSize = await recoveryPage.evaluate(() => {
      const panel = document.querySelector(".account-panel");
      const overview = document.querySelector("#accountPanelOverview");
      return {
        panelWidth: panel.clientWidth,
        viewportWidth: window.innerWidth,
        panelHeight: panel.clientHeight,
        viewportHeight: window.innerHeight,
        overviewOverflowY: getComputedStyle(overview).overflowY
      };
    });
    assert(accountWindowSize.panelWidth < accountWindowSize.viewportWidth - 80);
    assert(accountWindowSize.panelHeight <= accountWindowSize.viewportHeight * 0.9);
    assert(accountWindowSize.panelHeight < accountWindowSize.viewportHeight - 40);
    assert.strictEqual(accountWindowSize.overviewOverflowY, "auto");
    await recoveryPage.click("#accountTabSecurity");
    await recoveryPage.keyboard.press("ArrowRight");
    assert.strictEqual(await recoveryPage.locator("#accountTabHistory").getAttribute("aria-selected"), "true");
    await recoveryPage.keyboard.press("ArrowLeft");
    assert.strictEqual(await recoveryPage.locator("#accountTabSecurity").getAttribute("aria-selected"), "true");
    await recoveryPage.fill("#accountEncryptionPassword", "correct-horse-123");
    await recoveryPage.click("#accountEnableEncryption");
    await recoveryPage.waitForFunction(() =>
      document.querySelector("#accountEncryptionRecoveryOutput")
        .textContent.includes("Save this recovery phrase securely:")
    );
    const recoveryPhrase = await recoveryPage.evaluate(() => {
      const text = document.querySelector("#accountEncryptionRecoveryOutput").textContent;
      return text.replace("Save this recovery phrase securely:", "").trim();
    });
    await recoveryPage.fill("#accountEncryptionRecoveryConfirm", recoveryPhrase);
    await recoveryPage.click("#accountEnableEncryption");
    await recoveryPage.waitForFunction(() =>
      document.querySelector("#accountSyncEncryptionStatus")
        .textContent.includes("Encrypted sync is active")
    );
    assert.strictEqual(
      (await recoveryPage.locator("#accountEnableEncryption").textContent()).trim(),
      "Encryption already enabled"
    );
    assert(await recoveryPage.locator("#accountEnableEncryption").isDisabled());
    assert.strictEqual(
      await recoveryPage.evaluate(() => window.__drillEncryptionKeys !== null),
      true
    );
    assert.strictEqual(
      await recoveryPage.evaluate(() => window.readSettingsBackupData() !== null),
      true,
      "Recovery drill must keep local settings readable."
    );
    await recoveryPage.click("#accountSignOut");
    await recoveryPage.waitForFunction(() =>
      document.querySelector("#accountAuthStatus").textContent === "Signed out."
    );
    await recoveryPage.fill("#accountEmail", "drill@example.com");
    await recoveryPage.fill("#accountPassword", "correct-horse-123");
    await recoveryPage.click("#accountSubmit");
    await recoveryPage.waitForSelector("#accountSignedInView:not([hidden])");
    await recoveryPage.click("#accountTabHistory");
    await recoveryPage.evaluate(() => {
      window.__drillHistoryRows = [
        {
          id: "encrypted-history-locked",
          state: window.__drillCloudRow.state,
          created_at: "2026-11-30T12:00:00.000Z"
        },
        {
          id: "legacy-history-locked",
          state: window.readSettingsBackupData(),
          created_at: "2026-11-29T12:00:00.000Z"
        }
      ];
    });
    await recoveryPage.click("#accountLoadHistory");
    await recoveryPage.waitForFunction(() =>
      document.querySelector("#accountHistoryStatus").textContent.includes("Unlock encrypted sync")
    );
    assert(await recoveryPage.locator("#accountHistoryList button").first().isDisabled());
    assert(await recoveryPage.locator("#accountHistoryList button").nth(1).isEnabled());
    await recoveryPage.locator("#accountHistoryList button").nth(1).click();
    await recoveryPage.waitForSelector("#accountHistoryPreview:not([hidden])");
    await recoveryPage.click("#accountCancelHistoryRestore");

    await recoveryPage.click("#accountTabSecurity");
    await recoveryPage.fill("#accountEncryptionPassword", "correct-horse-123");
    await recoveryPage.click("#accountUnlockEncryption");
    await recoveryPage.waitForFunction(() =>
      document.querySelector("#accountSyncEncryptionStatus")
        .textContent.includes("Encrypted sync is active and unlocked")
    );

    await recoveryPage.evaluate(() => {
      const key = "handy-sync-unlock-lock:drill-user:recovery";
      localStorage.removeItem(key);
    });
    await recoveryPage.fill("#accountEncryptionRecovery", "wrong recovery phrase");
    await recoveryPage.click("#accountUnlockRecovery");
    await recoveryPage.waitForFunction(() =>
      document.querySelector("#accountSyncEncryptionStatus")
        .textContent.includes("recovery phrase could not unlock")
    );
    await recoveryPage.fill("#accountEncryptionRecovery", recoveryPhrase);
    await recoveryPage.click("#accountUnlockRecovery");
    await recoveryPage.waitForFunction(() =>
      document.querySelector("#accountSyncEncryptionStatus")
        .textContent.includes("Encrypted sync is active and unlocked")
    );
    await recoveryPage.evaluate(() => {
      window.__drillHistoryRows = [
        {
          id: "encrypted-history",
          state: window.__drillCloudRow.state,
          created_at: "2026-11-30T12:00:00.000Z"
        },
        {
          id: "legacy-history",
          state: window.readSettingsBackupData(),
          created_at: "2026-11-29T12:00:00.000Z"
        }
      ];
    });
    await recoveryPage.click("#accountTabHistory");
    await recoveryPage.click("#accountEncryptHistory");
    await recoveryPage.waitForFunction(() =>
      document.querySelector("#accountHistoryStatus").textContent.includes("Encrypted and verified 1")
    );
    assert.deepStrictEqual(
      await recoveryPage.evaluate(() =>
        window.__drillHistoryRows.map((row) => row.state.format)
      ),
      ["handy-encrypted-state", "handy-encrypted-state"],
      "Legacy cloud history should be replaced only with verified encrypted envelopes."
    );
    await recoveryPage.click("#accountLoadHistory");
    await recoveryPage.waitForFunction(() =>
      document.querySelector("#accountHistoryStatus").textContent.includes("2 previous cloud versions")
    );
    await recoveryPage.locator("#accountHistoryList button").nth(1).click();
    await recoveryPage.waitForSelector("#accountHistoryPreview:not([hidden])");
    await recoveryPage.click("#accountCancelHistoryRestore");
    await recoveryPage.locator("#accountHistoryList button").first().click();
    await recoveryPage.waitForSelector("#accountHistoryPreview:not([hidden])");
    await recoveryPage.click("#accountConfirmHistoryRestore");
    await recoveryPage.click("#accountConfirmHistoryRestore");
    await recoveryPage.waitForFunction(() =>
      document.querySelector("#accountHistoryStatus").textContent.includes("Cloud backup restored")
    );
    assert.strictEqual(
      await recoveryPage.evaluate(() => window.__drillCloudRow.state.format),
      "handy-encrypted-state",
      "Restoring encrypted history must keep the cloud copy encrypted."
    );
    assert.strictEqual(
      await recoveryPage.evaluate(() => {
        const row = window.__drillCloudRow;
        return row?.state?.format === "handy-encrypted-state"
          && typeof row.state.ciphertext === "string"
          && row.state.ciphertext.length > 0;
      }),
      true,
      "Encrypted recovery drill should leave only ciphertext in the mock cloud row."
    );
    await recoveryContext.close();
    await page.click("#timerStart");
    await page.keyboard.press("Escape");
    assert(await page.locator("#timerModal").evaluate((modal) => modal.hidden));
    assert(await page.evaluate(() => Number.isFinite(
      JSON.parse(localStorage.getItem("handy-timer-state"))?.endsAt
    )));
    await page.reload();
    await page.goto("http://127.0.0.1:4174/?tool=timer", { waitUntil: "networkidle" });
    await page.waitForSelector("#timerModal:not([hidden])");
    assert.strictEqual(await page.locator("#timerStart").getAttribute("aria-label"), "Pause timer");
    const restoredTime = (await page.locator("#timerTime").textContent()).split(":").map(Number);
    assert(restoredTime[0] * 60 + restoredTime[1] > 0);
    assert(restoredTime[0] * 60 + restoredTime[1] <= 180);
    await page.click("#timerStart");
    await page.click("#timerReset");
    await page.locator(".timer-tab[data-mode='stopwatch']").click();
    assert(await page.locator("#timerDuration").evaluate((element) => element.classList.contains("hidden")));
    assert(await page.locator("#timerLap").isVisible());
    assert(await page.locator("#timerLap").isDisabled());
    await page.click("#timerStart");
    await page.waitForTimeout(1100);
    await page.click("#timerLap");
    assert.strictEqual(await page.locator("#timerLapList li").count(), 1);
    assert.match(await page.locator("#timerLapList li").first().textContent(), /Lap 1.*Split 00:0[1-9]/);
    await page.click("#timerStart");
    assert(await page.locator("#timerLap").isDisabled());
    await page.click("#timerReset");
    assert.strictEqual(await page.locator("#timerLapList li").count(), 0);
    await page.keyboard.press("Escape");

    await page.goto("http://127.0.0.1:4174/?tool=world-clock", { waitUntil: "networkidle" });
    await page.waitForSelector("#worldClockModal:not([hidden])");
    assert((await page.locator(".clock-card").count()) >= 3);
    await page.selectOption("#clockCity", "Asia/Tokyo");
    await page.click("#addClockCity");
    assert((await page.locator("#clockList .clock-card").filter({ hasText: "Tokyo" }).count()) === 1);
    await page.locator("#clockList .clock-card").filter({ hasText: "Tokyo" }).locator(".clock-copy").click();
    await page.waitForFunction(() => window.copiedToolLink?.includes("Tokyo"));
    await page.locator("#clockList .clock-card").filter({ hasText: "Tokyo" }).locator(".clock-remove").click();
    assert((await page.locator("#clockList .clock-card").filter({ hasText: "Tokyo" }).count()) === 0);
    await page.locator("#toast .toast-action").filter({ hasText: "Undo" }).click();
    assert((await page.locator("#clockList .clock-card").filter({ hasText: "Tokyo" }).count()) === 1);
    for (const city of ["Singapore", "Tokyo"]) {
      await page.locator("#clockList .clock-card").filter({ hasText: city }).locator(".clock-remove").click();
    }
    await page.locator("#clockMeetingDate").fill("2026-11-02");
    await page.locator("#clockMeetingStart").fill("09:00");
    await page.locator("#clockMeetingEnd").fill("10:00");
    await page.selectOption("#clockMeetingDuration", "60");
    await page.locator("#clockMeetingForm").getByRole("button", { name: "Find times" }).click();
    assert.strictEqual(await page.locator(".clock-meeting-slot").count(), 0);
    assert.match(await page.locator("#clockMeetingStatus").textContent(), /No shared working-time overlap/);
    await page.locator("#clockMeetingEnd").fill("17:00");
    await page.locator("#clockMeetingForm").getByRole("button", { name: "Find times" }).click();
    assert((await page.locator(".clock-meeting-slot").count()) > 0);
    assert.match(await page.locator(".clock-meeting-slots").textContent(), /EST/);
    await page.locator(".clock-meeting-slot").first().click();
    assert.strictEqual(await page.locator("#clockMeetingCopy").isDisabled(), false);
    await page.locator("#clockMeetingCopy").click();
    await page.waitForFunction(() => window.copiedMeetingTime?.includes("New York"));
    assert.match(await page.evaluate(() => window.copiedMeetingTime), /Handy meeting \(60 minutes\)/);
    assert.match(await page.evaluate(() => window.copiedMeetingTime), /London/);
    assert.deepStrictEqual(
      await page.evaluate(() => JSON.parse(localStorage.getItem("handy-world-clock-meeting"))),
      { start: "09:00", end: "17:00", duration: 60 }
    );
    await page.keyboard.press("Escape");
    await page.reload({ waitUntil: "networkidle" });
    await page.goto("http://127.0.0.1:4174/?tool=world-clock", { waitUntil: "networkidle" });
    assert.strictEqual(await page.locator("#clockMeetingStart").inputValue(), "09:00");
    assert.strictEqual(await page.locator("#clockMeetingEnd").inputValue(), "17:00");
    assert.strictEqual(await page.locator("#clockMeetingDuration").inputValue(), "60");
    await page.keyboard.press("Escape");

    let rateRequests = 0;
    let forceCurrencyOffline = false;
    await page.route("https://open.er-api.com/v6/latest/USD", async (route) => {
      if (forceCurrencyOffline) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ result: "error" })
        });
        return;
      }
      rateRequests += 1;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          result: "success",
          time_last_update_utc: "2026-11-22T00:00:00Z",
          rates: { USD: 1, EUR: 0.9, GBP: 0.8, JPY: 150, AUD: 1.5, CAD: 1.3, CHF: 0.9, CNY: 7, INR: 80, PHP: 58, SGD: 1.3, AED: 3.6, NZD: 1.6 }
        })
      });
    });
    forceCurrencyOffline = true;
    await page.goto("http://127.0.0.1:4174/?tool=currency", { waitUntil: "networkidle" });
    await page.waitForSelector("#currencyModal:not([hidden])");
    await page.waitForFunction(() =>
      document.querySelector("#currencyStatus").textContent === "Live rates unavailable · Using reference rates · Tap Refresh to retry"
    );
    await page.click("#currencySavePair");
    assert.strictEqual(await page.locator("#currencyFavorites .currency-favorite").count(), 1);
    await page.click("#currencyCopyResult");
    await page.waitForFunction(() => window.copiedCurrencyConversion?.includes("USD"));
    assert.strictEqual(await page.locator("#currencyRecentList .currency-recent-item").count(), 1);
    await page.keyboard.press("Escape");
    forceCurrencyOffline = false;

    const timeoutRoute = async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 8500));
      await route.abort("timedout");
    };
    await page.route("https://open.er-api.com/v6/latest/USD", timeoutRoute);
    await page.goto("http://127.0.0.1:4174/?tool=currency", { waitUntil: "networkidle" });
    await page.waitForSelector("#currencyModal:not([hidden])");
    await page.waitForFunction(() =>
      document.querySelector("#currencyStatus").textContent.includes("timed out")
      || document.querySelector("#currencyStatus").textContent.includes("Tap Refresh")
    , null, { timeout: 10000 });
    assert(await page.locator("#currencyRefresh").isEnabled());
    await page.keyboard.press("Escape");
    await page.unroute("https://open.er-api.com/v6/latest/USD", timeoutRoute);
    await page.goto("http://127.0.0.1:4174/?tool=currency", { waitUntil: "networkidle" });
    await page.waitForSelector("#currencyModal:not([hidden])");
    await page.getByText(/Live rates · Updated/).waitFor();
    assert.notStrictEqual(await page.locator("#currencyResult").textContent(), "—");
    await page.fill("#currencyAmount", "-1");
    assert(await page.locator("#currencyCopyResult").isDisabled());
    await page.fill("#currencyAmount", "100");
    await page.waitForFunction(() => !document.querySelector("#currencyCopyResult").disabled);
    await page.click("#currencySwap");
    assert.strictEqual(await page.locator("#currencyFrom").inputValue(), "EUR");
    assert.strictEqual(await page.locator("#currencyTo").inputValue(), "USD");
    assert.strictEqual(await page.locator("#currencyAmount").inputValue(), "90");
    assert.strictEqual(await page.locator("#currencyResult").textContent(), "100");
    await page.click("#currencySwap");
    assert.strictEqual(await page.locator("#currencyAmount").inputValue(), "100");
    await page.selectOption("#currencyTo", "PHP");
    await page.fill("#currencyAmount", "1");
    assert.strictEqual(await page.locator("#currencyResult").textContent(), "58");
    await page.selectOption("#currencyTo", "EUR");
    await page.fill("#currencyAmount", "100");
    await page.click("#currencyCopyResult");
    await page.waitForFunction(() => window.copiedCurrencyConversion === "100 USD = 90 EUR");
    await page.getByText("Conversion copied.").waitFor();
    const savedLiveRates = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("handy-currency-live-rates"))
    );
    assert.strictEqual(savedLiveRates.rates.EUR, 0.9);
    assert.strictEqual(savedLiveRates.rates.PHP, 58);
    assert.strictEqual(savedLiveRates.updatedAt, "2026-11-22T00:00:00Z");
    const refreshResponse = page.waitForResponse("https://open.er-api.com/v6/latest/USD");
    await page.click("#currencyRefresh");
    await refreshResponse;
    assert.strictEqual(rateRequests, 2);
    await page.keyboard.press("Escape");
    forceCurrencyOffline = true;
    await context.setOffline(true);
    await page.evaluate(() => window.openCurrency());
    await page.waitForSelector("#currencyModal:not([hidden])");
    await page.click("#currencyRefresh");
    await page.waitForFunction(() =>
      document.querySelector("#currencyStatus").textContent.startsWith("Offline · Using saved rates · Updated")
    );
    await context.setOffline(false);
    await page.keyboard.press("Escape");
    forceCurrencyOffline = false;

    await page.evaluate(() => {
      localStorage.setItem("handy-qr-scan-history", JSON.stringify(
        Array.from({ length: 11 }, (_, index) => ({
          value: `https://history-${index}.example`,
          scannedAt: Date.now() - index * 1000
        }))
      ));
      window.navigateHandyPage("tools");
    });
    await page.getByRole("link", { name: /Use QR Scanner/ }).click();
    await page.waitForURL(/\/qr-code-scanner\/$/);
    assert.strictEqual(await page.title(), "Free QR Code Scanner Online – UseHandy");
    await page.goto("http://127.0.0.1:4174/?tool=qr&mode=scan", { waitUntil: "networkidle" });
    await page.waitForSelector("#qrModal:not([hidden])");
    assert(requestedToolScripts.has("/qr-code.js"));
    assert(requestedToolScripts.has("/node_modules/qrcode-generator/dist/qrcode.js"));
    assert(requestedToolScripts.has("/node_modules/jsqr/dist/jsQR.js"));
    assert.strictEqual(await page.locator("#qrScanHistoryList li").count(), 10);
    for (const selector of ["#qrCameraSwitch", "#qrFlashlightToggle", "#qrCameraStop"]) {
      assert.strictEqual(await page.locator(selector).isVisible(), false);
    }
    await page.locator("#qrImageInput").setInputFiles({
      name: "broken.png",
      mimeType: "image/png",
      buffer: Buffer.from("not-an-image")
    });
    await page.waitForFunction(() =>
      document.querySelector("#qrScanStatus").textContent.includes("Could not read that image")
    );
    assert(await page.locator("#qrScanRetry").isVisible());
    await page.click("#qrModal .tool-share");
    await page.waitForFunction(() => typeof window.copiedToolLink === "string" && window.copiedToolLink.includes("tool=qr"));
    assert.match(await page.evaluate(() => window.copiedToolLink), /[?&]tool=qr&mode=scan/);
    assert(await page.locator("#qrScanner").evaluate((scanner) => !scanner.hidden));
    assert(await page.locator("#qrCreator").evaluate((creator) => creator.hidden));
    assert.strictEqual(await page.locator("#qrCreator").isVisible(), false);
    assert.strictEqual(await page.locator("#qrScanTab").getAttribute("aria-selected"), "true");
    await page.keyboard.press("Escape");

    await page.goto("http://127.0.0.1:4174/?tool=qr", { waitUntil: "networkidle" });
    await page.waitForSelector("#qrModal:not([hidden])");
    await page.fill("#qrText", "https://handy.example");
    await page.click("#qrGenerate");
    await page.waitForTimeout(400);
    assert(await page.locator("#qrPreview").evaluate((preview) => preview.classList.contains("generated")));
    await page.fill("#qrTemplateName", "Handy link");
    await page.click("#qrSaveTemplate");
    assert.strictEqual(await page.locator("#qrSavedTemplatesList .qr-saved-template-item").count(), 1);
    await page.fill("#qrText", "https://changed.example");
    await page.locator("#qrSavedTemplatesList [data-template-index='0']").click();
    assert.strictEqual(await page.locator("#qrText").inputValue(), "https://handy.example");
    const longShareUrl = `https://handy-6on.pages.dev/?trip=${"A".repeat(420)}`;
    await page.fill("#qrText", longShareUrl);
    await page.click("#qrGenerate");
    const decodedGeneratedQr = await page.evaluate(() => {
      const canvas = document.querySelector("#qrCanvas");
      const imageData = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);
      return {
        width: canvas.width,
        height: canvas.height,
        text: jsQR(imageData.data, imageData.width, imageData.height)?.data
      };
    });
    assert(decodedGeneratedQr.width > 220);
    assert(decodedGeneratedQr.height > 220);
    assert.strictEqual(decodedGeneratedQr.text, longShareUrl);
    await page.click("#qrScanTab");
    const generatedQrDataUrl = await page.evaluate(() =>
      document.querySelector("#qrCanvas").toDataURL("image/png")
    );
    await page.locator("#qrImageInput").setInputFiles({
      name: "generated-share-qr.png",
      mimeType: "image/png",
      buffer: Buffer.from(generatedQrDataUrl.split(",")[1], "base64")
    });
    await page.waitForFunction(
      (expected) => document.querySelector("#qrScanText").textContent === expected,
      longShareUrl
    );
    const qrImage = await page.evaluate(() => {
      const code = qrcode(0, "M");
      code.addData("https://scan-test.example");
      code.make();
      return code.createDataURL(8, 4);
    });
    await page.locator("#qrImageInput").setInputFiles({
      name: "test-qr.png",
      mimeType: "image/png",
      buffer: Buffer.from(qrImage.split(",")[1], "base64")
    });
    await page.waitForFunction(() => document.querySelector("#qrScanText").textContent === "https://scan-test.example");
    assert.strictEqual(await page.locator("#qrScanStatus").textContent(), "QR code scanned successfully.");
    assert(await page.locator("#qrScanOpen").isVisible());
    assert.strictEqual(await page.evaluate(() => sessionStorage.getItem("handy-last-qr-result")), "https://scan-test.example");
    const savedQrHistory = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("handy-qr-scan-history"))
    );
    assert.strictEqual(savedQrHistory.length, 10);
    assert.strictEqual(savedQrHistory[0].value, "https://scan-test.example");
    await page.evaluate(() => {
      window.openedQrUrl = null;
      window.open = (url) => { window.openedQrUrl = url; };
    });
    await page.click("#qrScanOpen");
    assert.strictEqual(await page.evaluate(() => window.openedQrUrl), "https://scan-test.example/");
    await page.click("#qrScanCopy");
    await page.waitForFunction(() => window.copiedToolLink === "https://scan-test.example");
    await page.reload({ waitUntil: "networkidle" });
    if (!await page.locator("#qrModal:not([hidden])").count()) {
      await page.goto("http://127.0.0.1:4174/?tool=qr&mode=scan", { waitUntil: "networkidle" });
      await page.waitForSelector("#qrModal:not([hidden])");
    }
    if (await page.locator("#qrScanTab").getAttribute("aria-selected") !== "true") {
      await page.click("#qrScanTab");
    }
    assert.strictEqual(await page.locator("#qrScanHistoryList li").count(), 10);
    assert.strictEqual(
      await page.locator("#qrScanHistoryList li").first().locator(".qr-scan-history-value").textContent(),
      "https://scan-test.example"
    );
    await page.locator("#qrScanHistoryList li").first().getByRole("button", { name: "Copy scan 1" }).click();
    await page.waitForFunction(() => window.copiedToolLink === "https://scan-test.example");
    await page.locator("#qrScanHistoryList li").first().getByRole("button", { name: "Delete scan 1" }).click();
    assert.strictEqual(await page.locator("#qrScanHistoryList li").count(), 9);
    assert.strictEqual(
      await page.locator("#qrScanHistoryList li").first().locator(".qr-scan-history-value").textContent(),
      longShareUrl
    );
    await page.fill("#qrScanHistorySearch", "history-7");
    assert.strictEqual(await page.locator("#qrScanHistoryList li").count(), 1);
    assert.strictEqual(await page.locator("#qrScanHistoryCopyAll").isDisabled(), false);
    assert.strictEqual(await page.locator("#qrScanHistoryExport").isDisabled(), false);
    const scanHistoryDownload = page.waitForEvent("download");
    await page.click("#qrScanHistoryExport");
    assert.strictEqual((await scanHistoryDownload).suggestedFilename(), "handy-qr-scan-history.csv");
    await page.click("#qrScanHistoryCopyAll");
    await page.waitForFunction(() => window.copiedToolLink === "https://history-7.example");
    await page.fill("#qrScanHistorySearch", "");
    await page.click("#qrScanHistoryClear");
    assert.strictEqual(await page.locator("#qrScanHistoryList li").count(), 0);
    assert.strictEqual(await page.locator("#qrScanHistoryEmpty").textContent(), "No saved scans yet.");
    assert.strictEqual(await page.evaluate(() => localStorage.getItem("handy-qr-scan-history")), null);
    await page.evaluate(() => {
      window.requestedCameraModes = [];
      window.requestedTorchValues = [];
      Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
        configurable: true,
        value: async ({ video }) => {
          window.requestedCameraModes.push(video.facingMode.ideal);
          return new MediaStream();
        }
      });
      HTMLMediaElement.prototype.play = () => Promise.resolve();
    });
    await page.click("#qrCameraStart");
    await page.waitForFunction(() => !document.querySelector("#qrCameraFrame").hidden);
    assert(await page.locator(".qr-camera-guide").isVisible());
    assert(await page.locator("#qrFlashlightToggle").evaluate((button) => button.hidden));
    await page.click("#qrCameraStop");
    await page.evaluate(() => {
      Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
        configurable: true,
        value: async ({ video }) => {
          window.requestedCameraModes.push(video.facingMode.ideal);
          const stream = document.createElement("canvas").captureStream();
          const track = stream.getVideoTracks()[0];
          Object.defineProperty(track, "getCapabilities", {
            configurable: true,
            value: () => ({ torch: true })
          });
          Object.defineProperty(track, "applyConstraints", {
            configurable: true,
            value: async (constraints) => window.requestedTorchValues.push(constraints.advanced[0].torch)
          });
          return stream;
        }
      });
    });
    await page.click("#qrCameraStart");
    await page.waitForFunction(() => !document.querySelector("#qrCameraFrame").hidden);
    assert.strictEqual(await page.locator("#qrScanStatus").textContent(), "Align the QR code inside the frame.");
    assert.strictEqual(await page.locator("#qrCameraSwitch").getAttribute("aria-label"), "Switch to front camera");
    assert(await page.locator("#qrFlashlightToggle").isVisible());
    await page.click("#qrFlashlightToggle");
    assert.strictEqual(await page.locator("#qrFlashlightToggle").getAttribute("aria-pressed"), "true");
    await page.click("#qrFlashlightToggle");
    assert.deepStrictEqual(await page.evaluate(() => window.requestedTorchValues), [true, false]);
    await page.click("#qrCameraSwitch");
    await page.waitForFunction(() => window.requestedCameraModes.length === 3);
    assert.deepStrictEqual(await page.evaluate(() => window.requestedCameraModes), ["environment", "environment", "user"]);
    assert.strictEqual(await page.locator("#qrCameraSwitch").getAttribute("aria-label"), "Switch to rear camera");
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { configurable: true, value: true });
      document.dispatchEvent(new Event("visibilitychange"));
      delete document.hidden;
    });
    assert(await page.locator("#qrCameraFrame").evaluate((frame) => frame.hidden));
    assert.strictEqual(
      await page.locator("#qrScanStatus").textContent(),
      "Camera stopped because you left this tab. Choose Use camera to restart."
    );
    const cameraErrors = [
      ["NotAllowedError", "Camera permission was denied. Allow camera access or upload an image."],
      ["NotFoundError", "No camera was found on this device. Upload an image to scan instead."],
      ["NotReadableError", "Camera is busy or unavailable. Close other camera apps or upload an image."]
    ];
    for (const [name, message] of cameraErrors) {
      await page.evaluate((errorName) => {
        Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
          configurable: true,
          value: () => Promise.reject(Object.assign(new Error(), { name: errorName }))
        });
      }, name);
      await page.click("#qrCameraStart");
      await page.waitForFunction((expected) => document.querySelector("#qrScanStatus").textContent === expected, message);
      assert(await page.locator("#qrCameraVideo").evaluate((video) => video.hidden));
      assert(await page.locator("#qrCameraStart").evaluate((button) => !button.hidden));
      assert(await page.locator("#qrCameraStop").evaluate((button) => button.hidden));
    }
    await page.keyboard.press("Escape");

    await page.keyboard.press("Control+K");
    await page.waitForSelector("#commandPalette:not([hidden])");
    assert(await page.locator(".command-palette-shortcuts").isVisible());
    await page.fill("#commandPaletteInput", "timer");
    assert.strictEqual(await page.locator("#commandPaletteList [role='option']").count(), 1);
    await page.keyboard.press("Escape");
    assert(await page.locator("#commandPalette").evaluate((palette) => palette.hidden));

    const darkBeforeShortcut = await page.locator("body").evaluate((body) => body.classList.contains("dark"));
    await page.keyboard.press("Control+Shift+D");
    assert.strictEqual(
      await page.locator("body").evaluate((body) => body.classList.contains("dark")),
      !darkBeforeShortcut
    );
    await page.keyboard.press("Control+K");
    await page.fill("#commandPaletteInput", "backup and restore");
    assert.strictEqual(await page.locator("#commandPaletteList [role='option']").count(), 1);
    await page.keyboard.press("Enter");
    assert(await page.locator(".backup-settings").evaluate((details) => details.open));

    await page.keyboard.press("Control+Shift+R");
    assert.strictEqual(await page.evaluate(() => localStorage.getItem("handy-recent-tools")), null);

    await page.keyboard.press("Control+K");
    await page.waitForSelector("#commandPalette:not([hidden])");
    await page.fill("#commandPaletteInput", "timer");
    await page.keyboard.press("Enter");
    await page.waitForSelector("#timerModal:not([hidden])");
    await page.keyboard.press("Escape");

    await page.keyboard.press("/");
    await page.waitForSelector("#commandPalette:not([hidden])");
    await page.fill("#commandPaletteInput", "QR");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await page.waitForSelector("#qrModal:not([hidden])");
    assert.strictEqual(await page.locator("#qrScanTab").getAttribute("aria-selected"), "true");
    await page.keyboard.press("Escape");

    await page.evaluate(() => {
      document.querySelector("#updateNotice").hidden = true;
    });
    await page.evaluate(() => window.navigateHandyPage ? window.navigateHandyPage("savedTools") : null);
    await page.locator("#keyboardShortcuts summary").click();
    assert(await page.locator("#keyboardShortcuts").evaluate((details) => details.open));
    assert.match(await page.locator("#keyboardShortcuts").textContent(), /Ctrl/);
    assert.match(await page.locator("#keyboardShortcuts").textContent(), /Esc/);
    await page.evaluate(() => {
      document.querySelector("#updateNotice").hidden = true;
      document.querySelector("#privacyPanel").open = true;
    });
    await page.click("#clearUpdateHistory");
    await page.waitForFunction(() =>
      document.querySelector("#diagnosticsStatus").textContent === "Update history cleared."
    );
    assert.strictEqual(await page.locator("#diagnosticUpdateHistory").textContent(), "No updates recorded");
    assert(await page.locator("#privacyPanel").evaluate((panel) => panel.open));
    await page.selectOption("#feedbackCategory", "feature");
    await page.fill("#feedbackDetails", "Add a keyboard shortcut guide");
    await page.click("#saveFeedback");
    await page.waitForFunction(() =>
      document.querySelector("#feedbackStatus").textContent.includes("saved")
    );
    assert.strictEqual(
      await page.evaluate(() => JSON.parse(localStorage.getItem("handy-feedback-draft")).details),
      "Add a keyboard shortcut guide"
    );
    const feedbackDownloadPromise = page.waitForEvent("download");
    await page.click("#exportFeedback");
    const feedbackDownload = await feedbackDownloadPromise;
    assert.strictEqual(feedbackDownload.suggestedFilename(), "handy-feedback.txt");
    await page.evaluate(() => {
      window.feedbackIssueOpened = null;
      window.open = (url) => { window.feedbackIssueOpened = url; };
    });
    await page.click("#openFeedbackIssue");
    assert.match(await page.evaluate(() => window.feedbackIssueOpened), /github\.com\/Reynaldsapico123\/Handy\/issues\/new/);
    await page.evaluate(() => localStorage.setItem("unrelated-site-setting", "keep"));
    await page.evaluate(() => localStorage.setItem("handy-calculator-history", JSON.stringify(["private"])));
    page.once("dialog", (dialog) => dialog.accept());
    await Promise.all([
      page.waitForNavigation({ waitUntil: "load" }),
      page.click("#clearLocalData")
    ]);
    const privacyCleanupState = await page.evaluate(() => ({
      unrelated: localStorage.getItem("unrelated-site-setting"),
      calculatorHistory: localStorage.getItem("handy-calculator-history"),
      theme: localStorage.getItem("handy-theme"),
      feedbackDraft: localStorage.getItem("handy-feedback-draft")
    }));
    assert.strictEqual(privacyCleanupState.unrelated, "keep");
    assert.strictEqual(privacyCleanupState.calculatorHistory, null);
    assert.strictEqual(privacyCleanupState.theme, null);
    assert.strictEqual(privacyCleanupState.feedbackDraft, null);

    await page.evaluate(() => {
      document.querySelector("#updateNotice").hidden = true;
      document.querySelector("#privacyPanel").open = true;
    });
    await page.click("#refreshDiagnostics");
    await page.waitForFunction(() =>
      document.querySelector("#diagnosticsStatus").textContent === "Diagnostics refreshed."
    );
    assert.match(await page.locator("#offlineRecoveryStatus").textContent(), /Offline recovery/);
    assert(["Online", "Offline"].includes(await page.locator("#diagnosticConnection").textContent()));
    assert(["Browser", "Standard web", "Installed PWA"].includes(await page.locator("#diagnosticMode").textContent()));
    assert.strictEqual(await page.locator("#diagnosticVersion").textContent(), "1.0.0");
    assert((await page.locator("#diagnosticBuild").textContent()).length > 0);
    assert.strictEqual(await page.locator("#diagnosticProduction").textContent(), "https://handy-6on.pages.dev");
    assert((await page.locator("#diagnosticCacheEntries").textContent()).length > 0);
    assert(["No pending update", "Update waiting", "Update installing", "Unavailable", "Status unavailable"].includes(
      await page.locator("#diagnosticPendingUpdate").textContent()
    ));
    assert((await page.locator("#diagnosticLastChecked").textContent()).length > 0);
    await page.click("#copyDiagnostics");
    await page.waitForFunction(() =>
      document.querySelector("#diagnosticsStatus").textContent === "Diagnostics copied."
    );
    const diagnosticCopy = await page.evaluate(() => window.copiedToolLink || "");
    assert(diagnosticCopy === "" || diagnosticCopy.includes("Handy diagnostics"));

    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload({ waitUntil: "networkidle" });
    await page.emulateMedia({ reducedMotion: "reduce" });
    assert.strictEqual(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior), "auto");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    assert.strictEqual(await page.locator(".mobile-bottom-nav").count(), 0);
    await page.evaluate(() => window.navigateHandyPage ? window.navigateHandyPage("tools") : null);
    await page.locator("#toolCustomizer summary").click();
    assert(await page.evaluate(() => {
      const section = document.querySelector("#tools");
      return section.scrollHeight > section.clientHeight
        && getComputedStyle(section).overflowY === "auto";
    }), "The Tools page should scroll when Customize tools is expanded.");
    await page.locator("#toolCustomizer .tool-customizer-actions").scrollIntoViewIfNeeded();
    assert(await page.evaluate(() => document.querySelector("#tools").scrollTop > 0));
    assert.strictEqual(await page.evaluate(() => getComputedStyle(document.documentElement).width), "390px");
    assert(await page.evaluate(() => {
      const navButton = document.querySelector("#menuToggle");
      return navButton.getBoundingClientRect().width >= 44
        && navButton.getBoundingClientRect().height >= 44;
    }));
    await page.goto("http://127.0.0.1:4174/?tool=calculator", { waitUntil: "networkidle" });
    await page.waitForSelector("#calculatorModal:not([hidden])");
    await page.waitForTimeout(250);
    assert(await page.evaluate(() => {
      const panel = document.querySelector("#calculatorModal .calculator-panel");
      const rect = panel.getBoundingClientRect();
      return rect.bottom <= window.innerHeight + 5
        && rect.left <= 5
        && rect.right >= window.innerWidth - 5;
    }));
    await page.keyboard.press("Escape");
    await page.click("#menuToggle");
    assert(await page.locator("#mobileMenu").evaluate((menu) => menu.hidden === false));
    await page.click("#menuToggle");
    const hasHorizontalOverflow = await page.evaluate(() =>
      document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    assert.strictEqual(hasHorizontalOverflow, false);
    await page.evaluate(() => window.navigateHandyPage ? window.navigateHandyPage("travelKit") : null);
    await page.waitForFunction(() => typeof window.getTripItineraryData === "function");
    assert(await page.locator("#mobileTravelSave").isVisible());
    assert(await page.evaluate(() => {
      const section = document.querySelector("#travelKit");
      return section.scrollHeight > section.clientHeight
        && getComputedStyle(section).overflowY === "auto";
    }), "The Travel Kit page should scroll to its lower fields and controls.");
    await page.locator("#travelKitCloudStatus").scrollIntoViewIfNeeded();
    assert(await page.evaluate(() => {
      const section = document.querySelector("#travelKit");
      const status = document.querySelector("#travelKitCloudStatus").getBoundingClientRect();
      return section.scrollTop > 0 && status.bottom <= section.getBoundingClientRect().bottom + 1;
    }), "Travel Kit's lower content should be reachable within the page.");
    assert(await page.evaluate(() => {
      const save = document.querySelector(".mobile-travel-save");
      const saveRect = save.getBoundingClientRect();
      const manager = document.querySelector(".travel-kit-manager");
      return getComputedStyle(save).position === "fixed"
        && saveRect.width >= 300
        && saveRect.bottom <= window.innerHeight
        && getComputedStyle(manager).position === "relative"
        && manager.querySelector("#newTravelKit") !== null;
    }), "Save should stay fixed while the Saved trips row scrolls with the form.");
    await page.evaluate(() => {
      const section = document.querySelector("#travelKit");
      section.scrollTop = Math.min(500, section.scrollHeight - section.clientHeight);
    });
    await page.waitForTimeout(150);
    const stickyManagerMetrics = await page.evaluate(() => {
      const section = document.querySelector("#travelKit");
      const manager = document.querySelector(".travel-kit-manager");
      return {
        position: getComputedStyle(manager).position,
        sectionTop: section.getBoundingClientRect().top,
        managerTop: manager.getBoundingClientRect().top,
        scrollTop: section.scrollTop,
        sectionScrollHeight: section.scrollHeight,
        sectionClientHeight: section.clientHeight
      };
    });
    assert(
      stickyManagerMetrics.position === "relative"
      && stickyManagerMetrics.scrollTop > 0
      && stickyManagerMetrics.managerTop < stickyManagerMetrics.sectionTop,
      `The Saved trips row should scroll out of the way on mobile. ${JSON.stringify(stickyManagerMetrics)}`
    );

    const offlineContext = await browser.newContext({ serviceWorkers: "allow" });
    try {
      const offlinePage = await offlineContext.newPage();
      const remoteFontRequests = [];
      offlinePage.on("request", (request) => {
        if (/^https:\/\/fonts\.(?:googleapis|gstatic)\.com\//.test(request.url())) {
          remoteFontRequests.push(request.url());
        }
      });
      await offlinePage.addInitScript(() => {
        localStorage.setItem("handy-welcome-dismissed", "true");
      });
      let offlineRateRequests = 0;
      await offlinePage.route("https://open.er-api.com/v6/latest/USD", async (route) => {
        offlineRateRequests += 1;
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            result: "success",
            time_last_update_utc: "2026-11-22T01:00:00Z",
            rates: { USD: 1, EUR: 0.75, GBP: 0.8, JPY: 150, AUD: 1.5, CAD: 1.3, CHF: 0.9, CNY: 7, INR: 80, PHP: 58, SGD: 1.3, AED: 3.6, NZD: 1.6 }
          })
        });
      });
      await offlinePage.goto("http://127.0.0.1:4174/", { waitUntil: "networkidle" });
      await offlinePage.waitForFunction(() => navigator.serviceWorker.controller !== null);
      await offlinePage.reload({ waitUntil: "networkidle" });
      await offlinePage.evaluate(() => window.navigateHandyPage("tools"));
      await offlinePage.goto("http://127.0.0.1:4174/?tool=currency", { waitUntil: "networkidle" });
      await offlinePage.waitForSelector("#currencyModal:not([hidden])");
      await offlinePage.waitForFunction(() =>
        /^(Live rates|Saved rates)/.test(document.querySelector("#currencyStatus").textContent)
      );
      assert.strictEqual(offlineRateRequests, 1);
      assert.strictEqual(await offlinePage.locator("#currencyResult").textContent(), "75");
      await offlinePage.keyboard.press("Escape");
      await offlineContext.setOffline(true);
      await offlinePage.reload({ waitUntil: "domcontentloaded" });
      assert.strictEqual(await offlinePage.title(), "Free Online Tools: Calculator, Converter & More | UseHandy");
      await offlinePage.waitForSelector("#offlineNotice:not([hidden])");
      assert.match(await offlinePage.locator("#offlineNoticeText").textContent(), /You're offline/);
      assert.strictEqual(await offlinePage.locator("#connectionStatusText").textContent(), "Offline");
      await offlinePage.click("#dismissOfflineNotice");
      assert(await offlinePage.locator("#offlineNotice").evaluate((notice) => notice.hidden));
      assert.strictEqual(remoteFontRequests.length, 0);
      assert.match(
        await offlinePage.locator("body").evaluate((body) => getComputedStyle(body).fontFamily),
        /system-ui/
      );
      const offlineSharedUrl = await offlinePage.evaluate(() => {
        const payload = {
          v: 1,
          n: "Offline trip",
          d: "Tokyo, Japan",
          h: "USD",
          c: "JPY",
          z: "Asia/Tokyo",
          q: "",
          cl: [1, 3],
          b: { limit: 1000, currency: "USD", spent: 45 },
          i: [{ title: "Train", dateTime: "2026-12-10T09:30", location: "Tokyo" }]
        };
        const bytes = new TextEncoder().encode(JSON.stringify(payload));
        let binary = "";
        bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
        const encoded = btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
        return `${location.origin}/?trip=${encoded}`;
      });
      await offlinePage.goto(offlineSharedUrl, { waitUntil: "domcontentloaded" });
      await offlinePage.waitForSelector("#sharedTripView:not([hidden])");
      assert.strictEqual(await offlinePage.locator("#sharedTripName").textContent(), "Offline trip");
      assert.strictEqual(await offlinePage.locator("#sharedTripDestination").textContent(), "Tokyo, Japan");
      await offlinePage.evaluate(() => window.navigateHandyPage("tools"));
      await offlinePage.goto("http://127.0.0.1:4174/?tool=calculator", { waitUntil: "domcontentloaded" });
      await offlinePage.waitForSelector("#calculatorModal:not([hidden])");
      await offlinePage.keyboard.press("Escape");
      const offlineTools = [
        ["unit-converter", "#unitConverterModal"],
        ["bill-splitter", "#billSplitterModal"],
        ["timer", "#timerModal"],
        ["world-clock", "#worldClockModal"],
        ["qr", "#qrModal"]
      ];
      for (const [toolId, modalSelector] of offlineTools) {
        await offlinePage.goto(`http://127.0.0.1:4174/?tool=${toolId}`, { waitUntil: "domcontentloaded" });
        await offlinePage.waitForSelector(`${modalSelector}:not([hidden])`);
        await offlinePage.keyboard.press("Escape");
      }
      await offlinePage.goto("http://127.0.0.1:4174/?tool=currency", { waitUntil: "domcontentloaded" });
      await offlinePage.waitForSelector("#currencyModal:not([hidden])");
      await offlinePage.waitForFunction(() =>
        document.querySelector("#currencyStatus").textContent.startsWith("Offline · Using saved rates · Updated")
      );
      assert.strictEqual(await offlinePage.locator("#currencyResult").textContent(), "75");
      assert.strictEqual(offlineRateRequests, 1);
      await offlinePage.keyboard.press("Escape");
      await offlinePage.goto("http://127.0.0.1:4174/?tool=qr&mode=scan", { waitUntil: "domcontentloaded" });
      await offlinePage.waitForSelector("#qrModal:not([hidden])");
      const offlineQrImage = await offlinePage.evaluate(() => {
        const code = qrcode(0, "M");
        code.addData("https://offline-scan-test.example");
        code.make();
        return code.createDataURL(8, 4);
      });
      await offlinePage.locator("#qrImageInput").setInputFiles({
        name: "offline-qr.png",
        mimeType: "image/png",
        buffer: Buffer.from(offlineQrImage.split(",")[1], "base64")
      });
      await offlinePage.waitForFunction(() =>
        document.querySelector("#qrScanText").textContent === "https://offline-scan-test.example"
      );
      await offlineContext.setOffline(false);
      await offlinePage.waitForFunction(() =>
        document.querySelector("#connectionStatusText").textContent === "Online"
      );
      assert(await offlinePage.locator("#offlineNotice").evaluate((notice) => notice.hidden));
    } finally {
      await offlineContext.close();
    }

    await runServiceWorkerUpdateTest(chromium, "Chromium");

    const directLinkContext = await browser.newContext({ serviceWorkers: "block" });
    try {
      const directPage = await directLinkContext.newPage();
      await directPage.addInitScript(() => {
        localStorage.setItem("handy-welcome-dismissed", "true");
        window.printCalled = false;
        window.print = () => { window.printCalled = true; };
        Object.defineProperty(navigator, "serviceWorker", {
          configurable: true,
          value: {
            controller: {},
            register: async () => ({ waiting: null, installing: null, addEventListener() {} }),
            getRegistrations: async () => [
              {
                scope: `${location.origin}/`,
                unregister: async () => {
                  const key = "test-same-origin-unregisters";
                  sessionStorage.setItem(key, String(Number(sessionStorage.getItem(key) || "0") + 1));
                  return true;
                }
              },
              {
                scope: "https://unrelated.example/",
                unregister: async () => {
                  const key = "test-other-origin-unregisters";
                  sessionStorage.setItem(key, String(Number(sessionStorage.getItem(key) || "0") + 1));
                  return true;
                }
              }
            ],
            addEventListener() {}
          }
        });
        Object.defineProperty(navigator, "share", {
          configurable: true,
          value: async (data) => { window.nativeSharePayload = data; }
        });
        Object.defineProperty(navigator, "clipboard", {
          configurable: true,
          value: {
            writeText: async (text) => { window.copiedTravelLink = text; }
          }
        });
      });
      const directLinks = [
        ["calculator", "calculatorModal"],
        ["unit-converter", "unitConverterModal"],
        ["bill-splitter", "billSplitterModal"],
        ["recipe-scaler", "recipeScalerModal"],
        ["timer", "timerModal"],
        ["world-clock", "worldClockModal"],
        ["currency", "currencyModal"],
        ["qr&mode=scan", "qrModal"],
        ["guides", "guidesModal"]
      ];
      for (const [tool, modalId] of directLinks) {
        await directPage.goto(`http://127.0.0.1:4174/?tool=${tool}`, { waitUntil: "networkidle" });
        await directPage.waitForSelector(`#${modalId}:not([hidden])`);
        assert.strictEqual(new URL(directPage.url()).searchParams.has("tool"), true);
        assert(await directPage.locator(`#${modalId} .tool-share`).isVisible());
        if (tool === "calculator") {
          await directPage.click(`#${modalId} .tool-share`);
          await directPage.waitForFunction(() => window.nativeSharePayload?.url === location.href);
          assert.match(await directPage.evaluate(() => window.nativeSharePayload.title), /Calculator/);
        }
        if (tool === "qr&mode=scan") {
          assert.strictEqual(await directPage.locator("#qrScanTab").getAttribute("aria-selected"), "true");
          await directPage.click(`#${modalId} .tool-share`);
          await directPage.waitForFunction(() => window.nativeSharePayload?.url === location.href);
          assert.match(await directPage.evaluate(() => window.nativeSharePayload.url), /[?&]tool=qr&mode=scan/);
        }
        await directPage.locator(`#${modalId} .modal-close`).click();
        await directPage.waitForFunction(() => !new URL(location.href).searchParams.has("tool"));
      }

      const scrollEmbeddedControlIntoView = async (control) => {
        const bounds = await control.boundingBox();
        assert(bounds);
        await directPage.evaluate(({ top, bottom }) => {
          const margin = 24;
          if (top < margin) window.scrollBy(0, top - margin);
          else if (bottom > window.innerHeight - margin) {
            window.scrollBy(0, bottom - window.innerHeight + margin);
          }
        }, { top: bounds.y, bottom: bounds.y + bounds.height });
      };

      await directPage.goto("http://127.0.0.1:4174/calculator/", { waitUntil: "networkidle" });
      const embeddedCalculator = directPage.frameLocator("iframe.page-embed");
      await embeddedCalculator.locator("#calculatorModal:not([hidden])").waitFor();
      await directPage.getByRole("link", { name: "Use Calculator", exact: true }).click();
      assert.strictEqual(new URL(directPage.url()).hash, "#interactive-tool");
      await scrollEmbeddedControlIntoView(embeddedCalculator.getByRole("button", { name: "Calculate result" }));
      await embeddedCalculator.getByRole("button", { name: "2", exact: true }).click();
      await embeddedCalculator.getByRole("button", { name: "+", exact: true }).click();
      await embeddedCalculator.getByRole("button", { name: "3", exact: true }).click();
      await embeddedCalculator.getByRole("button", { name: "Calculate result" }).click();
      assert.strictEqual(await embeddedCalculator.locator("#calculatorOutput").textContent(), "5");

      await directPage.goto("http://127.0.0.1:4174/unit-converter/", { waitUntil: "networkidle" });
      const embeddedUnitConverter = directPage.frameLocator("iframe.page-embed");
      await embeddedUnitConverter.locator("#unitConverterModal:not([hidden])").waitFor();
      await directPage.getByRole("link", { name: "Use Unit Converter", exact: true }).click();
      assert.strictEqual(new URL(directPage.url()).hash, "#interactive-tool");
      await scrollEmbeddedControlIntoView(embeddedUnitConverter.locator("#unitFromValue"));
      await embeddedUnitConverter.locator("#unitFromValue").fill("5");
      assert.strictEqual(await embeddedUnitConverter.locator("#unitToValue").inputValue(), "0.005");

      await directPage.goto("http://127.0.0.1:4174/", { waitUntil: "networkidle" });
      await directPage.evaluate(() => window.navigateHandyPage("tools"));
      await directPage.evaluate(async () => {
        localStorage.setItem("handy-theme", "dark");
        await caches.open("handy-recovery-test");
        await caches.open("unrelated-app-cache");
      });
      await directPage.keyboard.press("Control+k");
      await directPage.fill("#commandPaletteInput", "Calculator");
      await directPage.locator("#commandPaletteList [data-command-index]").first().click();
      await directPage.waitForSelector("#calculatorModal:not([hidden])");
      await directPage.locator("#calculatorModal .modal-close").click();
      await directPage.evaluate(() => { delete window.openCalculator; });
      await directPage.keyboard.press("Control+k");
      await directPage.fill("#commandPaletteInput", "Calculator");
      await directPage.locator("#commandPaletteList [data-command-index]").first().click();
      await directPage.waitForURL(/recovered=development/);
      await directPage.waitForLoadState("networkidle");
      const recoveryState = await directPage.evaluate(async () => ({
        theme: localStorage.getItem("handy-theme"),
        recoveryBuild: sessionStorage.getItem("handy-open-recovery"),
        sameOriginUnregisters: sessionStorage.getItem("test-same-origin-unregisters"),
        otherOriginUnregisters: sessionStorage.getItem("test-other-origin-unregisters"),
        cacheNames: await caches.keys()
      }));
      assert.strictEqual(recoveryState.theme, "dark");
      assert.strictEqual(recoveryState.recoveryBuild, "development");
      assert.strictEqual(recoveryState.sameOriginUnregisters, "1");
      assert.strictEqual(recoveryState.otherOriginUnregisters, null);
      assert(!recoveryState.cacheNames.includes("handy-recovery-test"));
      assert(recoveryState.cacheNames.includes("unrelated-app-cache"));

      await directPage.goto("http://127.0.0.1:4174/", { waitUntil: "networkidle" });
      await directPage.evaluate(() => window.navigateHandyPage("tools"));
      await directPage.keyboard.press("Control+k");
      await directPage.fill("#commandPaletteInput", "Calculator");
      await directPage.locator("#commandPaletteList [data-command-index]").first().click();
      await directPage.waitForSelector("#calculatorModal:not([hidden])");
      await directPage.locator("#calculatorModal .modal-close").click();
      await directPage.evaluate(() => {
        sessionStorage.removeItem("handy-open-recovery");
        delete window.openCalculator;
        Object.defineProperty(navigator, "serviceWorker", {
          configurable: true,
          value: {
            getRegistrations: async () => { throw new Error("Simulated recovery failure."); }
          }
        });
      });
      await directPage.keyboard.press("Control+k");
      await directPage.fill("#commandPaletteInput", "Calculator");
      await directPage.locator("#commandPaletteList [data-command-index]").first().click();
      await directPage.waitForFunction(() =>
        document.querySelector("#toast .toast-action")?.textContent === "Reload"
      );
      assert.strictEqual(new URL(directPage.url()).searchParams.get("tool"), "calculator");
      const recoveryRetryNavigation = directPage.waitForNavigation({ waitUntil: "networkidle" });
      await directPage.locator("#toast .toast-action").click();
      await recoveryRetryNavigation;
      await directPage.waitForSelector("#calculatorModal:not([hidden])");
      assert.strictEqual(new URL(directPage.url()).searchParams.get("tool"), "calculator");

      await directPage.goto("http://127.0.0.1:4174/?tool=qr&mode=scan", { waitUntil: "networkidle" });
      await directPage.waitForSelector("#qrModal:not([hidden])");
      assert.strictEqual(await directPage.locator("#qrScanTab").getAttribute("aria-selected"), "true");
      await directPage.locator("#qrModal .modal-close").click();
      await directPage.evaluate(() => {
        sessionStorage.removeItem("handy-open-recovery");
        delete window.openQrCode;
        Object.defineProperty(navigator, "serviceWorker", {
          configurable: true,
          value: {
            getRegistrations: async () => { throw new Error("Simulated recovery failure."); }
          }
        });
      });
      await directPage.evaluate(() => window.navigateHandyPage("tools"));
      await directPage.keyboard.press("Control+k");
      await directPage.fill("#commandPaletteInput", "Scan QR code");
      await directPage.locator("#commandPaletteList [data-command-index]").first().click();
      await directPage.waitForFunction(() =>
        document.querySelector("#toast .toast-action")?.textContent === "Reload"
      );
      assert.strictEqual(new URL(directPage.url()).searchParams.get("tool"), "qr");
      assert.strictEqual(new URL(directPage.url()).searchParams.get("mode"), "scan");
      const qrRecoveryNavigation = directPage.waitForNavigation({ waitUntil: "networkidle" });
      await directPage.locator("#toast .toast-action").click();
      await qrRecoveryNavigation;
      await directPage.waitForSelector("#qrModal:not([hidden])");
      assert.strictEqual(await directPage.locator("#qrScanTab").getAttribute("aria-selected"), "true");
      assert.strictEqual(new URL(directPage.url()).searchParams.get("mode"), "scan");

      await directPage.goto("http://127.0.0.1:4174/?tool=unknown", { waitUntil: "networkidle" });
      await directPage.waitForFunction(() => !new URL(location.href).searchParams.has("tool"));
      assert.strictEqual(await directPage.locator(".tool-modal:not([hidden])").count(), 0);

      await directPage.goto("http://127.0.0.1:4174/?tool=qr&mode=invalid", { waitUntil: "networkidle" });
      await directPage.waitForSelector("#qrModal:not([hidden])");
      assert.strictEqual(await directPage.locator("#qrGenerateTab").getAttribute("aria-selected"), "true");
      assert.strictEqual(new URL(directPage.url()).searchParams.has("mode"), false);
      await directPage.keyboard.press("Escape");

      await directPage.goto("http://127.0.0.1:4174/?mode=scan", { waitUntil: "networkidle" });
      await directPage.waitForFunction(() => !new URL(location.href).searchParams.has("mode"));
      assert.strictEqual(new URL(directPage.url()).searchParams.has("mode"), false);

      await directPage.goto("http://127.0.0.1:4174/?campaign=summer&tool=calculator", { waitUntil: "networkidle" });
      await directPage.waitForSelector("#calculatorModal:not([hidden])");
      await directPage.click("#calculatorModal .tool-share");
      await directPage.waitForFunction(() => window.nativeSharePayload?.url);
      const canonicalSharedUrl = new URL(await directPage.evaluate(() => window.nativeSharePayload.url));
      assert.strictEqual(canonicalSharedUrl.pathname, "/");
      assert.strictEqual(canonicalSharedUrl.search, "?tool=calculator");
      assert.strictEqual(canonicalSharedUrl.searchParams.has("campaign"), false);
      await directPage.locator("#calculatorModal .modal-close").click();

      await directPage.goto("http://127.0.0.1:4174/?trip=not-valid-encoding", { waitUntil: "networkidle" });
      await directPage.waitForSelector("#sharedTripView:not([hidden])");
      assert.strictEqual(await directPage.locator("#sharedTripName").textContent(), "Invalid shared trip");
      await directPage.goto(`http://127.0.0.1:4174/?trip=${"A".repeat(12001)}`, { waitUntil: "networkidle" });
      await directPage.waitForSelector("#sharedTripView:not([hidden])");
      assert.strictEqual(await directPage.locator("#sharedTripName").textContent(), "Invalid shared trip");

      await directPage.goto("http://127.0.0.1:4174/", { waitUntil: "networkidle" });
      await directPage.evaluate(() => window.navigateHandyPage ? window.navigateHandyPage("travelKit") : null);
      await directPage.waitForFunction(() => typeof window.getTripItineraryData === "function");
      assert(await directPage.locator("[data-travel-action]").first().isDisabled());
      assert(await directPage.locator("#travelKitEmpty").isVisible());
      assert(await directPage.locator("#arrivalModeToggle").isVisible());
      assert(await directPage.locator("#arrivalModeToggle").isDisabled());
      assert.match(await directPage.locator("#arrivalModeAvailability").textContent(), /Save or select a trip/);
      assert(await directPage.locator("[data-checklist-template='essentials']").isEnabled());
      assert(await directPage.locator("#travelChecklistItem").isEnabled());
      assert(await directPage.locator("#itineraryNotesInput").isDisabled());
      assert(await directPage.locator("#saveTripNotes").isDisabled());
      assert.match(await directPage.locator("#travelChecklistStatus").textContent(), /Add checklist items now/);
      await directPage.click("#startFirstTravelKit");
      assert.strictEqual(await directPage.evaluate(() => document.activeElement.id), "travelKitName");
      await directPage.locator("#travelKitRegionalDetails > summary").click();
      await directPage.locator("#travelKitPlanningDetails > summary").click();
      await directPage.click("[data-checklist-template='essentials']");
      assert.strictEqual(await directPage.locator("#travelChecklistList .travel-checklist-item").count(), 5);
      await directPage.fill("#travelChecklistItem", "Boarding pass");
      await directPage.click("#addTravelChecklistItem");
      assert.strictEqual(await directPage.locator("#travelChecklistList .travel-checklist-item").count(), 6);
      await directPage.fill("#travelKitName", "Tokyo getaway");
      await directPage.fill("#travelKitDestination", "Manila, Philippines");
      assert(await directPage.locator("#travelPlanningSuggestion").isVisible());
      await directPage.click("#applyTravelPlanningSuggestion");
      assert.strictEqual(await directPage.locator("#travelKitTimeZone").inputValue(), "Asia/Manila");
      assert.strictEqual(await directPage.locator("#travelKitDestinationCurrency").inputValue(), "PHP");
      await directPage.fill("#travelKitDestination", "Tokyo, Japan");
      await directPage.fill("#travelKitStartDate", "2026-12-10");
      await directPage.fill("#travelKitEndDate", "2026-12-15");
      assert.match(await directPage.locator("#travelDateSummary").textContent(), /6 days/);
      await directPage.fill("#travelKitEndDate", "2026-12-09");
      assert.match(await directPage.locator("#travelDateSummary").textContent(), /End date must be on or after/);
      await directPage.fill("#travelKitEndDate", "2026-12-15");
      assert(await directPage.locator("#travelPlanningSuggestion").isVisible());
      assert.match(await directPage.locator("#travelPlanningSuggestionText").textContent(), /Likely destination: Tokyo, Japan/);
      await directPage.click("#applyTravelPlanningSuggestion");
      assert.strictEqual(await directPage.locator("#travelKitTimeZone").inputValue(), "Asia/Tokyo");
      assert.strictEqual(await directPage.locator("#travelKitDestinationCurrency").inputValue(), "JPY");
      await directPage.selectOption("#travelKitHomeCurrency", "USD");
      await directPage.selectOption("#travelKitDestinationCurrency", "JPY");
      await directPage.selectOption("#travelKitTimeZone", "Asia/Tokyo");
      await directPage.fill("#travelKitQrNote", "https://example.test/tokyo");
      await directPage.evaluate(() => {
        window.getHandyTravelKitPremiumStatus = async () => false;
      });
      await directPage.evaluate(() => {
        window.__travelKitChangeEvents = 0;
        window.addEventListener("handy:travel-kit-changed", () => {
          window.__travelKitChangeEvents += 1;
        });
      });
      await directPage.click("#travelKitForm [type='submit']");
      await directPage.waitForFunction(() => window.__travelKitChangeEvents === 1);
      const savedTripId = await directPage.evaluate(() =>
        JSON.parse(localStorage.getItem("handy-travel-kit")).activeId
      );
      const itineraryNotes = "Arrive at 8 PM\nCheck in at the hotel <script>alert(1)</script>";
      assert(await directPage.locator("#itineraryNotesInput").isEnabled());
      await directPage.fill("#itineraryNotesInput", itineraryNotes);
      await directPage.click("#saveTripNotes");
      assert.strictEqual(await directPage.locator("#displayedItineraryNotes").textContent(), itineraryNotes);
      assert.strictEqual(await directPage.locator("#displayedItineraryNotes script").count(), 0);
      assert.strictEqual(
        await directPage.evaluate((tripId) => {
          const key = `handy-itinerary-notes:handy-travel-kit:${encodeURIComponent(tripId)}`;
          return JSON.parse(localStorage.getItem(key)).notes;
        }, savedTripId),
        itineraryNotes
      );
      assert.strictEqual(
        await directPage.evaluate(() => Object.keys(window.getAllTripItineraryNotes()).length),
        1
      );
      await directPage.evaluate(() => window.setHandyTravelKitAccountScope("itinerary-notes-isolation-test"));
      assert(await directPage.locator("#itineraryNotesInput").isDisabled());
      assert(await directPage.locator("#displayedItineraryNotes").isHidden());
      assert.strictEqual(
        await directPage.evaluate(() => Object.keys(window.getAllTripItineraryNotes()).length),
        0,
        "Itinerary notes should not leak into another account's storage scope."
      );
      await directPage.evaluate(() => window.setHandyTravelKitAccountScope(null));
      assert.strictEqual(await directPage.locator("#itineraryNotesInput").inputValue(), itineraryNotes);
      await directPage.click("#clearTripNotes");
      assert.strictEqual(await directPage.locator("#displayedItineraryNotes").textContent(), "No itinerary notes yet.");
      assert.strictEqual(
        await directPage.evaluate((tripId) => window.getTripItineraryNotes(tripId), savedTripId),
        ""
      );
      await directPage.waitForSelector("#itineraryDaysContainer:not([hidden])");
      assert.match(await directPage.locator("#dayLimitMessage").textContent(), /0 of 3 free days/);
      for (let dayNumber = 1; dayNumber <= 3; dayNumber += 1) {
        await directPage.click("#addDayBtn");
        await directPage.waitForSelector("#dayPlannerModal:not([hidden])");
        assert(await directPage.locator("#dayTitleField").isHidden());
        assert(await directPage.locator("#dayDateField").isHidden());
        await directPage.fill("#newDayNotes", `Activities for day ${dayNumber}`);
        await directPage.click("#saveDayBtn");
        await directPage.waitForFunction(
          (count) => document.querySelectorAll("#itineraryDaysList .day-card").length === count,
          dayNumber
        );
      }
      assert.deepStrictEqual(await directPage.locator("#itineraryDaysList .day-card-title").allTextContents(), ["Day 1", "Day 2", "Day 3"]);
      assert(await directPage.locator("#addDayBtn").isDisabled());
      assert.strictEqual(await directPage.locator("#itineraryDaysList [data-day-action]").count(), 0);
      await directPage.locator("#itineraryDaysList .day-card").first().locator("[data-item-action='add']").click();
      await directPage.waitForSelector("#itineraryItemModal:not([hidden])");
      await directPage.fill("#itineraryItemName", "Airport arrival");
      await directPage.fill("#itineraryItemTime", "09:30");
      await directPage.fill("#itineraryItemLocation", "Tokyo airport");
      await directPage.fill("#itineraryItemNotes", "Terminal 3");
      await directPage.click("#saveItineraryItemBtn");
      await directPage.waitForFunction(() =>
        document.querySelector("#itineraryDaysList .day-item-title")?.textContent === "Airport arrival"
      );
      assert.match(
        await directPage.locator("#itineraryDaysList .day-card").first().textContent(),
        /09:30.*Tokyo airport.*Terminal 3/
      );
      await directPage.getByRole("button", { name: "Edit Airport arrival" }).click();
      await directPage.waitForSelector("#itineraryItemModal:not([hidden])");
      await directPage.fill("#itineraryItemName", "Airport pickup");
      await directPage.click("#saveItineraryItemBtn");
      await directPage.waitForFunction(() =>
        document.querySelector("#itineraryDaysList .day-item-title")?.textContent === "Airport pickup"
      );
      assert(await directPage.getByRole("button", { name: "Delete Airport pickup" }).isVisible());
      directPage.once("dialog", (dialog) => { void dialog.accept(); });
      await directPage.getByRole("button", { name: "Delete Airport pickup" }).click();
      await directPage.waitForFunction(() =>
        document.querySelectorAll("#itineraryDaysList .day-item").length === 0
      );

      await directPage.evaluate(async () => {
        window.getHandyTravelKitPremiumStatus = async () => true;
        await window.renderTripItineraryDays();
      });
      assert(await directPage.locator("#addDayBtn").isEnabled());
      await directPage.click("#addDayBtn");
      await directPage.waitForSelector("#dayPlannerModal:not([hidden])");
      assert(await directPage.locator("#dayTitleField").isVisible());
      assert(await directPage.locator("#dayDateField").isVisible());
      await directPage.fill("#newDayTitle", "Museum and dinner");
      await directPage.fill("#newDayDate", "2026-12-12");
      await directPage.fill("#newDayNotes", "Book the evening reservation.");
      await directPage.click("#saveDayBtn");
      await directPage.waitForFunction(() =>
        document.querySelectorAll("#itineraryDaysList .day-card").length === 4
      );
      assert.strictEqual(
        await directPage.locator("#itineraryDaysList .day-card-title").last().textContent(),
        "Museum and dinner"
      );
      await directPage.getByRole("button", { name: "Edit Day 1" }).click();
      await directPage.waitForSelector("#dayPlannerModal:not([hidden])");
      await directPage.fill("#newDayTitle", "Arrival day");
      await directPage.fill("#newDayDate", "2026-12-10");
      await directPage.fill("#newDayNotes", "Check in and rest.");
      await directPage.click("#saveDayBtn");
      await directPage.waitForFunction(() =>
        document.querySelector("#itineraryDaysList .day-card-title")?.textContent === "Arrival day"
      );
      await directPage.waitForFunction(() =>
        document.querySelector("#toast")?.textContent.includes("Itinerary day updated.")
      );
      assert.match(
        await directPage.locator("#itineraryDaysList .day-card").first().textContent(),
        /Check in and rest/
      );
      await directPage.locator("#itineraryDaysList .day-card").first().locator("[data-item-action='add']").click();
      await directPage.waitForSelector("#itineraryItemModal:not([hidden])");
      await directPage.fill("#itineraryItemName", "Day one museum");
      await directPage.fill("#itineraryItemTime", "13:15");
      await directPage.fill("#itineraryItemLocation", "Ueno Museum");
      await directPage.fill("#itineraryItemNotes", "Tickets are booked.");
      await directPage.click("#saveItineraryItemBtn");
      await directPage.waitForFunction(() =>
        document.querySelector("#itineraryDaysList .day-item-title")?.textContent === "Day one museum"
      );
      await directPage.locator("#itineraryDaysList .day-card").first().locator("[data-item-action='add']").click();
      await directPage.waitForSelector("#itineraryItemModal:not([hidden])");
      await directPage.fill("#itineraryItemName", "All-day market");
      await directPage.click("#saveItineraryItemBtn");
      await directPage.waitForFunction(() =>
        document.querySelectorAll("#itineraryDaysList .day-item").length === 2
      );
      directPage.once("dialog", (dialog) => { void dialog.accept(); });
      await directPage.getByRole("button", { name: "Delete Museum and dinner" }).click();
      await directPage.waitForFunction(() =>
        document.querySelectorAll("#itineraryDaysList .day-card").length === 3
      );
      await directPage.evaluate(() =>
        window.setHandyTravelKitAccountScope("itinerary-days-isolation-test")
      );
      assert.deepStrictEqual(
        await directPage.evaluate((tripId) => window.getTripItineraryDays(tripId), savedTripId),
        [],
        "Itinerary days should not leak into another account's storage scope."
      );
      await directPage.evaluate(() =>
        window.setHandyTravelKitAccountScope(null)
      );
      await directPage.evaluate(async () => {
        window.getHandyTravelKitPremiumStatus = async () => false;
        await window.renderTripItineraryDays();
      });
      assert.strictEqual(await directPage.locator("#itineraryDaysList .day-card").count(), 3);
      assert(await directPage.locator("#addDayBtn").isDisabled());
      assert.strictEqual(await directPage.locator("#itineraryDaysList [data-day-action]").count(), 0);
      assert.match(
        await directPage.locator("#travelKitCloudStatus").textContent(),
        /Open Account to sync the signed-in account’s trips/
      );
      assert.match(await directPage.locator("#travelKitStatus").textContent(), /Tokyo getaway is saved/);
      assert(await directPage.locator("[data-travel-action]").first().isEnabled());
      assert(await directPage.locator("[data-checklist-template='essentials']").isEnabled());
      assert.strictEqual(await directPage.locator("#travelChecklistList .travel-checklist-item").count(), 6);
      assert.match(await directPage.locator("#travelChecklistList").textContent(), /Boarding pass/);
      assert.strictEqual(
        await directPage.evaluate(() =>
          JSON.parse(localStorage.getItem("handy-travel-kit")).trips[0].checklist.length
        ),
        6,
        "Checklist items added before saving should be included in the saved trip."
      );
      for (let index = 0; index < 6; index += 1) {
        await directPage.locator("#travelChecklistList .travel-checklist-remove").first().click();
      }
      assert.strictEqual(await directPage.locator("#travelChecklistList .travel-checklist-item").count(), 0);
      assert(await directPage.locator("#tripReadiness").isVisible());
      assert.match(
        await directPage.locator("#tripReadinessCountdown").textContent(),
        /^(Departing in \d+ days?|Departure day|Trip has started|Trip ended \d+ days?|Trip in progress)$/
      );
      assert(await directPage.locator("#arrivalModeToggle").isEnabled());
      assert.match(await directPage.locator("#arrivalModeAvailability").textContent(), /ready for travel day/);
      assert(await directPage.locator("#arrivalMode").isHidden());
      await directPage.click("[data-checklist-template='essentials']");
      assert.strictEqual(await directPage.locator("#travelChecklistList .travel-checklist-item").count(), 5);
      await directPage.click("[data-checklist-template='beach']");
      assert.strictEqual(await directPage.locator("#travelChecklistList .travel-checklist-item").count(), 11);
      await directPage.fill("#travelChecklistItem", "Window seat");
      await directPage.click("#addTravelChecklistItem");
      assert.strictEqual(await directPage.locator("#travelChecklistList .travel-checklist-item").count(), 12);
      await directPage.locator("#travelChecklistList .travel-checklist-item").first().locator("input").check();
      assert.match(await directPage.locator("#travelChecklistProgress").textContent(), /1 of 12 complete/);
      await directPage.click("#markTravelChecklistComplete");
      assert.match(await directPage.locator("#travelChecklistProgress").textContent(), /12 of 12 complete/);
      assert.strictEqual(await directPage.locator("#tripReadinessPacking").textContent(), "12 of 12 packed");
      assert.strictEqual(
        await directPage.locator("#tripReadinessProgress").evaluate((progress) => progress.value),
        100
      );
      await directPage.fill("#travelChecklistItem", "Extra medicine");
      await directPage.click("#addTravelChecklistItem");
      assert.strictEqual(await directPage.locator("#travelChecklistList .travel-checklist-item").count(), 13);
      assert(await directPage.locator("#travelChecklistItem").isEnabled());
      await directPage.getByRole("button", { name: "Remove Extra medicine" }).click();
      assert.strictEqual(await directPage.locator("#travelChecklistList .travel-checklist-item").count(), 12);
      await directPage.click("#copyTravelChecklist");
      await directPage.waitForFunction(() => window.copiedTravelLink?.includes("[x] Passport"));
      await directPage.click("#clearTravelChecklistComplete");
      assert.match(await directPage.locator("#travelChecklistProgress").textContent(), /0 of 0 complete/);
      await directPage.locator("#toast .toast-action").filter({ hasText: "Undo" }).click();
      assert.match(await directPage.locator("#travelChecklistProgress").textContent(), /12 of 12 complete/);
      directPage.once("dialog", (dialog) => dialog.accept());
      await directPage.click("#resetTravelChecklist");
      assert.match(await directPage.locator("#travelChecklistProgress").textContent(), /0 of 12 complete/);
      await directPage.locator("#toast .toast-action").filter({ hasText: "Undo" }).click();
      assert.match(await directPage.locator("#travelChecklistProgress").textContent(), /12 of 12 complete/);
      await directPage.click("#arrivalModeToggle");
      assert(await directPage.locator("#arrivalModeDirections").isHidden());
      await directPage.click("#arrivalModeToggle");
      await directPage.fill("#travelEventTitle", "Flight to Tokyo");
      const upcomingEventDate = await directPage.evaluate(() => {
        const date = new Date(Date.now() + 86400000);
        const pad = (value) => String(value).padStart(2, "0");
        return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T09:30`;
      });
      await directPage.fill("#travelEventDateTime", upcomingEventDate);
      await directPage.fill("#travelEventLocation", "Tokyo Haneda");
      await directPage.fill("#travelEventNotes", "Terminal 3");
      await directPage.click("#addTravelEvent");
      assert.strictEqual(await directPage.locator("#travelTimeline .travel-timeline-item").count(), 1);
      assert.match(await directPage.locator("#travelTimeline").textContent(), /Flight to Tokyo/);
      assert.match(await directPage.locator("#tripReadinessNextEvent").textContent(), /Flight to Tokyo/);
      assert.match(await directPage.locator("#travelTimeline").textContent(), /Tokyo Haneda/);
      directPage.once("dialog", (dialog) => dialog.accept());
      await directPage.click("#resetTravelChecklist");
      await directPage.click("#arrivalModeToggle");
      assert(await directPage.locator("#arrivalMode").isVisible());
      assert.strictEqual(await directPage.locator("#arrivalModeTimeZone").textContent(), "Asia/Tokyo");
      assert(await directPage.locator("#arrivalModeClock").textContent());
      assert.match(await directPage.locator("#arrivalModeNextEvent").textContent(), /Flight to Tokyo/);
      assert.match(await directPage.locator("#arrivalModeEventDetails").textContent(), /Tokyo Haneda.*Terminal 3/);
      const arrivalDirections = new URL(await directPage.locator("#arrivalModeDirections").getAttribute("href"));
      assert.strictEqual(arrivalDirections.origin, "https://www.google.com");
      assert.strictEqual(arrivalDirections.pathname, "/maps/search/");
      assert.strictEqual(arrivalDirections.searchParams.get("query"), "Tokyo Haneda");
      assert.strictEqual(arrivalDirections.searchParams.get("api"), "1");
      assert.strictEqual(await directPage.locator("#arrivalModeDirections").getAttribute("rel"), "noopener noreferrer");
      assert.strictEqual(await directPage.locator("#arrivalModeNote").textContent(), "https://example.test/tokyo");
      const arrivalPassport = directPage.locator("#arrivalModeChecklist input[aria-label='Mark Passport as packed']");
      assert(await arrivalPassport.isVisible());
      await arrivalPassport.click();
      assert(await directPage.locator("#travelChecklistList .travel-checklist-item").first().locator("input").isChecked());
      await directPage.locator("#travelChecklistList .travel-checklist-item").first().locator("input").uncheck();
      await directPage.click("#arrivalModeToggle");
      assert(await directPage.locator("#arrivalMode").isHidden());
      await directPage.click("#markTravelChecklistComplete");
      assert.match(await directPage.locator("#travelChecklistProgress").textContent(), /12 of 12 complete/);
      assert(await directPage.locator("#exportTravelCalendar").isEnabled());
      const wholeCalendarDownload = directPage.waitForEvent("download");
      await directPage.click("#exportTravelCalendar");
      const wholeCalendar = await wholeCalendarDownload;
      assert.match(wholeCalendar.suggestedFilename(), /-itinerary\.ics$/);
      const wholeCalendarText = await fs.promises.readFile(await wholeCalendar.path(), "utf8");
      assert.match(wholeCalendarText, /BEGIN:VCALENDAR/);
      assert.match(wholeCalendarText, /SUMMARY:Flight to Tokyo/);
      assert.match(wholeCalendarText, /LOCATION:Tokyo Haneda/);
      assert.match(wholeCalendarText, /SUMMARY:Day one museum/);
      assert.match(wholeCalendarText, /DTSTART;TZID=Asia\/Tokyo:20261210T131500/);
      assert.match(wholeCalendarText, /LOCATION:Ueno Museum/);
      assert.match(wholeCalendarText, /DESCRIPTION:Day: Arrival day\\nTickets are booked\./);
      assert.match(wholeCalendarText, /SUMMARY:All-day market/);
      assert.match(wholeCalendarText, /DTSTART;VALUE=DATE:20261210/);
      assert.match(wholeCalendarText, /DTEND;VALUE=DATE:20261211/);
      const eventCalendarDownload = directPage.waitForEvent("download");
      await directPage.locator("#travelTimeline .travel-timeline-calendar").click();
      const eventCalendar = await eventCalendarDownload;
      assert.match(eventCalendar.suggestedFilename(), /\.ics$/);
      await directPage.fill("#travelBudgetLimit", "1000");
      await directPage.locator("#travelBudgetLimit").blur();
      await directPage.selectOption("#travelBudgetCurrency", "USD");
      await directPage.fill("#travelExpenseTitle", "Train ticket");
      await directPage.fill("#travelExpenseEstimate", "45");
      await directPage.fill("#travelExpenseAmount", "45");
      await directPage.selectOption("#travelExpenseCategory", "transport");
      await directPage.click("#addTravelExpense");
      assert.strictEqual(await directPage.locator("#travelExpenseList .travel-expense-item").count(), 1);
      assert.match(await directPage.locator("#travelBudgetSpent").textContent(), /45/);
      assert.match(await directPage.locator("#travelBudgetRemaining").textContent(), /955/);
      assert.match(await directPage.locator("#tripReadinessBudget").textContent(), /955/);
      assert.strictEqual(await directPage.locator("#travelBudgetProgress").getAttribute("aria-valuenow"), "5");
      assert.strictEqual(await directPage.locator("#travelExpenseCategoryList [data-category='transport']").count(), 1);
      assert.match(await directPage.locator("#travelExpenseCategoryList [data-category='transport']").textContent(), /Est\. \$45\.00 · Actual \$45\.00/);
      assert.match(await directPage.locator("#travelExpenseCategoryList [data-category='transport']").textContent(), /Actual recorded for 1 of 1 costs/);
      const expenseCsvDownload = directPage.waitForEvent("download");
      await directPage.click("#exportTravelExpenses");
      const expenseCsv = await expenseCsvDownload;
      assert.strictEqual(expenseCsv.suggestedFilename(), "tokyo-getaway-costs.csv");
      const expenseCsvPath = await expenseCsv.path();
      const expenseCsvText = await fs.promises.readFile(expenseCsvPath, "utf8");
      assert.match(expenseCsvText, /Tokyo getaway/);
      assert.match(expenseCsvText, /Train ticket/);
      assert.match(expenseCsvText, /transport/);
      await directPage.click("#printSharedTrip");
      await directPage.waitForFunction(() => window.printCalled);
      assert.strictEqual(await directPage.evaluate(() => window.printCalled), true);
      assert.strictEqual(await directPage.locator("#printTripName").textContent(), "Tokyo getaway");
      assert.strictEqual(await directPage.locator("#printTripDestination").textContent(), "Tokyo, Japan");
      assert.match(await directPage.locator("#printTripDates").textContent(), /Dec 10, 2026/);
      assert.match(await directPage.locator("#printTripChecklist").textContent(), /12 of 12 complete/);
      assert.match(await directPage.locator("#printTripBudget").textContent(), /45/);
      assert.match(await directPage.locator("#printTripBudget").textContent(), /955/);
      assert.strictEqual(await directPage.locator("#printTripChecklistList li").count(), 12);
      assert.strictEqual(await directPage.locator("#printTripTimeline li").count(), 1);
      assert.strictEqual(await directPage.locator("#printTripDays > li").count(), 3);
      assert.strictEqual(await directPage.locator("#printTripNotes").isChecked(), false);
      assert.match(await directPage.locator("#printTripDays").textContent(), /Arrival day.*Day one museum.*Ueno Museum/);
      assert.doesNotMatch(
        await directPage.locator("#printTripDays").textContent(),
        /Check in and rest|Tickets are booked/
      );
      assert.doesNotMatch(await directPage.locator("#printTripTimeline").textContent(), /Terminal 3/);
      assert.strictEqual(await directPage.locator("#printTripNoteSection").evaluate((section) => section.hidden), true);
      await directPage.check("#printTripNotes");
      await directPage.evaluate(() => { window.printCalled = false; });
      await directPage.click("#printSharedTrip");
      await directPage.waitForFunction(() => window.printCalled);
      assert.match(await directPage.locator("#printTripDays").textContent(), /Check in and rest/);
      assert.match(await directPage.locator("#printTripDays").textContent(), /Tickets are booked/);
      assert.match(await directPage.locator("#printTripTimeline").textContent(), /Terminal 3/);
      assert.strictEqual(await directPage.locator("#printTripNoteSection").evaluate((section) => section.hidden), false);
      assert.strictEqual(await directPage.locator("#printTripNote").textContent(), "https://example.test/tokyo");
      await directPage.uncheck("#printTripNotes");
      const originalTokyoId = await directPage.evaluate(() =>
        JSON.parse(localStorage.getItem("handy-travel-kit")).activeId
      );
      await directPage.click("#duplicateTravelKit");
      assert.strictEqual(await directPage.locator("#travelKitSelector option").count(), 3);
      assert.match(await directPage.locator("#travelKitName").inputValue(), /Tokyo getaway copy/);
      await directPage.selectOption("#travelKitSelector", originalTokyoId);
      await directPage.emulateMedia({ media: "print" });
      assert(await directPage.locator("#printTripSummary").isVisible());
      assert(await directPage.locator(".header").isHidden());
      await directPage.emulateMedia({ media: "screen" });
      await directPage.click("#copySharedTrip");
      await directPage.waitForFunction(() => window.copiedTravelLink?.includes("?trip="));
      const sharedTripUrl = await directPage.evaluate(() => window.copiedTravelLink);
      assert(new URL(sharedTripUrl).searchParams.has("trip"));
      await directPage.click("#shareSharedTrip");
      await directPage.waitForFunction(() => window.nativeSharePayload?.url?.includes("?trip="));
      await directPage.click("#qrSharedTrip");
      await directPage.waitForSelector("#qrModal:not([hidden])");
      assert.match(await directPage.locator("#qrText").inputValue(), /\?trip=/);
      await directPage.locator("#qrModal .modal-close").click();

      const secureShareToken = "a".repeat(32);
      const legacySecureShareToken = "c".repeat(32);
      await directPage.route("**/account.js*", (route) => route.fulfill({
        status: 200,
        contentType: "application/javascript",
        body: `
          window.createHandySharedTripLink = async (...args) => {
            window.createdSecureTripLink = args;
            window.secureTripCreateCount = (window.secureTripCreateCount || 0) + 1;
            return new URL("/?share=${secureShareToken}", location.origin).href;
          };
          window.revokeHandySharedTripLink = async (tripId) => {
            window.revokedSecureTripId = tripId;
            return true;
          };
          window.getHandySharedTrip = async (token) => {
            window.loadedSecureTripToken = token;
            return token === "${secureShareToken}" ? {
              state: {
                v: 1, n: "Tokyo getaway", d: "Tokyo, Japan", h: "USD", c: "JPY",
                z: "Asia/Tokyo", s: "2026-12-10", e: "2026-12-15", q: "",
                cl: [12, 12], b: { limit: 1000, currency: "USD", spent: 45 },
                i: [{ title: "Flight to Tokyo", dateTime: "${upcomingEventDate}", location: "Tokyo Haneda" }],
                days: [{
                  title: "Arrival day", date: "2026-12-10", notes: "Hotel check-in",
                  items: [{
                    title: "Day one museum", time: "13:15", location: "Ueno Museum",
                    notes: "Tickets booked. <img src=x onerror=window.__sharedTripXss=true>"
                  }]
                }]
              }
            } : token === "${legacySecureShareToken}" ? {
              state: {
                v: 1, n: "Older shared trip", d: "Kyoto, Japan", h: "USD", c: "JPY",
                z: "Asia/Tokyo", s: "2026-12-10", e: "2026-12-15", q: "",
                cl: [2, 4], b: { limit: 500, currency: "USD", spent: 20 },
                i: []
              }
            } : null;
          };
        `
      }));
      await directPage.selectOption("#secureTripExpiry", "7");
      await directPage.click("#createSecureTripLink");
      await directPage.waitForFunction(() => window.createdSecureTripLink);
      assert.strictEqual(
        await directPage.evaluate(() => window.createdSecureTripLink[0]),
        originalTokyoId
      );
      assert.strictEqual(
        await directPage.evaluate(() => window.createdSecureTripLink[3]),
        7
      );
      assert(await directPage.locator("#shareActivityNotes").isEnabled());
      assert.strictEqual(await directPage.locator("#shareActivityNotes").isChecked(), false);
      const privateNotesPayload = await directPage.evaluate(() => window.createdSecureTripLink[2].days);
      const arrivalDayWithoutNotes = privateNotesPayload.find((day) => day.title === "Arrival day");
      assert(arrivalDayWithoutNotes);
      assert.strictEqual(arrivalDayWithoutNotes.notes, "");
      assert.strictEqual(arrivalDayWithoutNotes.items[0].notes, "");
      await directPage.waitForFunction(() =>
        document.querySelector("#travelShareStatus").textContent.includes("created and copied")
      );
      assert.match(await directPage.locator("#travelShareStatus").textContent(), /created and copied/);
      assert(await directPage.locator("#secureTripLinkRow").isVisible());
      assert.strictEqual(
        await directPage.locator("#secureTripLinkUrl").inputValue(),
        `http://127.0.0.1:4174/?share=${secureShareToken}`
      );
      await directPage.waitForFunction(() =>
        document.activeElement?.id === "secureTripLinkUrl"
      );
      await directPage.check("#shareActivityNotes");
      await directPage.click("#createSecureTripLink");
      await directPage.waitForFunction(() => window.secureTripCreateCount === 2);
      const sharedNotesPayload = await directPage.evaluate(() => window.createdSecureTripLink[2].days);
      const arrivalDayWithNotes = sharedNotesPayload.find((day) => day.title === "Arrival day");
      assert.strictEqual(arrivalDayWithNotes.notes, "Check in and rest.");
      assert.strictEqual(arrivalDayWithNotes.items[0].notes, "Tickets are booked.");
      assert.strictEqual(await directPage.locator("#shareActivityNotes").isChecked(), false);
      await directPage.click("#copySecureTripLink");
      await directPage.waitForFunction(() =>
        document.querySelector("#travelShareStatus").textContent === "Revocable trip link copied."
      );
      await directPage.click("#revokeSecureTripLink");
      await directPage.waitForFunction(() =>
        document.querySelector("#travelShareStatus").textContent.includes("revoked")
      );
      assert(await directPage.locator("#secureTripLinkRow").isHidden());
      assert.strictEqual(
        await directPage.evaluate(() => window.revokedSecureTripId),
        originalTokyoId
      );
      assert.match(await directPage.locator("#travelShareStatus").textContent(), /revoked/);
      await directPage.goto(`http://127.0.0.1:4174/?share=${secureShareToken}`, { waitUntil: "networkidle" });
      await directPage.waitForSelector("#sharedTripView:not([hidden])");
      assert.strictEqual(await directPage.locator("#sharedTripName").textContent(), "Tokyo getaway");
      assert(await directPage.locator("#sharedTripItinerary").isVisible());
      assert.match(await directPage.locator("#sharedTripDays").textContent(), /Arrival day.*Day one museum.*Ueno Museum/);
      assert.match(await directPage.locator("#sharedTripDays").textContent(), /Tickets booked\. <img src=x onerror=window.__sharedTripXss=true>/);
      assert.strictEqual(await directPage.locator("#sharedTripDays img").count(), 0);
      assert.strictEqual(
        await directPage.evaluate(() => window.__sharedTripXss),
        undefined,
        "Shared itinerary notes must be rendered as text, not executable markup."
      );
      assert.strictEqual(
        await directPage.evaluate(() => window.loadedSecureTripToken),
        secureShareToken
      );
      await directPage.goto(`http://127.0.0.1:4174/?share=${"b".repeat(32)}`, { waitUntil: "networkidle" });
      await directPage.waitForSelector("#sharedTripView:not([hidden])");
      assert.strictEqual(await directPage.locator("#sharedTripName").textContent(), "Trip link unavailable");
      await directPage.goto("http://127.0.0.1:4174/?share=invalid", { waitUntil: "networkidle" });
      await directPage.waitForSelector("#sharedTripView:not([hidden])");
      assert.strictEqual(await directPage.locator("#sharedTripName").textContent(), "Trip link unavailable");
      await directPage.goto(`http://127.0.0.1:4174/?share=${legacySecureShareToken}`, { waitUntil: "networkidle" });
      await directPage.waitForSelector("#sharedTripView:not([hidden])");
      assert.strictEqual(await directPage.locator("#sharedTripName").textContent(), "Older shared trip");
      assert(await directPage.locator("#sharedTripItinerary").isHidden());

      await directPage.goto(sharedTripUrl, { waitUntil: "networkidle" });
      await directPage.waitForSelector("#sharedTripView:not([hidden])");
      assert.strictEqual(await directPage.locator("#sharedTripName").textContent(), "Tokyo getaway");
      assert.strictEqual(await directPage.locator("#sharedTripDestination").textContent(), "Tokyo, Japan");
      assert.strictEqual(await directPage.locator("#sharedTripItinerary").count(), 0);
      assert.match(await directPage.locator("#sharedTripChecklist").textContent(), /12 of 12 complete/);
      assert.strictEqual(await directPage.locator("#sharedTripView").getByText("Train ticket").count(), 0);
      await directPage.click("#closeSharedTrip");
      assert(await directPage.locator("#sharedTripView").evaluate((view) => view.hidden));
      await directPage.evaluate(() => window.navigateHandyPage ? window.navigateHandyPage("travelKit") : null);
      await directPage.waitForFunction(() => typeof window.getTripItineraryData === "function");
      const tokyoId = await directPage.evaluate(() =>
        JSON.parse(localStorage.getItem("handy-travel-kit")).activeId
      );
      await directPage.click("#newTravelKit");
      assert.strictEqual(await directPage.locator("#travelKitName").inputValue(), "");
      await directPage.locator("#travelKitRegionalDetails > summary").click();
      await directPage.fill("#travelKitName", "Paris weekend");
      await directPage.fill("#travelKitDestination", "Paris, France");
      await directPage.selectOption("#travelKitHomeCurrency", "GBP");
      await directPage.selectOption("#travelKitDestinationCurrency", "EUR");
      await directPage.selectOption("#travelKitTimeZone", "Europe/Paris");
      await directPage.click("#travelKitForm [type='submit']");
      const savedTravelKits = await directPage.evaluate(() =>
        JSON.parse(localStorage.getItem("handy-travel-kit"))
      );
      assert.strictEqual(savedTravelKits.trips.length, 3);
      const parisId = savedTravelKits.activeId;
      await directPage.selectOption("#travelKitSelector", tokyoId);
      assert.strictEqual(await directPage.locator("#travelKitDestination").inputValue(), "Tokyo, Japan");
      await directPage.fill("#travelKitDestination", "Osaka, Japan");
      assert(await directPage.locator("[data-travel-action]").first().isDisabled());
      await directPage.fill("#travelKitDestination", "Tokyo, Japan");
      assert(await directPage.locator("[data-travel-action]").first().isEnabled());

      await directPage.click("[data-travel-action='currency']");
      await directPage.waitForSelector("#currencyModal:not([hidden])");
      assert.strictEqual(await directPage.locator("#currencyFrom").inputValue(), "USD");
      assert.strictEqual(await directPage.locator("#currencyTo").inputValue(), "JPY");
      await directPage.locator("#currencyModal .modal-close").click();

      await directPage.click("[data-travel-action='clock']");
      await directPage.waitForSelector("#worldClockModal:not([hidden])");
      assert(await directPage.locator("#clockList .clock-card").filter({ hasText: "Tokyo" }).count());
      await directPage.locator("#worldClockModal .modal-close").click();

      await directPage.click("[data-travel-action='units']");
      await directPage.waitForSelector("#unitConverterModal:not([hidden])");
      assert.strictEqual(await directPage.locator("#unitCategory").inputValue(), "length");
      assert.strictEqual(await directPage.locator("#unitFrom").inputValue(), "kilometer");
      assert.strictEqual(await directPage.locator("#unitTo").inputValue(), "mile");
      await directPage.locator("#unitConverterModal .modal-close").click();

      await directPage.click("[data-travel-action='qr']");
      await directPage.waitForSelector("#qrModal:not([hidden])");
      assert.match(await directPage.locator("#qrText").inputValue(), /Tokyo getaway[\s\S]*https:\/\/example\.test\/tokyo/);
      await directPage.locator("#qrModal .modal-close").click();

      await directPage.reload({ waitUntil: "networkidle" });
      assert.strictEqual(await directPage.locator("#travelKitName").inputValue(), "Tokyo getaway");
      await directPage.selectOption("#travelKitSelector", parisId);
      assert.strictEqual(await directPage.locator("#travelKitDestination").inputValue(), "Paris, France");
      directPage.once("dialog", (dialog) => dialog.accept());
      await directPage.click("#deleteTravelKit");
      const afterDelete = await directPage.evaluate(() =>
        JSON.parse(localStorage.getItem("handy-travel-kit"))
      );
      assert.strictEqual(afterDelete.trips.length, 2);
      assert(afterDelete.trips.some((trip) => trip.id === tokyoId));
      await directPage.locator("#toast .toast-action").filter({ hasText: "Undo" }).click();
      const afterUndo = await directPage.evaluate(() =>
        JSON.parse(localStorage.getItem("handy-travel-kit"))
      );
      assert.strictEqual(afterUndo.trips.length, 3);
      assert(afterUndo.trips.some((trip) => trip.id === parisId));
      assert.strictEqual(afterUndo.activeId, parisId);

      await directPage.evaluate(() => localStorage.setItem("handy-travel-kit", JSON.stringify({
        name: "Legacy trip",
        destination: "London",
        homeCurrency: "USD",
        destinationCurrency: "GBP",
        timeZone: "Europe/London",
        qrNote: ""
      })));
      await directPage.reload({ waitUntil: "networkidle" });
      const migratedTravelKits = await directPage.evaluate(() =>
        JSON.parse(localStorage.getItem("handy-travel-kit"))
      );
      assert.strictEqual(migratedTravelKits.activeId, "legacy-travel-kit");
      assert.strictEqual(migratedTravelKits.trips[0].name, "Legacy trip");

      await directPage.addInitScript(() => {
        window.__travelKitPremiumForLimitTest = false;
        window.getHandyPremiumStatusForTripLimit = async () => ({
          verified: true,
          isPremium: window.__travelKitPremiumForLimitTest
        });
      });
      await directPage.evaluate(() => {
        const store = JSON.parse(localStorage.getItem("handy-travel-kit"));
        const template = store.trips[0];
        store.trips = Array.from({ length: 10 }, (_, index) => ({
          ...template,
          id: `limit-test-${index}`,
          name: `Saved trip ${index + 1}`
        }));
        store.activeId = "limit-test-0";
        localStorage.setItem("handy-travel-kit", JSON.stringify(store));
      });
      await directPage.reload({ waitUntil: "networkidle" });
      await directPage.click("#newTravelKit");
      await directPage.fill("#travelKitName", "Free limit trip");
      await directPage.fill("#travelKitDestination", "Cebu, Philippines");
      await directPage.click("#travelKitForm [type='submit']");
      await directPage.waitForFunction(() =>
        document.querySelector("#travelKitStatus").textContent.includes("Free accounts can save up to 10 trips")
      );
      assert.strictEqual(await directPage.evaluate(() =>
        JSON.parse(localStorage.getItem("handy-travel-kit")).trips.length
      ), 10);
      await directPage.reload({ waitUntil: "networkidle" });
      await directPage.evaluate(() => { window.__travelKitPremiumForLimitTest = true; });
      await directPage.click("#duplicateTravelKit");
      await directPage.waitForFunction(() =>
        JSON.parse(localStorage.getItem("handy-travel-kit")).trips.length === 11
      );

      await directPage.evaluate(() => {
        const store = JSON.parse(localStorage.getItem("handy-travel-kit"));
        const template = store.trips[0];
        store.trips = Array.from({ length: 50 }, (_, index) => ({
          ...template,
          id: `premium-limit-test-${index}`,
          name: `Premium saved trip ${index + 1}`
        }));
        store.activeId = "premium-limit-test-0";
        localStorage.setItem("handy-travel-kit", JSON.stringify(store));
      });
      await directPage.reload({ waitUntil: "networkidle" });
      await directPage.evaluate(() => { window.__travelKitPremiumForLimitTest = true; });
      await directPage.click("#duplicateTravelKit");
      await directPage.waitForFunction(() =>
        document.querySelector("#travelKitStatus").textContent.includes("Premium accounts can save up to 50 trips")
      );
      assert.strictEqual(await directPage.evaluate(() =>
        JSON.parse(localStorage.getItem("handy-travel-kit")).trips.length
      ), 50);
      await directPage.evaluate(() => { window.__travelKitPremiumForLimitTest = false; });
      await directPage.reload({ waitUntil: "networkidle" });
      assert.strictEqual(await directPage.evaluate(() =>
        JSON.parse(localStorage.getItem("handy-travel-kit")).trips.length
      ), 50);
      await directPage.click("#duplicateTravelKit");
      await directPage.waitForFunction(() =>
        document.querySelector("#travelKitStatus").textContent.includes("Free accounts can save up to 10 trips")
      );
      assert.strictEqual(await directPage.evaluate(() =>
        JSON.parse(localStorage.getItem("handy-travel-kit")).trips.length
      ), 50);
    } finally {
      await directLinkContext.close();
    }

    const backupRates = {
      USD: 1,
      EUR: 0.9,
      GBP: 0.8,
      JPY: 150,
      AUD: 1.5,
      CAD: 1.3,
      CHF: 0.9,
      CNY: 7,
      INR: 80,
      PHP: 58,
      SGD: 1.3,
      AED: 3.6,
      NZD: 1.6
    };
    await page.evaluate((rates) => {
      localStorage.setItem("handy-favorite-tools", JSON.stringify(["Calculator"]));
      localStorage.setItem("handy-recent-tools", JSON.stringify(["Timer & Stopwatch"]));
      localStorage.setItem("handy-theme", "light");
      localStorage.setItem("handy-currency-pair", JSON.stringify({ from: "USD", to: "EUR", amount: "12" }));
      localStorage.setItem("handy-currency-live-rates", JSON.stringify({
        rates,
        updatedAt: "2026-11-22T01:00:00Z"
      }));
      localStorage.setItem("handy-world-clock", JSON.stringify(["Europe/Paris"]));
      localStorage.setItem("handy-world-clock-meeting", JSON.stringify({
        start: "08:30",
        end: "16:30",
        duration: 45
      }));
      localStorage.setItem("handy-unit-converter", JSON.stringify({
        category: "length",
        from: "meter",
        to: "mile",
        value: "100"
      }));
      localStorage.setItem("handy-unit-converter-favorites", JSON.stringify([
        { category: "length", from: "kilometer", to: "mile" }
      ]));
      localStorage.setItem("handy-unit-converter-recent", JSON.stringify([
        { category: "length", from: "kilometer", to: "mile", value: "100", result: "62.137" }
      ]));
      localStorage.setItem("handy-travel-kit", JSON.stringify({
        activeId: "trip-paris",
        trips: [
          {
            id: "trip-paris",
            name: "Paris visit",
            destination: "Paris, France",
            homeCurrency: "USD",
            destinationCurrency: "EUR",
            timeZone: "Europe/Paris",
            startDate: "",
            endDate: "",
            qrNote: "https://example.test/itinerary",
            checklist: [
              { id: "passport", text: "Passport", done: true }
            ],
            itinerary: [
              {
                id: "flight-paris",
                title: "Flight to Paris",
                dateTime: "2026-12-10T09:30",
                location: "Charles de Gaulle",
                notes: "Terminal 2E"
              }
            ],
            budget: {
              limit: 1500,
              currency: "EUR",
              expenses: [
                { id: "hotel-paris", title: "Hotel", amount: 500, category: "lodging" }
              ]
            }
          },
          {
            id: "trip-tokyo",
            name: "Tokyo stop",
            destination: "Tokyo, Japan",
            homeCurrency: "USD",
            destinationCurrency: "JPY",
            timeZone: "Asia/Tokyo",
            startDate: "",
            endDate: "",
            qrNote: "",
            checklist: [],
            itinerary: [],
            budget: { limit: 0, currency: "JPY", expenses: [] }
          }
        ]
      }));
      localStorage.setItem("handy-timer-duration", JSON.stringify({ minutes: 0, seconds: 0 }));
      localStorage.setItem("handy-calculator-history", JSON.stringify(["private calculation"]));
      localStorage.setItem("handy-qr-settings", JSON.stringify({ text: "private QR text" }));
    }, backupRates);
    await page.evaluate(() => window.navigateHandyPage ? window.navigateHandyPage("savedTools") : null);
    await page.locator(".backup-settings summary").click();
    const downloadPromise = page.waitForEvent("download");
    await page.locator("#exportSettingsBackup").click();
    const backupDownload = await downloadPromise;
    const backupFilePath = await backupDownload.path();
    const exportedBackup = JSON.parse(await fs.promises.readFile(backupFilePath, "utf8"));
    assert.strictEqual(exportedBackup.format, "handy-settings-backup");
    assert.strictEqual(exportedBackup.version, 1);
    assert.deepStrictEqual(
      await page.evaluate(() => window.readSettingsBackupData()),
      exportedBackup.data
    );
    assert.strictEqual(
      await page.evaluate((data) => {
        window.restoreSettingsBackupData(data);
        return JSON.stringify(window.readSettingsBackupData());
      }, exportedBackup.data),
      JSON.stringify(exportedBackup.data)
    );
    const legacyRates = { ...backupRates };
    delete legacyRates.PHP;
    assert.deepStrictEqual(
      await page.evaluate((rates) => window.validateSettingsBackupData({
        "handy-currency-live-rates": { rates, updatedAt: "2026-11-22T01:00:00Z" }
      })["handy-currency-live-rates"], legacyRates),
      {
        rates: { ...legacyRates, PHP: 57 },
        updatedAt: "2026-11-22T01:00:00Z",
        phpUsesReferenceRate: true
      }
    );
    await page.evaluate(() => {
      window.__handyAccountTestUpserts = 0;
      window.__handyAccountSession = null;
      window.__handyAccountSignUpCalls = 0;
      window.__handyAccountPasswordSignInCalls = 0;
      window.__handyAccountMagicLinkCalls = 0;
      window.__handyAccountEmailError = null;
      window.__handyAccountResetCalls = [];
      window.__handyAccountUpdatedPassword = null;
      window.__handyAccountAuthStateChange = null;
      window.__handyCloudReadError = false;
      window.__handyCloudReadFailuresRemaining = 1;
      window.__handyCloudReadAttempts = 0;
      window.__handyCloudStateOverride = null;
      window.__handyCloudRaceBeforeUpdate = null;
      window.__handyRevisionColumnAvailable = true;
      window.__handyProfilePremium = false;
      window.__handyHistoryRows = [];
      window.__handyHistoryReadError = false;
      window.__handyDeviceSessions = [];
      window.__handySignOutScopes = [];
      window.__handySyncEncryptionKeys = null;
      window.__handyMfaFactors = [];
      window.__handyMfaAal = "aal1";
      window.__handyMfaChallengeCalls = [];
      window.__handyMfaEnrollCalls = 0;
      window.supabase = {
        createClient: () => ({
          auth: {
            getSession: async () => ({
              data: { session: window.__handyAccountSession }
            }),
            onAuthStateChange: (callback) => {
              window.__handyAccountAuthStateChange = callback;
              return { data: { subscription: { unsubscribe() {} } } };
            },
            signUp: async ({ email, password, options }) => {
              window.__handyAccountSignUpCalls += 1;
              window.__handyAccountSignUpOptions = options;
              const user = { id: "test-user", email };
              window.__handyAccountSession = { user };
              return { data: { user, session: window.__handyAccountSession }, error: null };
            },
            signInWithPassword: async ({ email, options }) => {
              window.__handyAccountPasswordSignInCalls += 1;
              window.__handyAccountPasswordSignInOptions = options;
              const user = { id: "test-user", email };
              window.__handyAccountSession = { user };
              return { data: { user, session: window.__handyAccountSession }, error: null };
            },
            mfa: {
              listFactors: async () => ({
                data: { totp: window.__handyMfaFactors.map((factor) => ({ ...factor })) },
                error: null
              }),
              getAuthenticatorAssuranceLevel: async () => ({
                data: {
                  currentLevel: window.__handyMfaAal,
                  nextLevel: window.__handyMfaFactors.some((factor) => factor.status === "verified")
                    ? "aal2"
                    : "aal1"
                },
                error: null
              }),
              enroll: async () => {
                window.__handyMfaEnrollCalls += 1;
                const factor = {
                  id: "test-totp-factor",
                  friendly_name: "Handy authenticator",
                  status: "unverified"
                };
                window.__handyMfaFactors.push(factor);
                return {
                  data: {
                    ...factor,
                    totp: {
                      qr_code: "data:image/svg+xml,<svg></svg>",
                      secret: "TEST-SECRET"
                    }
                  },
                  error: null
                };
              },
              challengeAndVerify: async ({ factorId, code }) => {
                window.__handyMfaChallengeCalls.push({ factorId, code });
                if (code !== "123456") {
                  return { error: { message: "Invalid authenticator code." } };
                }
                const factor = window.__handyMfaFactors.find((item) => item.id === factorId);
                if (factor) factor.status = "verified";
                window.__handyMfaAal = "aal2";
                return { data: { user: window.__handyAccountSession?.user }, error: null };
              },
              unenroll: async ({ factorId }) => {
                window.__handyMfaFactors = window.__handyMfaFactors
                  .filter((factor) => factor.id !== factorId);
                if (!window.__handyMfaFactors.some((factor) => factor.status === "verified")) {
                  window.__handyMfaAal = "aal1";
                }
                return { error: null };
              }
            },
            signInWithOtp: async ({ email, options }) => {
              window.__handyAccountMagicLinkCalls += 1;
              window.__handyAccountMagicLinkEmail = email;
              window.__handyAccountMagicLinkOptions = options;
              return { error: window.__handyAccountEmailError };
            },
            resetPasswordForEmail: async (email, options) => {
              window.__handyAccountResetCalls.push({ email, options });
              return { error: null };
            },
            updateUser: async ({ password }) => {
              window.__handyAccountUpdatedPassword = password;
              return { data: { user: window.__handyAccountSession?.user }, error: null };
            },
            signOut: async (options = {}) => {
              const scope = options.scope || "global";
              window.__handySignOutScopes.push(scope);
              if (scope !== "others") {
                window.__handyAccountSession = null;
                window.__handyMfaAal = "aal1";
                window.__handyAccountAuthStateChange?.("SIGNED_OUT", null);
              }
              return { error: null };
            }
          },
          from: (table) => {
            const historyQuery = {
              order: () => historyQuery,
              limit: async () => ({
                data: window.__handyHistoryRows,
                error: window.__handyHistoryReadError
                  ? { message: "mock history read failure" }
                  : null
              })
            };
            const getCloudRow = () => {
              if (window.__handyCloudStateOverride === false) return null;
              const cloudRow = window.__handyCloudStateOverride || {
                state: Object.fromEntries(
                  Object.entries(window.readSettingsBackupData()).reverse()
                ),
                updated_at: "2026-01-01T00:00:00.000Z",
                revision: "00000000-0000-4000-8000-000000000001"
              };
              return {
                revision: "00000000-0000-4000-8000-000000000001",
                ...cloudRow
              };
            };
            const writeCloudRow = (payload, expectedValue, versionColumn, insert = false) => {
              if (window.__handyCloudRaceBeforeUpdate && !insert) {
                window.__handyCloudStateOverride = window.__handyCloudRaceBeforeUpdate;
                window.__handyCloudRaceBeforeUpdate = null;
              }
              const cloudRow = getCloudRow();
              const matchesExpectedVersion = versionColumn === "revision"
                ? cloudRow?.revision === expectedValue
                  && payload.expected_revision === expectedValue
                : cloudRow?.updated_at === expectedValue;
              if (insert ? cloudRow : !matchesExpectedVersion) {
                return { data: null, error: null };
              }
              window.__handyAccountTestUpserts += 1;
              window.__handyLastAccountUpsert = payload;
              window.__handyCloudStateOverride = {
                state: payload.state,
                updated_at: payload.updated_at || "2026-01-02T00:00:00.000Z",
                revision: `00000000-0000-4000-8000-${String(
                  window.__handyAccountTestUpserts + 1
                ).padStart(12, "0")}`
              };
              return { data: { user_id: "test-user" }, error: null };
            };
            const stateQuery = {
              filters: {},
              columns: "",
              select(columns) {
                this.columns = columns;
                return this;
              },
              eq(column, value) {
                this.filters[column] = value;
                return this;
              },
              neq(column, value) {
                this.filters[`neq_${column}`] = value;
                return this;
              },
              order: async () => ({
                data: table === "handy_device_sessions"
                  ? [...window.__handyDeviceSessions].sort((left, right) =>
                    String(right.last_seen_at).localeCompare(String(left.last_seen_at))
                  )
                  : [],
                error: null
              }),
              maybeSingle: async () => {
                if (table === "handy_user_state") {
                  window.__handyCloudReadAttempts += 1;
                  if (
                    !window.__handyRevisionColumnAvailable
                    && stateQuery.columns.includes("revision")
                  ) {
                    return {
                      data: null,
                      error: {
                        code: "42703",
                        message: "column handy_user_state.revision does not exist"
                      }
                    };
                  }
                  if (window.__handyCloudReadFailuresRemaining > 0) {
                    window.__handyCloudReadFailuresRemaining -= 1;
                    return {
                      data: null,
                      error: { status: 503, message: "temporary mock cloud read failure" }
                    };
                  }
                  if (window.__handyCloudReadError) {
                    return {
                      data: null,
                      error: { status: 503, message: "mock cloud read failure" }
                    };
                  }
                }
                const cloudRow = table === "handy_user_state" ? getCloudRow() : null;
                return {
                  data: table === "handy_user_state"
                    ? cloudRow && (
                      stateQuery.columns.includes("revision")
                      || window.__handyRevisionColumnAvailable
                        ? cloudRow
                        : { state: cloudRow.state, updated_at: cloudRow.updated_at }
                    )
                    : table === "handy_sync_encryption_keys"
                      ? window.__handySyncEncryptionKeys
                    : table === "handy_profiles"
                        ? {
                          is_premium: window.__handyProfilePremium,
                          premium_tier: window.__handyProfilePremium ? "yearly" : "free"
                        }
                      : { is_premium: false },
                  error: null
                };
              },
              order: () => historyQuery
            };
            return {
              select: (columns) => stateQuery.select(columns),
              upsert: async (payload) => {
                if (table === "handy_sync_encryption_keys") {
                  window.__handySyncEncryptionKeys = payload;
                  return { data: payload, error: null };
                }
                if (table === "handy_device_sessions") {
                  const index = window.__handyDeviceSessions.findIndex((row) =>
                    row.device_id === payload.device_id
                  );
                  const row = {
                    label: "Chrome",
                    last_seen_at: payload.last_seen_at,
                    last_sync_at: payload.last_sync_at || null,
                    sign_out_after: null,
                    ...payload
                  };
                  if (index >= 0) window.__handyDeviceSessions[index] = row;
                  else window.__handyDeviceSessions.push(row);
                  return { data: [row], error: null };
                }
                return { data: null, error: null };
              },
              update: (payload) => {
                const updateQuery = {
                  filters: {},
                  eq(column, value) {
                    this.filters[column] = value;
                    return this;
                  },
                  neq(column, value) {
                    this.filters[`neq_${column}`] = value;
                    return this;
                  },
                  select: () => updateQuery,
                  then(resolve, reject) {
                    if (table === "handy_device_sessions") {
                      const excludedId = this.filters.neq_device_id;
                      window.__handyDeviceSessions.forEach((row) => {
                        if (row.device_id !== excludedId) {
                          Object.assign(row, payload);
                        }
                      });
                      return Promise.resolve({ data: window.__handyDeviceSessions, error: null })
                        .then(resolve, reject);
                    }
                    return Promise.resolve({ data: null, error: null })
                      .then(resolve, reject);
                  },
                  maybeSingle: async () => {
                    const versionColumn = updateQuery.filters.revision !== undefined
                      ? "revision"
                      : "updated_at";
                    return writeCloudRow(
                      payload,
                      updateQuery.filters[versionColumn],
                      versionColumn
                    );
                  }
                };
                return updateQuery;
              },
              insert: (payload) => {
                const insertQuery = {
                  select: () => insertQuery,
                  maybeSingle: async () => writeCloudRow(payload, null, "revision", true)
                };
                return insertQuery;
              }
            };
          }
        })
      };
    });
    await page.evaluate(() => {
      document.querySelector('meta[name="handy-turnstile-site-key"]').content = "test-site-key";
      window.__handyTurnstileAutoResponse = false;
      window.__handyTurnstileOptions = null;
      window.turnstile = {
        render: (_container, options) => {
          window.__handyTurnstileOptions = options;
          return "test-widget";
        },
        reset: () => {
          if (window.__handyTurnstileAutoResponse) {
            window.__handyTurnstileOptions?.callback("test-turnstile-token");
          }
        }
      };
    });
    await page.locator("#accountButton").click();
    await page.waitForSelector("#accountModal:not([hidden])");
    await page.waitForFunction(() => window.__handyTurnstileOptions);
    assert(await page.locator("#accountAuthView").isVisible());
    assert.strictEqual(await page.locator("#accountTitle").textContent(), "Create your account");
    assert.strictEqual(await page.locator("#accountSubmit").textContent(), "Create account");
    assert(await page.locator("#accountConfirmPasswordField").isVisible());
    assert.strictEqual(await page.locator("#accountPassword").getAttribute("minlength"), "12");
    await page.fill("#accountEmail", "test@example.com");
    await page.fill("#accountPassword", "short-pass");
    await page.fill("#accountConfirmPassword", "short-pass");
    await page.click("#accountSubmit");
    assert.strictEqual(await page.evaluate(() => window.__handyAccountSignUpCalls), 0);
    await page.fill("#accountPassword", "correct-horse-123");
    await page.fill("#accountConfirmPassword", "different-password");
    await page.click("#accountSubmit");
    assert.strictEqual(await page.locator("#accountAuthStatus").textContent(), "The passwords do not match.");
    assert.strictEqual(await page.evaluate(() => window.__handyAccountSignUpCalls), 0);
    await page.fill("#accountConfirmPassword", "correct-horse-123");
    await page.click("#accountSubmit");
    assert.strictEqual(await page.evaluate(() => window.__handyAccountSignUpCalls), 0);
    assert.match(await page.locator("#accountCaptchaStatus").textContent(), /Complete the security check/);
    await page.evaluate(() => {
      window.__handyTurnstileAutoResponse = true;
      window.__handyTurnstileOptions.callback("test-turnstile-token");
    });
    page.once("dialog", async (dialog) => {
      assert.match(dialog.message(), /Import 2 saved trips from this device into this account/);
      await dialog.accept();
    });
    await page.click("#accountSubmit");
    await page.waitForSelector("#accountSignedInView:not([hidden])");
    assert.strictEqual(await page.evaluate(() => window.__handyAccountSignUpCalls), 1);
    assert.strictEqual(
      await page.evaluate(() => window.__handyAccountSignUpOptions.captchaToken),
      "test-turnstile-token"
    );
    await page.waitForFunction(() => window.__handyAccountTestUpserts === 1);
    assert.strictEqual(await page.evaluate(() => window.__handyCloudReadAttempts), 2);
    assert.strictEqual(await page.locator("#accountSignedInEmail").textContent(), "Signed in as test@example.com");
    assert.match(await page.locator("#accountLastSynced").textContent(), /Last synced on this device:/);
    assert.doesNotMatch(await page.locator("#accountLastSynced").textContent(), /Not yet/);
    await page.evaluate(() => localStorage.setItem("handy-theme", "dark"));
    await page.waitForFunction(() =>
      localStorage.getItem("handy-cloud-sync-pending") !== null
    );
    assert.match(await page.locator("#accountSignedInStatus").textContent(), /Pending/);
    assert.match(await page.locator("#travelKitCloudStatus").textContent(), /Pending/);
    assert.match(await page.locator("#accountDeviceIdentity").textContent(), /Device identity: this browser/);
    await page.click("#accountTabSecurity");
    assert(await page.locator("#accountSyncAuditList li").count() >= 1);
    assert.match(await page.locator("#accountSyncAuditList").textContent(), /Pending|Synced/);
    await page.click("#accountSignOutAll");
    assert.strictEqual(
      await page.locator("#accountDeviceSessionStatus").textContent(),
      "Confirm: this will sign out Handy on every other signed-in browser."
    );
    await page.click("#accountSignOutAll");
    await page.waitForFunction(() =>
      document.querySelector("#accountDeviceSessionStatus").textContent
        === "Other devices were marked for sign-out."
    );
    assert.strictEqual(
      await page.evaluate(() => window.__handySignOutScopes.at(-1)),
      "others",
      "Signing out other devices must revoke their Supabase sessions server-side."
    );
    await page.evaluate(() => {
      localStorage.setItem(
        "handy-sync-unlock-lock:test-user:password",
        JSON.stringify({ failures: 5, lockedUntil: Date.now() + 15 * 60 * 1000 })
      );
    });
    await page.fill("#accountEncryptionPassword", "wrong-password");
    await page.click("#accountUnlockEncryption");
    await page.waitForFunction(() =>
      document.querySelector("#accountSyncEncryptionStatus")
        .textContent.includes("Too many failed")
    );
    assert.match(await page.locator("#accountSyncEncryptionStatus").textContent(), /15 minutes|Try again/);
    assert.match(await page.locator("#accountSyncSettings").textContent(), /trips/i);
    assert.match(await page.locator("#accountSignedInView").textContent(), /saved on this device/);
    const cloudAttemptsBeforeRetry = await page.evaluate(() => {
      window.__handyCloudReadFailuresRemaining = 1;
      window.__handyCloudStateOverride = {
        state: { "handy-travel-kit": { trips: ["retry test cloud copy"] } }
      };
      return window.__handyCloudReadAttempts;
    });
    await page.click("#accountSyncSettings");
    await page.waitForFunction(() =>
      document.querySelector("#accountSyncSettings").textContent.includes("Retrying cloud check")
    );
    await page.waitForSelector("#accountSyncConflict:not([hidden])");
    assert.match(await page.locator("#accountCloudCopyCounts").textContent(), /Trips: 1/);
    assert.match(await page.locator("#accountCloudCopyTrips").textContent(), /retry test cloud copy/);
    assert.match(await page.locator("#accountCloudCopyUpdated").textContent(), /Time unavailable/);
    assert.strictEqual(
      await page.evaluate(() => window.__handyCloudReadAttempts),
      cloudAttemptsBeforeRetry + 2
    );
    assert.strictEqual(await page.locator("#accountSyncSettings").textContent(), "Sync settings & trips");
    await page.click("#accountCancelSync");
    await page.evaluate(() => { window.__handyCloudStateOverride = null; });
    await page.evaluate(() => { window.__handyCloudReadError = true; });
    await page.click("#accountSyncSettings");
    await page.waitForFunction(() =>
      document.querySelector("#accountSignedInStatus").textContent.includes("You are still signed in")
    );
    assert(await page.locator("#accountSignedInView").isVisible());
    const expectedCloudReadError = browserErrors.findIndex((error) =>
      error.includes("Could not read Handy cloud settings")
      && error.includes("mock cloud read failure")
    );
    assert.notStrictEqual(expectedCloudReadError, -1, "The mocked cloud read failure should be logged.");
    browserErrors.splice(expectedCloudReadError, 1);
    const expectedSyncRetryError = browserErrors.findIndex((error) =>
      error.includes("Could not sync Handy settings")
      && error.includes("mock cloud read failure")
    );
    assert.notStrictEqual(expectedSyncRetryError, -1, "The exhausted cloud retry should be logged.");
    browserErrors.splice(expectedSyncRetryError, 1);
    await page.evaluate(() => {
      window.__handyCloudReadError = false;
      window.__originalConflictTestState = window.readSettingsBackupData();
      window.localStorage.setItem("handy-travel-kit:account:test-user", JSON.stringify({
        activeId: "device-trip",
        trips: [{
          id: "device-trip",
          name: "Device trip",
          destination: "Osaka",
          homeCurrency: "USD",
          destinationCurrency: "JPY",
          timeZone: "Asia/Tokyo",
          startDate: "",
          endDate: "",
          qrNote: "",
          checklist: [],
          itinerary: [],
          budget: { limit: 0, currency: "USD", expenses: [] }
        }, {
          id: "tokyo-trip",
          name: "Tokyo stop",
          destination: "Tokyo",
          homeCurrency: "USD",
          destinationCurrency: "JPY",
          timeZone: "Asia/Tokyo",
          startDate: "",
          endDate: "",
          qrNote: "",
          checklist: [],
          itinerary: [],
          budget: { limit: 0, currency: "JPY", expenses: [] }
        }]
      }));
      window.localStorage.setItem("handy-theme", "light");
      window.localStorage.setItem("handy-favorite-tools", JSON.stringify([]));
      window.localStorage.removeItem("handy-timer-duration");
      const makeTrip = (id, name, destination) => ({
        id,
        name,
        destination,
        homeCurrency: "USD",
        destinationCurrency: "JPY",
        timeZone: "Asia/Tokyo",
        startDate: "",
        endDate: "",
        qrNote: "",
        checklist: [],
        itinerary: [],
        budget: { limit: 0, currency: "USD", expenses: [] }
      });
      window.__handyCloudStateOverride = {
        state: {
          "handy-travel-kit": {
            activeId: "device-trip",
            trips: [
              makeTrip("device-trip", "Device trip", "Kyoto"),
              makeTrip("tokyo-trip", "Tokyo stop", "Sapporo"),
              makeTrip("okinawa-trip", "Beach holiday", "Okinawa")
            ]
          },
          "handy-theme": "dark",
          "handy-favorite-tools": [document.querySelector(".tool-entry h3").textContent],
          "handy-timer-duration": { minutes: 15, seconds: 0 }
        },
        updated_at: "2026-11-30T12:00:00.000Z"
      };
    });
    await page.click("#accountSyncSettings");
    await page.waitForSelector("#accountSyncConflict:not([hidden])");
    assert.strictEqual(await page.locator("#accountCloudCopyCounts").textContent(), "Trips: 3 · Other settings: 3");
    assert.match(await page.locator("#accountDeviceCopyTrips").textContent(), /Device trip — Osaka/);
    assert.match(await page.locator("#accountDeviceCopyTrips").textContent(), /Tokyo stop — Tokyo/);
    assert.match(await page.locator("#accountCloudCopyTrips").textContent(), /Device trip — Kyoto/);
    assert.match(await page.locator("#accountCloudCopyTrips").textContent(), /Tokyo stop — Sapporo/);
    assert.match(await page.locator("#accountCloudCopyTrips").textContent(), /Beach holiday — Okinawa/);
    assert.match(await page.locator("#accountDeviceCopySettings").textContent(), /Theme — differs from cloud/);
    assert.match(await page.locator("#accountDeviceCopySettings").textContent(), /Favorite tools — differs from cloud/);
    assert.match(await page.locator("#accountCloudCopySettings").textContent(), /Theme — differs from this device/);
    assert.match(await page.locator("#accountCloudCopySettings").textContent(), /Timer — only in cloud/);
    const expectedCloudUpdatedAt = await page.evaluate(() =>
      new Date("2026-11-30T12:00:00.000Z").toLocaleString()
    );
    assert.match(
      await page.locator("#accountCloudCopyUpdated").textContent(),
      new RegExp(expectedCloudUpdatedAt.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    );
    assert.match(await page.locator("#accountDeviceCopyCounts").textContent(), /Trips: \d+ · Other settings: \d+/);
    assert.match(await page.locator("#accountDeviceCopySynced").textContent(), /Last successful sync:/);
    assert.match(await page.locator("#accountDeviceCopySynced").textContent(), /may have newer unsynced changes/);
    await page.waitForFunction(() =>
      document.querySelector("#accountSignedInStatus").textContent.includes("neither has changed yet")
    );
    assert.strictEqual(await page.evaluate(() => window.__handyAccountTestUpserts), 1);
    await page.click("#accountMergeTrips");
    await page.waitForSelector("#accountTripMergeReview:not([hidden])");
    assert.match(await page.locator("#accountTripMergeSummary").textContent(), /2 trips changed on both copies/);
    assert.strictEqual(await page.locator("#accountConfirmTripMerge").isDisabled(), true);
    await page.locator('input[name="account-trip-merge-0"][value="cloud"]').check();
    await page.locator('input[name="account-trip-merge-1"][value="device"]').check();
    assert.strictEqual(await page.locator("#accountConfirmTripMerge").isEnabled(), true);
    await page.evaluate(() => {
      const originalSetTimeout = window.setTimeout.bind(window);
      window.__handyTestOriginalSetTimeout = originalSetTimeout;
      window.setTimeout = (callback, delay, ...args) =>
        delay === 500 ? 0 : originalSetTimeout(callback, delay, ...args);
    });
    const mergeUpsertsBefore = await page.evaluate(() => window.__handyAccountTestUpserts);
    const deviceBackupDownloadPromise = page.waitForEvent("download");
    await page.click("#accountConfirmTripMerge");
    const deviceBackupDownload = await deviceBackupDownloadPromise;
    assert.match(
      deviceBackupDownload.suggestedFilename(),
      /^handy-device-copy-before-sync-\d{4}-\d{2}-\d{2}\.json$/
    );
    const deviceBackup = JSON.parse(
      await fs.promises.readFile(await deviceBackupDownload.path(), "utf8")
    );
    assert.strictEqual(deviceBackup.data["handy-theme"], "light");
    await page.waitForFunction((count) => window.__handyAccountTestUpserts === count + 1, mergeUpsertsBefore);
    const mergedCloudState = await page.evaluate(() => window.__handyLastAccountUpsert.state);
    assert.strictEqual(mergedCloudState["handy-theme"], "dark");
    assert.deepStrictEqual(
      mergedCloudState["handy-travel-kit"].trips.map((trip) => trip.destination),
      ["Kyoto", "Tokyo", "Okinawa"]
    );
    const mergedDeviceState = await page.evaluate(() => window.readSettingsBackupData());
    assert.strictEqual(mergedDeviceState["handy-theme"], "light");
    assert.deepStrictEqual(
      mergedDeviceState["handy-travel-kit"].trips.map((trip) => trip.destination),
      ["Kyoto", "Tokyo", "Okinawa"]
    );
    assert.match(await page.locator("#accountSignedInStatus").textContent(), /Trips merged/);
    await page.evaluate(() => {
      window.setTimeout = window.__handyTestOriginalSetTimeout;
      delete window.__handyTestOriginalSetTimeout;
      window.__handyCloudStateOverride = {
        state: window.__handyLastAccountUpsert.state,
        updated_at: "2026-11-30T12:01:00.000Z"
      };
    });
    await page.click("#accountSyncSettings");
    await page.waitForSelector("#accountSyncConflict:not([hidden])");
    await page.click("#accountMergeSettings");
    await page.waitForSelector("#accountSettingsMergeReview:not([hidden])");
    assert.strictEqual(await page.locator("#accountSettingsMergeGroups fieldset").count(), 2);
    assert.strictEqual(await page.locator("#accountConfirmSettingsMerge").isDisabled(), true);
    assert.match(await page.locator("#accountSettingsMergeSummary").textContent(), /Timer \(cloud\)/);
    const themeSettingChoices = page.locator("#accountSettingsMergeGroups fieldset").filter({ hasText: "Theme" });
    assert.match(await themeSettingChoices.locator("label").nth(0).textContent(), /Current value: light/);
    assert.match(await themeSettingChoices.locator("label").nth(1).textContent(), /Current value: dark/);
    const favoriteToolChoices = page.locator("#accountSettingsMergeGroups fieldset").filter({ hasText: "Favorite tools" });
    assert.match(await favoriteToolChoices.locator("label").nth(0).textContent(), /Current value: None/);
    assert.match(await favoriteToolChoices.locator("label").nth(1).textContent(), /Calculator/);
    const deviceOnlyCurrencySetting = await page.evaluate(
      () => window.readSettingsBackupData()["handy-currency-pair"]
    );
    assert(deviceOnlyCurrencySetting, "The device-only currency setting should exist before merging.");
    await page.locator("#accountSettingsMergeGroups fieldset").filter({ hasText: "Theme" })
      .locator('input[value="cloud"]').check();
    await page.locator("#accountSettingsMergeGroups fieldset").filter({ hasText: "Favorite tools" })
      .locator('input[value="device"]').check();
    assert.strictEqual(await page.locator("#accountConfirmSettingsMerge").isEnabled(), true);
    await page.evaluate(() => {
      const originalSetTimeout = window.setTimeout.bind(window);
      window.__handyTestOriginalSetTimeout = originalSetTimeout;
      window.setTimeout = (callback, delay, ...args) =>
        delay === 500 ? 0 : originalSetTimeout(callback, delay, ...args);
    });
    const settingsMergeUpsertsBefore = await page.evaluate(() => window.__handyAccountTestUpserts);
    const settingsBackupDownloadPromise = page.waitForEvent("download");
    await page.click("#accountConfirmSettingsMerge");
    const settingsBackupDownload = await settingsBackupDownloadPromise;
    assert.match(
      settingsBackupDownload.suggestedFilename(),
      /^handy-device-copy-before-sync-\d{4}-\d{2}-\d{2}\.json$/
    );
    const settingsBackup = JSON.parse(
      await fs.promises.readFile(await settingsBackupDownload.path(), "utf8")
    );
    assert.strictEqual(settingsBackup.data["handy-theme"], "light");
    await page.waitForFunction(
      (count) => window.__handyAccountTestUpserts === count + 1,
      settingsMergeUpsertsBefore
    );
    const selectivelyMergedCloudState = await page.evaluate(() => window.__handyLastAccountUpsert.state);
    const selectivelyMergedDeviceState = await page.evaluate(() => window.readSettingsBackupData());
    for (const mergedState of [selectivelyMergedCloudState, selectivelyMergedDeviceState]) {
      assert.strictEqual(mergedState["handy-theme"], "dark");
      assert.deepStrictEqual(mergedState["handy-favorite-tools"], []);
      assert.deepStrictEqual(mergedState["handy-timer-duration"], { minutes: 15, seconds: 0 });
      assert.deepStrictEqual(mergedState["handy-currency-pair"], deviceOnlyCurrencySetting);
      assert.deepStrictEqual(
        mergedState["handy-travel-kit"].trips.map((trip) => trip.destination),
        ["Kyoto", "Tokyo", "Okinawa"]
      );
    }
    assert.match(await page.locator("#accountSignedInStatus").textContent(), /Settings merged/);
    await page.evaluate(() => {
      window.setTimeout = window.__handyTestOriginalSetTimeout;
      delete window.__handyTestOriginalSetTimeout;
      const divergentCloudState = JSON.parse(JSON.stringify(window.__handyLastAccountUpsert.state));
      divergentCloudState["handy-theme"] = "light";
      divergentCloudState["handy-favorite-tools"] = ["QR Code Maker"];
      divergentCloudState["handy-travel-kit"].trips = divergentCloudState["handy-travel-kit"].trips
        .map((trip) => trip.id === "device-trip"
          ? { ...trip, destination: "Nara, Japan" }
          : trip.id === "tokyo-trip"
            ? { ...trip, destination: "Kobe, Japan" }
            : trip);
      window.__handyPreSyncCloudState = divergentCloudState;
      window.__handyCloudStateOverride = {
        state: divergentCloudState,
        updated_at: "2026-11-30T12:02:00.000Z"
      };
    });
    await page.click("#accountSyncSettings");
    await page.waitForSelector("#accountSyncConflict:not([hidden])");
    await page.click("#accountUploadLocal");
    await page.waitForFunction(() =>
      document.querySelector("#accountSignedInStatus").textContent.includes("Confirm:")
    );
    const stateBeforeDeviceSync = await page.evaluate(() => window.readSettingsBackupData());
    const expectedPartialDeviceState = JSON.parse(JSON.stringify(stateBeforeDeviceSync));
    expectedPartialDeviceState["handy-timer-duration"] = { minutes: 20, seconds: 0 };
    const cloudBackupDownloadPromise = page.waitForEvent("download");
    await page.click("#accountUploadLocal");
    const cloudBackupDownload = await cloudBackupDownloadPromise;
    assert.match(
      cloudBackupDownload.suggestedFilename(),
      /^handy-cloud-copy-before-sync-\d{4}-\d{2}-\d{2}\.json$/
    );
    const cloudBackupPath = await cloudBackupDownload.path();
    const cloudBackup = JSON.parse(await fs.promises.readFile(cloudBackupPath, "utf8"));
    assert.strictEqual(cloudBackup.format, "handy-settings-backup");
    assert.strictEqual(cloudBackup.version, 1);
    assert.strictEqual(cloudBackup.data["handy-theme"], "light");
    assert.deepStrictEqual(
      cloudBackup.data["handy-travel-kit"].trips.map((trip) => trip.name),
      ["Device trip", "Tokyo stop", "Beach holiday"]
    );
    await page.waitForFunction(() => window.__handyAccountTestUpserts === 4);
    await page.waitForFunction(() =>
      document.querySelector("#accountSignedInStatus").textContent.includes(
        "Device copy synced. Cloud backup downloaded:"
      )
    );
    assert(await page.locator("#accountSyncConflict").isHidden());
    assert(await page.locator("#accountSyncReceipt").isVisible());
    assert.match(await page.locator("#accountSyncReceiptSummary").textContent(), /Use this device/);
    assert.match(await page.locator("#accountSyncCloudChanges").textContent(), /Settings changed: Theme/);
    assert.match(await page.locator("#accountSyncUndoStatus").textContent(), /Undo is available for seven days/);
    assert(await page.locator("#accountUndoLastSync").isEnabled());
    await page.evaluate(() => {
      localStorage.setItem("handy-timer-duration", JSON.stringify({ minutes: 20, seconds: 0 }));
      const newerCloudState = JSON.parse(JSON.stringify(window.__handyCloudStateOverride.state));
      newerCloudState["handy-favorite-tools"] = ["Calculator"];
      newerCloudState["handy-travel-kit"].trips = newerCloudState["handy-travel-kit"].trips
        .map((trip) => trip.id === "device-trip"
          ? { ...trip, destination: "Sendai, Japan" }
          : trip);
      window.__handyCloudStateOverride = {
        state: newerCloudState,
        updated_at: "2026-11-30T12:03:00.000Z"
      };
      const originalSetTimeout = window.setTimeout.bind(window);
      window.__handyTestOriginalSetTimeout = originalSetTimeout;
      window.setTimeout = (callback, delay, ...args) =>
        delay === 500 ? originalSetTimeout(() => {}, 60000) : originalSetTimeout(callback, delay, ...args);
    });
    const upsertsBeforeSyncUndo = await page.evaluate(() => window.__handyAccountTestUpserts);
    await page.click("#accountUndoLastSync");
    await page.waitForSelector("#accountPartialUndoReview:not([hidden])");
    assert.match(await page.locator("#accountPartialUndoSummary").textContent(), /can be restored/);
    assert.match(await page.locator("#accountPartialCloudRestore").textContent(), /Will restore: Theme/);
    assert.match(
      await page.locator("#accountPartialCloudKeep").textContent(),
      /Will keep: Favorite tools changed after sync/
    );
    assert.match(
      await page.locator("#accountPartialCloudRestore").textContent(),
      /Will restore: Trip restored: Tokyo stop — Kobe, Japan/
    );
    assert.match(
      await page.locator("#accountPartialCloudKeep").textContent(),
      /Will keep: Device trip — Sendai, Japan changed after sync/
    );
    assert(await page.locator("#accountConfirmPartialUndo").isEnabled());
    const partialDeviceBackupPromise = page.waitForEvent(
      "download",
      (download) => download.suggestedFilename().startsWith("handy-device-before-partial-undo-")
    );
    const partialCloudBackupPromise = page.waitForEvent(
      "download",
      (download) => download.suggestedFilename().startsWith("handy-cloud-before-partial-undo-")
    );
    await page.click("#accountConfirmPartialUndo");
    const [partialDeviceBackupDownload, partialCloudBackupDownload] = await Promise.all([
      partialDeviceBackupPromise,
      partialCloudBackupPromise
    ]);
    assert.match(
      partialDeviceBackupDownload.suggestedFilename(),
      /^handy-device-before-partial-undo-copy-before-sync-\d{4}-\d{2}-\d{2}\.json$/
    );
    assert.match(
      partialCloudBackupDownload.suggestedFilename(),
      /^handy-cloud-before-partial-undo-copy-before-sync-\d{4}-\d{2}-\d{2}\.json$/
    );
    const partialDeviceBackup = JSON.parse(
      await fs.promises.readFile(await partialDeviceBackupDownload.path(), "utf8")
    );
    const partialCloudBackup = JSON.parse(
      await fs.promises.readFile(await partialCloudBackupDownload.path(), "utf8")
    );
    assert.strictEqual(partialDeviceBackup.data["handy-timer-duration"].minutes, 20);
    assert.deepStrictEqual(partialCloudBackup.data["handy-favorite-tools"], ["Calculator"]);
    assert.strictEqual(
      partialCloudBackup.data["handy-travel-kit"].trips
        .find((trip) => trip.id === "device-trip").destination,
      "Sendai, Japan"
    );
    await page.waitForFunction(
      (count) => window.__handyAccountTestUpserts === count + 1,
      upsertsBeforeSyncUndo
    );
    const partiallyUndoneState = await page.evaluate(() => window.readSettingsBackupData());
    const partiallyUndoneCloudState = await page.evaluate(() => window.__handyCloudStateOverride.state);
    assert.deepStrictEqual(partiallyUndoneState, expectedPartialDeviceState);
    assert.strictEqual(partiallyUndoneCloudState["handy-theme"], "light");
    assert.deepStrictEqual(partiallyUndoneCloudState["handy-favorite-tools"], ["Calculator"]);
    const partiallyUndoneTrips = partiallyUndoneCloudState["handy-travel-kit"].trips;
    assert.strictEqual(
      partiallyUndoneTrips.find((trip) => trip.id === "device-trip").destination,
      "Sendai, Japan"
    );
    assert.strictEqual(
      partiallyUndoneTrips.find((trip) => trip.id === "tokyo-trip").destination,
      "Kobe, Japan"
    );
    assert.match(await page.locator("#accountSignedInStatus").textContent(), /Safe parts of the sync were undone/);
    assert.match(await page.locator("#accountSyncUndoStatus").textContent(), /Favorite tools changed after sync/);
    assert(await page.locator("#accountSyncReceipt").isVisible());
    assert(await page.locator("#accountUndoLastSync").isHidden());
    await page.evaluate(() => {
      window.setTimeout = window.__handyTestOriginalSetTimeout;
      delete window.__handyTestOriginalSetTimeout;
    });
    await page.evaluate(() => {
      window.restoreSettingsBackupData(window.__originalConflictTestState);
      delete window.__originalConflictTestState;
      window.__handyCloudStateOverride = null;
    });
    await page.click("#accountSyncSettings");
    await page.waitForFunction(() => window.__handyAccountTestUpserts === 6);
    await page.evaluate(() => {
      window.__handyCloudStateOverride = { state: { "handy-travel-kit": { trips: ["new cloud copy"] } } };
    });
    await page.click("#accountSyncSettings");
    await page.waitForSelector("#accountSyncConflict:not([hidden])");
    assert.match(await page.locator("#accountCloudCopyUpdated").textContent(), /Time unavailable/);
    await page.click("#accountCancelSync");
    await page.waitForFunction(() =>
      document.querySelector("#accountSignedInStatus").textContent === "Sync cancelled. Neither copy was changed."
    );
    assert.strictEqual(await page.evaluate(() => window.__handyAccountTestUpserts), 6);
    await page.evaluate(() => { window.__handyCloudStateOverride = null; });
    const raceTestState = await page.evaluate(() => {
      const local = window.readSettingsBackupData();
      const duration = local["handy-timer-duration"] || { minutes: 25, seconds: 0 };
      const makeState = (minutes) => window.validateSettingsBackupData({
        ...local,
        "handy-timer-duration": { ...duration, minutes }
      });
      const baseMinutes = duration.minutes;
      window.__handyCloudStateOverride = {
        state: makeState(baseMinutes + 1),
        updated_at: "2026-11-30T12:04:00.000Z",
        revision: "00000000-0000-4000-8000-000000000002"
      };
      window.__handyCloudRaceBeforeUpdate = {
        state: makeState(baseMinutes + 2),
        updated_at: "2026-11-30T12:05:00.000Z",
        revision: "00000000-0000-4000-8000-000000000003"
      };
      return { localMinutes: baseMinutes, newerCloudMinutes: baseMinutes + 2 };
    });
    await page.click("#accountSyncSettings");
    await page.waitForSelector("#accountSyncConflict:not([hidden])");
    await page.click("#accountUploadLocal");
    await page.waitForFunction(() =>
      document.querySelector("#accountSignedInStatus").textContent.includes("Confirm:")
    );
    const raceBackupPromise = page.waitForEvent("download");
    await page.click("#accountUploadLocal");
    await raceBackupPromise;
    await page.waitForFunction(() =>
      document.querySelector("#accountSignedInStatus").textContent.includes("comparison has been refreshed")
    );
    assert.strictEqual(
      await page.locator("#accountCloudCopySettings").evaluate((element) =>
        element.textContent.includes("Timer — differs from this device")
      ),
      true
    );
    assert.strictEqual(
      await page.evaluate(() => window.__handyCloudStateOverride.state["handy-timer-duration"].minutes),
      raceTestState.newerCloudMinutes,
      "A cloud change made after conflict review must not be overwritten."
    );
    assert.strictEqual(
      await page.evaluate(() => window.readSettingsBackupData()["handy-timer-duration"].minutes),
      raceTestState.localMinutes,
      "A failed conditional write must leave this device unchanged."
    );
    assert.match(await page.locator("#accountSyncAuditList").textContent(), /Conflict/);
    assert.strictEqual(await page.evaluate(() => window.__handyAccountTestUpserts), 6);
    await page.click("#accountCancelSync");
    await page.waitForFunction(() =>
      document.querySelector("#accountSignedInStatus").textContent === "Sync cancelled. Neither copy was changed."
    );
    await page.evaluate((baseMinutes) => {
      const local = window.readSettingsBackupData();
      const duration = local["handy-timer-duration"] || { minutes: 25, seconds: 0 };
      const makeState = (minutes) => window.validateSettingsBackupData({
        ...local,
        "handy-timer-duration": { ...duration, minutes }
      });
      window.__handyCloudStateOverride = {
        state: makeState(baseMinutes + 3),
        updated_at: "2026-11-30T12:06:00.000Z",
        revision: "00000000-0000-4000-8000-000000000004"
      };
    }, raceTestState.localMinutes);
    await page.click("#accountSyncSettings");
    await page.waitForSelector("#accountSyncConflict:not([hidden])");
    await page.click("#accountRestoreCloud");
    await page.waitForFunction(() =>
      document.querySelector("#accountSignedInStatus").textContent.includes("Confirm:")
    );
    await page.evaluate((baseMinutes) => {
      const local = window.readSettingsBackupData();
      const duration = local["handy-timer-duration"] || { minutes: 25, seconds: 0 };
      const state = window.validateSettingsBackupData({
        ...local,
        "handy-timer-duration": { ...duration, minutes: baseMinutes + 4 }
      });
      window.__handyCloudStateOverride = {
        state,
        updated_at: "2026-11-30T12:07:00.000Z",
        revision: "00000000-0000-4000-8000-000000000005"
      };
    }, raceTestState.localMinutes);
    await page.click("#accountRestoreCloud");
    await page.waitForFunction(() =>
      document.querySelector("#accountSignedInStatus").textContent.includes("comparison has been refreshed")
    );
    assert.strictEqual(
      await page.evaluate(() => window.readSettingsBackupData()["handy-timer-duration"].minutes),
      raceTestState.localMinutes,
      "Use cloud copy must not restore a version that changed after review."
    );
    assert.strictEqual(
      await page.evaluate(() => window.__handyCloudStateOverride.state["handy-timer-duration"].minutes),
      raceTestState.localMinutes + 4
    );
    assert.strictEqual(await page.evaluate(() => window.__handyAccountTestUpserts), 6);
    await page.click("#accountCancelSync");
    await page.waitForFunction(() =>
      document.querySelector("#accountSignedInStatus").textContent === "Sync cancelled. Neither copy was changed."
    );
    await page.evaluate(() => { window.__handyCloudStateOverride = null; });
    await page.click("#accountSignOut");
    await page.waitForFunction(() =>
      document.querySelector("#accountAuthStatus").textContent === "Signed out."
    );
    assert(await page.locator("#accountAuthView").isVisible());
    assert.strictEqual(await page.locator("#accountButton").textContent(), "A");
    assert.strictEqual(await page.locator("#accountTitle").textContent(), "Sign in");
    assert(!(await page.locator("#accountConfirmPasswordField").isVisible()));
    await page.fill("#accountEmail", "test@example.com");
    await page.fill("#accountPassword", "correct-horse-123");
    await page.evaluate(() => { window.__handyRevisionColumnAvailable = false; });
    await page.click("#accountSubmit");
    await page.waitForSelector("#accountSignedInView:not([hidden])");
    await page.waitForFunction(() => window.__handyAccountTestUpserts === 7);
    await page.evaluate(() => { window.__handyRevisionColumnAvailable = true; });
    assert.strictEqual(await page.evaluate(() => window.__handyAccountPasswordSignInCalls), 1);
    assert.strictEqual(
      await page.evaluate(() => window.__handyAccountPasswordSignInOptions.captchaToken),
      "test-turnstile-token"
    );
    assert.doesNotMatch(await page.locator("#accountLastSynced").textContent(), /Not yet/);
    await page.click("#accountSignOut");
    await page.waitForFunction(() =>
      document.querySelector("#accountAuthStatus").textContent === "Signed out."
    );
    await page.click("#accountForgotPassword");
    assert.strictEqual(await page.locator("#accountTitle").textContent(), "Reset your password");
    await page.click("#accountSubmit");
    await page.waitForFunction(() => window.__handyAccountResetCalls.length === 1);
    assert.match(
      await page.locator("#accountAuthStatus").textContent(),
      /password-reset link will be sent/
    );
    assert.strictEqual(
      await page.evaluate(() => window.__handyAccountResetCalls[0].options.redirectTo),
      "http://127.0.0.1:4174"
    );
    assert.strictEqual(
      await page.evaluate(() => window.__handyAccountResetCalls[0].options.captchaToken),
      "test-turnstile-token"
    );
    await page.click("#accountBackToSignIn");
    await page.evaluate(() => {
      window.__handyAccountEmailError = { message: "email rate limit exceeded" };
    });
    await page.click("#accountMagicLink");
    await page.waitForFunction(() =>
      document.querySelector("#accountAuthStatus").textContent.includes("temporarily limiting email delivery")
    );
    const expectedEmailRateLimitError = browserErrors.findIndex((error) =>
      error.includes("Could not send Handy sign-in link")
      && error.includes("email rate limit exceeded")
    );
    assert.notStrictEqual(expectedEmailRateLimitError, -1, "The mocked email rate limit should be logged.");
    browserErrors.splice(expectedEmailRateLimitError, 1);
    await page.evaluate(() => { window.__handyAccountEmailError = null; });
    await page.click("#accountMagicLink");
    await page.waitForFunction(() => window.__handyAccountMagicLinkCalls === 2);
    await page.waitForFunction(() =>
      document.querySelector("#accountAuthStatus").textContent.includes("Sign-in link sent")
    );
    assert.match(await page.locator("#accountAuthStatus").textContent(), /Sign-in link sent/);
    assert.strictEqual(
      await page.evaluate(() => window.__handyAccountMagicLinkOptions.captchaToken),
      "test-turnstile-token"
    );
    await page.evaluate(() => {
      const session = { user: { id: "test-user", email: "test@example.com" } };
      window.__handyAccountSession = session;
      window.__handyAccountAuthStateChange("PASSWORD_RECOVERY", session);
    });
    assert(await page.locator("#accountRecoveryView").isVisible());
    assert.strictEqual(await page.locator("#accountNewPassword").getAttribute("minlength"), "12");
    await page.fill("#accountNewPassword", "new-password-123");
    await page.fill("#accountNewPasswordConfirm", "new-password-123");
    await page.click("#accountRecoverySubmit");
    await page.waitForFunction(() => window.__handyAccountUpdatedPassword === "new-password-123");
    await page.waitForFunction(() =>
      document.querySelector("#accountSignedInStatus").textContent === "Password updated."
    );
    await page.locator("#accountModal .modal-close").click();
    await page.evaluate(() => { window.__handyProfilePremium = true; });
    let releaseBillingStatus;
    const billingStatusGate = new Promise((resolve) => {
      releaseBillingStatus = resolve;
    });
    const delayBillingStatus = async (route) => {
      await billingStatusGate;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ available: false })
      });
    };
    await page.route("**/api/billing/gumroad-status", delayBillingStatus);
    const pendingBillingStatusRequest = page.waitForRequest((request) =>
      request.url().includes("/api/billing/gumroad-status")
    );
    await page.click("#accountButton");
    await pendingBillingStatusRequest;
    assert(
      await page.locator("#accountSignedInView").isVisible(),
      "A signed-in account should be shown while remote membership status is loading."
    );
    releaseBillingStatus();
    await page.unroute("**/api/billing/gumroad-status", delayBillingStatus);
    await page.waitForFunction(() => window.isHandyPremium());
    await page.waitForFunction(() =>
      document.querySelector("#accountProStatusText").textContent.includes("Yearly Premium is active")
    );
    assert.strictEqual(await page.locator("#accountPlanBadge").textContent(), "PREMIUM");
    assert(await page.locator("#accountRefreshSubscription").isVisible());
    assert(await page.locator("#accountRefreshSubscription").isEnabled());
    assert.match(
      await page.locator("#accountProLastVerified").textContent(),
      /Last successfully verified:/
    );
    await page.waitForFunction(() => window.__handyAccountTestUpserts === 8);
    await page.locator("#accountModal .modal-close").click();
    const premiumSyncCount = await page.evaluate(() => window.__handyAccountTestUpserts);
    await page.evaluate(() => window.dispatchEvent(new Event("handy:travel-kit-changed")));
    await page.waitForFunction((count) => window.__handyAccountTestUpserts === count + 1, premiumSyncCount);
    assert.strictEqual(
      await page.locator("#travelKitCloudStatus").textContent(),
      "Synced — trip changes are backed up to your Handy account."
    );
    await page.evaluate(() => {
      window.__handyCloudStateOverride = {
        state: { "handy-travel-kit": { trips: ["changed on another device"] } }
      };
      window.dispatchEvent(new Event("handy:travel-kit-changed"));
    });
    await page.waitForFunction(() =>
      document.querySelector("#travelKitCloudStatus").textContent.includes("cloud copy changed elsewhere")
    );
    assert.strictEqual(
      await page.evaluate(() => window.__handyAccountTestUpserts),
      premiumSyncCount + 1
    );
    await page.click("#accountButton");
    await page.waitForSelector("#accountSyncConflict:not([hidden])");
    await page.click("#accountCancelSync");
    assert.strictEqual(
      await page.evaluate(() => window.__handyAccountTestUpserts),
      premiumSyncCount + 1
    );
    await page.evaluate(() => {
      window.__handyCloudStateOverride = null;
      const state = window.readSettingsBackupData();
      window.__handyHistoryRows = [{
        id: "history-1",
        state: { ...state, "handy-theme": "dark" },
        created_at: "2026-11-27T12:00:00.000Z"
      }];
    });
    await page.click("#accountTabHistory");
    await page.click("#accountLoadHistory");
    await page.waitForFunction(() =>
      document.querySelector("#accountHistoryStatus").textContent.includes("1 previous cloud version")
    );
    assert.match(await page.locator("#accountHistoryList").textContent(), /saved trip/);
    const historyUpsertsBeforePreview = await page.evaluate(() => window.__handyAccountTestUpserts);
    await page.locator("#accountHistoryList button").click();
    assert(await page.locator("#accountHistoryPreview").isVisible());
    assert.match(await page.locator("#accountHistoryPreviewTrips").textContent(), /Paris visit/);
    assert.match(await page.locator("#accountHistoryPreviewSettings").textContent(), /Theme/);
    assert.strictEqual(
      await page.evaluate(() => window.__handyAccountTestUpserts),
      historyUpsertsBeforePreview
    );
    await page.click("#accountCancelHistoryRestore");
    assert(await page.locator("#accountHistoryPreview").isHidden());
    assert.strictEqual(
      await page.evaluate(() => window.__handyAccountTestUpserts),
      historyUpsertsBeforePreview
    );
    await page.click("#accountTabSecurity");
    await page.click("#accountMfaEnroll");
    await page.waitForSelector("#accountMfaEnrollment:not([hidden])");
    assert.match(await page.locator("#accountMfaQrCode").getAttribute("src"), /^data:image\//);
    assert.strictEqual(await page.locator("#accountMfaSecret").textContent(), "TEST-SECRET");
    await page.fill("#accountMfaEnrollmentCode", "123456");
    await page.click("#accountMfaVerifyEnrollment");
    await page.waitForFunction(() =>
      document.querySelector("#accountMfaStatus").textContent === "Authenticator verified and enabled."
    );
    assert.strictEqual(
      await page.evaluate(() => window.__handyMfaEnrollCalls),
      1,
      "Authenticator setup should create one TOTP factor."
    );
    await page.click("#accountSignOut");
    await page.waitForFunction(() =>
      document.querySelector("#accountAuthStatus").textContent === "Signed out."
    );
    await page.fill("#accountEmail", "test@example.com");
    await page.fill("#accountPassword", "correct-horse-123");
    await page.click("#accountSubmit");
    await page.waitForSelector("#accountMfaChallengeView:not([hidden])");
    assert(await page.locator("#accountSignedInView").isHidden());
    await page.fill("#accountMfaChallengeCode", "000000");
    await page.click("#accountMfaChallengeForm button[type='submit']");
    await page.waitForFunction(() =>
      document.querySelector("#accountMfaChallengeStatus").textContent
        .includes("Verification failed")
    );
    assert(await page.locator("#accountMfaChallengeView").isVisible());
    await page.fill("#accountMfaChallengeCode", "123456");
    await page.click("#accountMfaChallengeForm button[type='submit']");
    await page.waitForSelector("#accountSignedInView:not([hidden])");
    assert.strictEqual(
      await page.evaluate(() => window.__handyMfaAal),
      "aal2",
      "A verified TOTP challenge should raise the session to AAL2."
    );
    assert.strictEqual(
      await page.evaluate(() => window.__handyMfaChallengeCalls.length),
      3,
      "Enrollment, invalid-code rejection, and sign-in should exercise TOTP verification."
    );
    await page.click("#accountTabHistory");
    await page.click("#accountLoadHistory");
    await page.waitForFunction(() =>
      document.querySelector("#accountHistoryStatus").textContent.includes("1 previous cloud version")
    );
    await page.locator("#accountHistoryList button").click();
    const historyRestoreNavigation = page.waitForNavigation({ waitUntil: "load" });
    await page.click("#accountConfirmHistoryRestore");
    await page.waitForFunction(() =>
      document.querySelector("#accountHistoryStatus").textContent.includes("Confirm restore")
    );
    await page.click("#accountConfirmHistoryRestore");
    await page.waitForFunction(() =>
      document.querySelector("#accountHistoryStatus").textContent.includes("Cloud backup restored")
    );
    assert.strictEqual(
      await page.evaluate(() => window.__handyLastAccountUpsert.state["handy-theme"]),
      "dark"
    );
    await historyRestoreNavigation;
    assert.strictEqual(await page.evaluate(() => localStorage.getItem("handy-theme")), "dark");
    assert.deepStrictEqual(exportedBackup.data["handy-favorite-tools"], ["Calculator"]);
    assert.deepStrictEqual(exportedBackup.data["handy-timer-duration"], { minutes: 0, seconds: 0 });
    assert.deepStrictEqual(exportedBackup.data["handy-world-clock-meeting"], {
      start: "08:30",
      end: "16:30",
      duration: 45
    });
    assert.deepStrictEqual(exportedBackup.data["handy-travel-kit"], {
      activeId: "trip-paris",
      trips: [
        {
          id: "trip-paris",
          name: "Paris visit",
          destination: "Paris, France",
          homeCurrency: "USD",
          destinationCurrency: "EUR",
          timeZone: "Europe/Paris",
          startDate: "",
          endDate: "",
          qrNote: "https://example.test/itinerary",
          checklist: [
            { id: "passport", text: "Passport", done: true }
          ],
          itinerary: [
            {
              id: "flight-paris",
              title: "Flight to Paris",
              dateTime: "2026-12-10T09:30",
              location: "Charles de Gaulle",
              notes: "Terminal 2E"
            }
          ],
          budget: {
            limit: 1500,
            currency: "EUR",
            travelers: 1,
            travelerNames: [],
            categoryLimits: {},
            expenses: [
              { id: "hotel-paris", title: "Hotel", date: "", amount: 500, actualEntered: true, estimatedAmount: 500, participants: [0], paidBy: null, category: "lodging" }
            ],
            settledTransfers: []
          }
        },
        {
          id: "trip-tokyo",
          name: "Tokyo stop",
          destination: "Tokyo, Japan",
          homeCurrency: "USD",
          destinationCurrency: "JPY",
          timeZone: "Asia/Tokyo",
          startDate: "",
          endDate: "",
          qrNote: "",
          checklist: [],
          itinerary: [],
          budget: { limit: 0, currency: "JPY", travelers: 1, travelerNames: [], categoryLimits: {}, expenses: [], settledTransfers: [] }
        }
      ]
    });
    assert.strictEqual(exportedBackup.data["handy-currency-live-rates"].rates.EUR, 0.9);
    assert(!Object.hasOwn(exportedBackup.data, "handy-calculator-history"));
    assert(!Object.hasOwn(exportedBackup.data, "handy-qr-settings"));

    await page.evaluate(() => window.navigateHandyPage ? window.navigateHandyPage("savedTools") : null);
    if (!(await page.locator(".backup-settings").getAttribute("open"))) {
      await page.locator(".backup-settings summary").click();
    }
    await page.locator("#settingsBackupFile").setInputFiles({
      name: "invalid-backup.json",
      mimeType: "application/json",
      buffer: Buffer.from("{invalid")
    });
    await page.getByText("Backup file is not valid JSON.").waitFor();
    assert.deepStrictEqual(await page.evaluate(() => JSON.parse(localStorage.getItem("handy-favorite-tools"))), ["Calculator"]);
    await page.evaluate(() => localStorage.setItem("handy-theme", "light"));

    exportedBackup.data["handy-favorite-tools"] = ["QR Code Maker"];
    exportedBackup.data["handy-theme"] = "dark";
    exportedBackup.data["handy-currency-pair"] = { from: "EUR", to: "USD", amount: "25" };
    exportedBackup.data["handy-travel-kit"].trips[1].destination = "Seoul, South Korea";
    await page.locator("#settingsBackupFile").setInputFiles({
      name: "handy-settings.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(exportedBackup))
    });
    await page.locator("#backupPreview").waitFor({ state: "visible" });
    assert.strictEqual(await page.locator("#backupPreviewFavorites").textContent(), "1");
    assert.strictEqual(
      await page.locator("#confirmBackupRestore").isEnabled(),
      true,
      await page.locator("#backupChangeSummary").textContent()
    );
    assert.match(
      await page.locator("#backupChangeSummary").textContent(),
      /change \d+ setting groups, update 1 trip/
    );
    const backupChangeListText = await page.locator("#backupChangeList").textContent();
    assert.match(backupChangeListText, /Change setting: Theme/);
    assert.match(backupChangeListText, /Current: light[\s\S]*Backup: dark/);
    assert.match(backupChangeListText, /Change setting: Currency converter/);
    assert.match(backupChangeListText, /Update trip: Tokyo stop — Seoul, South Korea/);
    assert.match(
      backupChangeListText,
      /Current: Tokyo stop — Tokyo, Japan[\s\S]*Backup: Tokyo stop — Seoul, South Korea/
    );
    assert.strictEqual(await page.locator("#selectAllBackupChanges").isChecked(), true);
    const currencyChange = page.locator("#backupChangeList li")
      .filter({ hasText: "Change setting: Currency converter" });
    const tokyoTripChange = page.locator("#backupChangeList li")
      .filter({ hasText: "Update trip: Tokyo stop — Seoul, South Korea" });
    await currencyChange.locator('input[type="checkbox"]').uncheck();
    await tokyoTripChange.locator('input[type="checkbox"]').uncheck();
    assert.strictEqual(await page.locator("#selectAllBackupChanges").isChecked(), false);
    assert.match(await page.locator("#backupChangeSummary").textContent(), /changes selected/);
    assert.strictEqual(
      await page.locator("#confirmBackupRestore").isEnabled(),
      true,
      await page.locator("#backupChangeSummary").textContent()
    );
    const stateBeforeRestore = await page.evaluate(() => window.readSettingsBackupData());
    let restoreConfirmation = "";
    page.once("dialog", async (dialog) => {
      restoreConfirmation = dialog.message();
      await dialog.accept();
    });
    const safetyBackupDownloadPromise = page.waitForEvent("download");
    const restoreNavigationPromise = page.waitForNavigation({ waitUntil: "load" });
    await page.locator("#confirmBackupRestore").click();
    await restoreNavigationPromise;
    const safetyBackupDownload = await safetyBackupDownloadPromise;
    assert.match(
      safetyBackupDownload.suggestedFilename(),
      /^handy-safety-before-restore-\d{4}-\d{2}-\d{2}\.json$/
    );
    const safetyBackup = JSON.parse(
      await fs.promises.readFile(await safetyBackupDownload.path(), "utf8")
    );
    assert.strictEqual(safetyBackup.format, "handy-settings-backup");
    assert.strictEqual(safetyBackup.version, 1);
    assert.deepStrictEqual(safetyBackup.data, stateBeforeRestore);
    assert.match(restoreConfirmation, /Unselected settings and trips will remain unchanged/);
    const restoredBackupState = await page.evaluate(() => ({
      favorites: JSON.parse(localStorage.getItem("handy-favorite-tools")),
      theme: localStorage.getItem("handy-theme"),
      currencyPair: JSON.parse(localStorage.getItem("handy-currency-pair")),
      meetingPreferences: JSON.parse(localStorage.getItem("handy-world-clock-meeting")),
      travelKit: JSON.parse(localStorage.getItem("handy-travel-kit")),
      history: JSON.parse(localStorage.getItem("handy-calculator-history")),
      qrSettings: JSON.parse(localStorage.getItem("handy-qr-settings"))
    }));
    assert.deepStrictEqual(restoredBackupState.favorites, ["QR Code Generator"]);
    assert.strictEqual(restoredBackupState.theme, "dark");
    assert.deepStrictEqual(restoredBackupState.currencyPair, stateBeforeRestore["handy-currency-pair"]);
    assert.deepStrictEqual(restoredBackupState.meetingPreferences, {
      start: "08:30",
      end: "16:30",
      duration: 45
    });
    assert.deepStrictEqual(restoredBackupState.travelKit, {
      activeId: "trip-paris",
      trips: [
        {
          id: "trip-paris",
          name: "Paris visit",
          destination: "Paris, France",
          homeCurrency: "USD",
          destinationCurrency: "EUR",
          timeZone: "Europe/Paris",
          startDate: "",
          endDate: "",
          qrNote: "https://example.test/itinerary",
          checklist: [
            { id: "passport", text: "Passport", done: true }
          ],
          itinerary: [
            {
              id: "flight-paris",
              title: "Flight to Paris",
              dateTime: "2026-12-10T09:30",
              location: "Charles de Gaulle",
              notes: "Terminal 2E"
            }
          ],
          budget: {
            limit: 1500,
            currency: "EUR",
            travelers: 1,
            travelerNames: [],
            categoryLimits: {},
            expenses: [
              { id: "hotel-paris", title: "Hotel", date: "", amount: 500, actualEntered: true, estimatedAmount: 500, participants: [0], paidBy: null, category: "lodging" }
            ],
            settledTransfers: []
          }
        },
        {
          id: "trip-tokyo",
          name: "Tokyo stop",
          destination: "Tokyo, Japan",
          homeCurrency: "USD",
          destinationCurrency: "JPY",
          timeZone: "Asia/Tokyo",
          startDate: "",
          endDate: "",
          qrNote: "",
          checklist: [],
          itinerary: [],
          budget: { limit: 0, currency: "JPY", travelers: 1, travelerNames: [], categoryLimits: {}, expenses: [], settledTransfers: [] }
        }
      ]
    });
    assert.deepStrictEqual(restoredBackupState.history, ["private calculation"]);
    assert.deepStrictEqual(restoredBackupState.qrSettings, { text: "private QR text" });
    const stateAfterRestore = await page.evaluate(() => window.readSettingsBackupData());
    assert.strictEqual(await page.locator("#backupUndoPanel").isVisible(), true);
    assert.match(await page.locator("#backupUndoStatus").textContent(), /available until/);
    let undoConfirmation = "";
    page.once("dialog", async (dialog) => {
      undoConfirmation = dialog.message();
      await dialog.accept();
    });
    const undoSafetyBackupDownloadPromise = page.waitForEvent("download");
    const undoNavigationPromise = page.waitForNavigation({ waitUntil: "load" });
    await page.locator("#undoBackupRestore").click();
    await undoNavigationPromise;
    const undoSafetyBackupDownload = await undoSafetyBackupDownloadPromise;
    assert.match(
      undoSafetyBackupDownload.suggestedFilename(),
      /^handy-safety-before-undo-\d{4}-\d{2}-\d{2}\.json$/
    );
    const undoSafetyBackup = JSON.parse(
      await fs.promises.readFile(await undoSafetyBackupDownload.path(), "utf8")
    );
    assert.deepStrictEqual(undoSafetyBackup.data, stateAfterRestore);
    assert.match(undoConfirmation, /pre-restore state/);
    assert.deepStrictEqual(
      await page.evaluate(() => window.readSettingsBackupData()),
      stateBeforeRestore
    );
    assert.strictEqual(await page.locator("#backupUndoPanel").isVisible(), false);
    await page.evaluate(() => window.navigateHandyPage ? window.navigateHandyPage("tools") : null);
    await page.goto("http://127.0.0.1:4174/?tool=timer", { waitUntil: "networkidle" });
    assert.strictEqual(await page.locator("#timerMinutes").inputValue(), "0");
    assert.strictEqual(await page.locator("#timerSeconds").inputValue(), "0");

    // --- Premium tier tests ---
    await page.evaluate(() => {
      return new Promise((resolve) => {
        const s = document.createElement("script");
        s.src = "account.js?v=test";
        s.onload = resolve;
        document.head.appendChild(s);
      });
    });
    assert.strictEqual(await page.evaluate(() => window.isHandyPremium()), false, "Free user is not premium");
    assert.strictEqual(await page.locator("#accountProTitle").textContent(), "Handy Premium");
    assert.match(await page.locator(".account-plan-benefits").textContent(), /Up to 50 saved trips/);
    assert.match(await page.locator(".account-plan-benefits").textContent(), /Automatic cloud backup/);
    assert.strictEqual(
      await page.evaluate(() => typeof window.__handySetPremiumForTesting),
      "undefined",
      "Production code must not expose a helper that can grant Premium locally"
    );
    assert(await page.locator("#accountUpgradeYearly").count() === 0);
    assert(await page.locator("#accountUpgradeLifetime").count() === 0);
    assert(await page.locator("#accountProUpgradeSection button").isDisabled());

    const revokedSessionPage = await context.newPage();
    await revokedSessionPage.addInitScript(() => {
      const issuedAt = Math.floor(Date.now() / 1000) - 300;
      const payload = btoa(JSON.stringify({ iat: issuedAt }))
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=+$/, "");
      const session = {
        user: { id: "revoked-user", email: "revoked@example.test" },
        access_token: `e30.${payload}.signature`
      };
      const revokedAt = new Date(Date.now() - 1000).toISOString();
      const deviceSessions = [{
        device_id: "stable-device",
        label: "Chrome",
        last_seen_at: revokedAt,
        sign_out_after: revokedAt
      }];
      window.__revocationScopes = [];
      window.__revocationSession = session;
      localStorage.setItem("handy-sync-device-id", "stable-device");
      window.supabase = {
        createClient: () => ({
          auth: {
            getSession: async () => ({ data: { session: window.__revocationSession }, error: null }),
            onAuthStateChange: (callback) => {
              window.__revocationAuthStateChange = callback;
              return { data: { subscription: { unsubscribe() {} } } };
            },
            mfa: {
              listFactors: async () => ({ data: { totp: [] }, error: null }),
              getAuthenticatorAssuranceLevel: async () => ({
                data: { currentLevel: "aal1", nextLevel: "aal1" },
                error: null
              })
            },
            signOut: async ({ scope }) => {
              window.__revocationScopes.push(scope);
              if (scope === "local") {
                window.__revocationSession = null;
                window.__revocationAuthStateChange("SIGNED_OUT", null);
              }
              return { error: null };
            }
          },
          from: (table) => {
            const query = {
              select: () => query,
              eq: () => query,
              order: async () => ({
                data: table === "handy_device_sessions" ? deviceSessions : [],
                error: null
              }),
              maybeSingle: async () => ({
                data: table === "handy_profiles"
                  ? { is_premium: false, premium_tier: "free" }
                  : null,
                error: null
              }),
              upsert: async () => ({ error: null }),
              then: (resolve, reject) =>
                Promise.resolve({ data: null, error: null }).then(resolve, reject)
            };
            return query;
          }
        })
      };
    });
    await revokedSessionPage.goto("http://127.0.0.1:4174/", { waitUntil: "networkidle" });
    await revokedSessionPage.locator("#accountButton").click({ force: true });
    await revokedSessionPage.waitForFunction(() =>
      window.__revocationScopes.includes("local")
    );
    assert.strictEqual(
      await revokedSessionPage.evaluate(() => window.__revocationSession),
      null,
      "A revoked device session must be cleared after a fresh page load."
    );
    assert(await revokedSessionPage.locator("#accountAuthView").isVisible());
    await revokedSessionPage.close();

    console.log("All browser checks passed, including service-worker updates, offline scanning, and settings backup.");
  } finally {
    await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }

  assert.strictEqual(
    browserErrors.length,
    0,
    `Unexpected browser console or page errors:\n${browserErrors.join("\n")}`
  );
}

run().catch((error) => {
  console.error(error);
  server.close();
  process.exit(1);
});
