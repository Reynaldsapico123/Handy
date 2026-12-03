const assert = require("assert");
const { chromium } = require("playwright");

const maximumToolOpenMs = 2000;

async function run() {
  const deploymentUrl = process.env.HANDY_DEPLOYMENT_URL;
  if (!deploymentUrl) {
    throw new Error("HANDY_DEPLOYMENT_URL must identify the deployed preview to audit.");
  }
  const parsedUrl = new URL(deploymentUrl);
  if (parsedUrl.protocol !== "https:") {
    throw new Error("The mobile interaction audit requires an HTTPS URL.");
  }

  const browser = await chromium.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"]
  });
  try {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 1,
      isMobile: true,
      hasTouch: true,
      serviceWorkers: "block"
    });
    try {
      const page = await context.newPage();
      const pageErrors = [];
      page.on("pageerror", (error) => pageErrors.push(error.message));
      await page.addInitScript(() => {
        localStorage.setItem("handy-welcome-dismissed", "true");
        sessionStorage.setItem("handy-update-dismissed", "true");
      });
      await page.route("https://open.er-api.com/v6/latest/USD", (route) =>
        route.fulfill({
          contentType: "application/json",
          body: JSON.stringify({
            result: "success",
            time_last_update_utc: "2026-11-24T00:00:00Z",
            rates: {
              USD: 1, EUR: 0.75, GBP: 0.8, JPY: 150, AUD: 1.5, CAD: 1.3,
              CHF: 0.9, CNY: 7, INR: 80, PHP: 58, SGD: 1.3, AED: 3.6, NZD: 1.6
            }
          })
        })
      );

      const cdp = await context.newCDPSession(page);
      await cdp.send("Network.enable");
      await cdp.send("Network.emulateNetworkConditions", {
        offline: false,
        latency: 150,
        downloadThroughput: 200 * 1024,
        uploadThroughput: 96 * 1024,
        connectionType: "cellular3g"
      });
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });

      const baseUrl = new URL("/", parsedUrl);
      await page.goto(baseUrl.href, { waitUntil: "networkidle" });
      await page.waitForFunction(() =>
        typeof window.handyFetchToolFragment === "function" &&
        document.querySelector("#qrScanShortcut")
      );

      const tools = [
        {
          name: "Calculator",
          selector: '#toolGrid button[aria-label="Open Calculator"]',
          modal: "#calculatorModal",
          readiness: "calculator"
        },
        {
          name: "Unit Converter",
          selector: '#toolGrid button[aria-label="Open Unit Converter"]',
          modal: "#unitConverterModal",
          readiness: "unit-converter"
        },
        {
          name: "Bill Splitter",
          selector: '#toolGrid button[aria-label="Open Bill Splitter"]',
          modal: "#billSplitterModal",
          readiness: "bill-splitter"
        },
        {
          name: "Recipe Scaler",
          selector: '#toolGrid button[aria-label="Open Recipe Scaler"]',
          modal: "#recipeScalerModal",
          readiness: "recipe-scaler"
        },
        {
          name: "World Clock",
          selector: '#toolGrid button[aria-label="Open World Clock"]',
          modal: "#worldClockModal",
          readiness: "world-clock"
        },
        {
          name: "Currency",
          selector: '#toolGrid button[aria-label="Open Currency Exchange"]',
          modal: "#currencyModal",
          readiness: "currency"
        },
        {
          name: "Timer",
          selector: '#toolGrid button[aria-label="Open Timer and Stopwatch"]',
          modal: "#timerModal",
          readiness: "timer"
        },
        {
          name: "Password Generator",
          selector: '#toolGrid button[aria-label="Open Password Generator"]',
          modal: "#passwordModal",
          readiness: "password",
          premium: true
        },
        {
          name: "Color Converter",
          selector: '#toolGrid button[aria-label="Open Color Converter"]',
          modal: "#colorModal",
          readiness: "color"
        },
        {
          name: "QR scanner",
          selector: "#qrScanShortcut",
          modal: "#qrModal",
          readiness: "qr"
        },
        {
          name: "Guides",
          selector: ".learn-link",
          modal: "#guidesModal",
          readiness: "guides"
        }
      ];

      for (const [index, tool] of tools.entries()) {
        await page.evaluate((pageId) => window.navigateHandyPage(pageId), tool.name === "Guides" ? "learn" : "tools");
        const marker = `handy-tool-open-${index}`;
        await page.evaluate(({ selector, markerName }) => {
          const button = document.querySelector(selector);
          if (!button) throw new Error(`Could not find the ${selector} tool button.`);
          button.addEventListener("pointerdown", () => performance.mark(markerName), { once: true });
        }, { selector: tool.selector, markerName: marker });
        if (tool.premium) await page.evaluate(() => { window.isHandyPremium = () => true; });
        await page.locator(tool.selector).tap();
        await page.waitForFunction((readiness) => {
          const visible = (selector) => {
            const element = document.querySelector(selector);
            return element && !element.hidden;
          };
          if (readiness === "calculator") {
            return visible("#calculatorModal") && Boolean(document.querySelector("#calculatorGrid [data-value='1']"));
          }
          if (readiness === "currency") {
            const result = document.querySelector("#currencyResult");
            return visible("#currencyModal")
              && document.querySelectorAll("#currencyFrom option").length >= 12
              && Boolean(result && result.textContent.trim() !== "—");
          }
          if (readiness === "unit-converter") {
            const result = document.querySelector("#unitToValue");
            return visible("#unitConverterModal")
              && document.querySelectorAll("#unitFrom option").length >= 2
              && Boolean(result && result.value.trim() !== "");
          }
          if (readiness === "bill-splitter") {
            return visible("#billSplitterModal")
              && Boolean(document.querySelector("#billTotal"))
              && !document.querySelector("#billCopy").disabled;
          }
          if (readiness === "recipe-scaler") {
            return visible("#recipeScalerModal")
              && Boolean(document.querySelector("#recipeIngredientRows .recipe-ingredient-row"))
              && document.querySelector("#recipeCopy").disabled;
          }
          if (readiness === "world-clock") {
            return visible("#worldClockModal")
              && document.querySelectorAll("#clockList .clock-card").length > 0
              && document.querySelectorAll("#clockCity option").length > 0;
          }
          if (readiness === "timer") {
            const startButton = document.querySelector("#timerStart");
            const timerLabel = document.querySelector("#timerTime")?.getAttribute("aria-label") || "";
            return visible("#timerModal")
              && Boolean(startButton && !startButton.disabled)
              && timerLabel.startsWith("Timer ");
          }
          if (readiness === "password") {
            return visible("#passwordModal")
              && Boolean(document.querySelector("#generatePassword"))
              && Boolean(document.querySelector("#passwordLength"));
          }
          if (readiness === "color") {
            return visible("#colorModal")
              && document.querySelector("#rgbOutput")?.textContent === "117, 89, 232"
              && !document.querySelector("#copyColor").disabled;
          }
          if (readiness === "guides") {
            return visible("#guidesModal")
              && document.querySelectorAll("#guidesModal .guide-list article").length >= 3;
          }
          if (readiness === "qr") {
            return visible("#qrModal")
              && visible("#qrScanner")
              && typeof window.jsQR === "function"
              && typeof window.qrcode === "function";
          }
          throw new Error(`Unknown tool readiness state: ${readiness}`);
        }, tool.readiness, { polling: "raf" });

        const interactionMs = await page.evaluate((markerName) => {
          const marker = performance.getEntriesByName(markerName).at(-1);
          if (!marker) throw new Error(`The ${markerName} interaction was not recorded.`);
          return performance.now() - marker.startTime;
        }, marker);
        console.log(`${tool.name} mobile tap-to-ready: ${Math.round(interactionMs)}ms.`);
        assert(
          interactionMs <= maximumToolOpenMs,
          `${tool.name} took ${Math.round(interactionMs)}ms to become ready after a tap; budget is ${maximumToolOpenMs}ms.`
        );

        await page.keyboard.press("Escape");
        await page.locator(tool.modal).waitFor({ state: "hidden" });
      }

      assert.deepStrictEqual(pageErrors, [], "The mobile interaction audit encountered uncaught page errors.");
    } finally {
      await context.close();
    }
  } finally {
    await browser.close();
  }

  console.log("Mobile tool interaction budgets passed.");
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
