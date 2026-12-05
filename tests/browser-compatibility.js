const assert = require("assert");
const { chromium, firefox, webkit, devices } = require("playwright");
const { runServiceWorkerUpdateTest } = require("./service-worker-update");

const deploymentUrl = process.env.HANDY_DEPLOYMENT_URL ||
  "https://handy-6on.pages.dev";

async function verifyBrowser(name, browserType, contextOptions = {}) {
  const browser = await browserType.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    ...contextOptions
  });
  const pageErrors = [];
  const cspViolations = [];

  try {
    const page = await context.newPage();
    page.on("pageerror", (error) => pageErrors.push(error.message));
    page.on("console", (message) => {
      const text = message.text();
      const blockedAdPixel = /Refused to load https:\/\/static\.nresystems\.com\/img\.gif\?/i.test(text);
      if (/content security policy/i.test(text) && !blockedAdPixel) {
        cspViolations.push(text);
      }
    });
    await page.addInitScript(() => {
      localStorage.setItem("handy-welcome-dismissed", "true");
      sessionStorage.setItem("handy-update-dismissed", "true");
    });
    const response = await page.goto(deploymentUrl, { waitUntil: "networkidle" });
    assert(response?.ok(), `${name} could not load ${deploymentUrl}`);
    assert(
      await page.evaluate(() => "serviceWorker" in navigator),
      `${name} does not support service workers.`
    );
    await page.waitForFunction(
      () => navigator.serviceWorker.controller !== null,
      null,
      { timeout: 15000 }
    );
    const headers = response.headers();
    assert.match(headers["content-security-policy"] || "", /default-src 'self'/);
    assert.match(headers["permissions-policy"] || "", /camera=\(self\)/);
    assert.strictEqual(await page.title(), "Free Online Tools: Calculator, Converter & More | UseHandy");
    assert.strictEqual(await page.locator(".tool-entry").count(), 12);
    const mobileLayout = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      touchTargets: [...document.querySelectorAll(
        "#menuToggle, #themeToggle, #installApp"
      )]
        .filter((element) => element.getClientRects().length > 0)
        .map((element) => {
          const rect = element.getBoundingClientRect();
          return {
            name: element.getAttribute("aria-label") || element.textContent.trim() || element.id,
            width: Math.round(rect.width),
            height: Math.round(rect.height)
          };
        })
    }));
    assert(
      mobileLayout.scrollWidth <= mobileLayout.clientWidth,
      `${name} has horizontal overflow: ${mobileLayout.scrollWidth}px > ${mobileLayout.clientWidth}px`
    );
    const undersizedTargets = mobileLayout.touchTargets.filter((target) =>
      target.width < 44 || target.height < 44
    );
    assert.deepStrictEqual(
      undersizedTargets,
      [],
      `${name} has undersized mobile touch targets.`
    );

    await page.evaluate(() => window.navigateHandyPage("tools"));
    await page.getByRole("link", { name: /Use Calculator/ }).click();
    await page.waitForURL(/\/calculator\/$/);
    assert.strictEqual(await page.title(), "Free Online Calculator – UseHandy");

    await page.goto(deploymentUrl, { waitUntil: "networkidle" });
    await page.evaluate(() => window.navigateHandyPage("tools"));
    await page.getByRole("link", { name: /Use QR Scanner/ }).click();
    await page.waitForURL(/\/qr-code-scanner\/$/);
    assert.strictEqual(await page.title(), "Free QR Code Scanner Online – UseHandy");
    await page.goto(new URL("/?tool=qr&mode=scan", deploymentUrl).href, { waitUntil: "networkidle" });
    await page.waitForSelector("#qrModal:not([hidden])");
    await page.waitForSelector("#qrScanTab");
    const qrImage = await page.evaluate(() => {
      const code = qrcode(0, "M");
      code.addData("https://browser-compatibility.example");
      code.make();
      return code.createDataURL(8, 4);
    });
    await page.locator("#qrImageInput").setInputFiles({
      name: "browser-compatibility.png",
      mimeType: "image/png",
      buffer: Buffer.from(qrImage.split(",")[1], "base64")
    });
    await page.waitForFunction(
      () => document.querySelector("#qrScanText").textContent ===
        "https://browser-compatibility.example"
    );

    const supportsCamera = await page.evaluate(() =>
      Boolean(navigator.mediaDevices?.getUserMedia && typeof MediaStream === "function")
    );
    if (supportsCamera) {
      await page.evaluate(() => {
        Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
          configurable: true,
          value: async (constraints) => {
            window.compatibilityCameraRequest = constraints;
            return new MediaStream();
          }
        });
        HTMLMediaElement.prototype.play = () => Promise.resolve();
      });
    }
    await page.click("#qrCameraStart");
    if (supportsCamera) {
      await page.waitForFunction(
        () =>
          !document.querySelector("#qrCameraFrame").hidden ||
          /could not|camera.*(denied|found|busy|blocked|unavailable|switch)/i.test(
            document.querySelector("#qrScanStatus").textContent
          ),
        null,
        { timeout: 30000 }
      );
      const cameraState = await page.evaluate(() => ({
        frameHidden: document.querySelector("#qrCameraFrame").hidden,
        request: window.compatibilityCameraRequest,
        status: document.querySelector("#qrScanStatus").textContent
      }));
      if (cameraState.frameHidden) {
        assert.match(
          cameraState.status,
          /could not|camera.*(denied|found|busy|blocked|unavailable|switch)/i,
          `${name} should report why camera startup failed.`
        );
        assert(await page.locator("#qrCameraStop").evaluate((button) => button.hidden));
      } else {
        if (cameraState.request) {
          assert.strictEqual(cameraState.request.video?.facingMode?.ideal, "environment");
        }
        assert(await page.locator("#qrCameraStop").isVisible());
        await page.click("#qrCameraStop");
        await page.waitForFunction(() => document.querySelector("#qrCameraFrame").hidden);
      }
    } else {
      await page.waitForFunction(
        () =>
          document.querySelector("#qrScanStatus").textContent ===
          "Camera scanning requires HTTPS and a supported browser. Upload an image instead.",
        null,
        { timeout: 10000 }
      );
      assert(await page.locator("#qrCameraFrame").evaluate((frame) => frame.hidden));
    }

    assert.deepStrictEqual(pageErrors, [], `${name} reported uncaught page errors.`);
    assert.deepStrictEqual(cspViolations, [], `${name} reported CSP violations.`);
    console.log(`${name} browser compatibility smoke passed.`);
  } finally {
    await browser.close();
  }
}

async function run() {
  const deviceProfiles = [
    ["Chromium · Pixel 7", chromium, devices["Pixel 7"]],
    ["WebKit · iPhone 13", webkit, devices["iPhone 13"]]
  ];
  for (const [name, browserType, device] of deviceProfiles) {
    await verifyBrowser(name, browserType, device);
  }

  for (const [name, browserType] of [["Firefox", firefox], ["WebKit", webkit]]) {
    await runServiceWorkerUpdateTest(browserType, name);
    await verifyBrowser(name, browserType);
  }
  console.log(`Cross-browser smoke test passed: ${deploymentUrl}`);
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
