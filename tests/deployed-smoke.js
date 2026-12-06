const assert = require("assert");
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

let recordedDeploymentUrl = null;
let recordedBuildId = null;
try {
  const deployment = JSON.parse(fs.readFileSync(
    path.join(__dirname, "..", "deployment.json"),
    "utf8"
  ));
  recordedDeploymentUrl = deployment.url;
  recordedBuildId = deployment.buildId;
} catch {
  recordedDeploymentUrl = null;
  recordedBuildId = null;
}

const explicitDeploymentUrl = process.env.HANDY_DEPLOYMENT_URL;
const deploymentUrl = explicitDeploymentUrl ||
  "https://handy-6on.pages.dev";

async function run() {
  const browser = await chromium.launch({
    headless: true,
    args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"]
  });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    serviceWorkers: "allow"
  });
  const consoleErrors = [];
  const cspViolations = [];

  try {
    await context.grantPermissions(["camera"], { origin: new URL(deploymentUrl).origin });
    const page = await context.newPage();
    page.on("console", (message) => {
      const text = message.text();
      if (/content security policy/i.test(text)) {
        cspViolations.push(text);
      } else if (message.type() === "error") {
        consoleErrors.push(text);
      }
    });

    const response = await page.goto(deploymentUrl, { waitUntil: "networkidle" });
    assert(response, "The deployment did not return an HTTP response.");
    const policy = response.headers()["content-security-policy"];
    assert(policy, "The deployment is missing the Content Security Policy header.");
    assert.match(policy, /default-src 'self'/);
    assert.match(
      policy,
      /script-src 'self' https:\/\/bauval\.org https:\/\/static\.cloudflareinsights\.com/
    );
    assert.doesNotMatch(policy, /script-src[^;]*'unsafe-(?:inline|eval)'/);
    assert.match(policy, /frame-src 'self' https:\/\/bauval\.org/);
    assert.match(
      policy,
      /connect-src 'self' https:\/\/open\.er-api\.com https:\/\/llpdsgvnhggzydbhvjjm\.supabase\.co https:\/\/api\.paymongo\.com https:\/\/bauval\.org/
    );
    const permissionsPolicy = response.headers()["permissions-policy"];
    assert(permissionsPolicy, "The deployment is missing the Permissions Policy header.");
    assert.match(permissionsPolicy, /camera=\(self\)/);
    assert.match(permissionsPolicy, /geolocation=\(\)/);
    assert.match(permissionsPolicy, /microphone=\(\)/);
    assert.strictEqual(await page.title(), "Free Online Tools: Calculator, Converter & More | UseHandy");
    assert.strictEqual(await page.locator(".tool-entry").count(), 14);
    const liveBuildId = await page.evaluate(() =>
      document.querySelector('meta[name="handy-build"]')?.content || "unknown"
    );
    if (!explicitDeploymentUrl && recordedBuildId && liveBuildId !== recordedBuildId) {
      throw new Error(
        `Deployed build mismatch: live=${liveBuildId}, recorded=${recordedBuildId}`
      );
    }

    await page.keyboard.press("Control+K");
    await page.waitForSelector("#commandPalette:not([hidden])");
    await page.fill("#commandPaletteInput", "timer");
    assert.strictEqual(await page.locator("#commandPaletteList [role='option']").count(), 1);
    await page.keyboard.press("Enter");
    await page.waitForSelector("#timerModal:not([hidden])");
    await page.keyboard.press("Escape");

    await page.evaluate(() => window.navigateHandyPage("tools"));

    for (const [toolName, modalSelector] of [
      ["Calculator", "#calculatorModal"],
      ["Unit Converter", "#unitConverterModal"],
      ["Bill Splitter", "#billSplitterModal"],
      ["World Clock", "#worldClockModal"],
      ["Currency Exchange", "#currencyModal"]
    ]) {
      await page.keyboard.press("Control+K");
      await page.fill("#commandPaletteInput", toolName);
      await page.locator("#commandPaletteList [data-command-index]").first().click();
      await page.waitForSelector(`${modalSelector}:not([hidden])`);
      if (modalSelector === "#currencyModal") {
        await page.waitForFunction(() => {
          const status = document.querySelector("#currencyStatus")?.textContent || "";
          return status && !status.startsWith("Loading") && !status.startsWith("Refreshing");
        }, null, { timeout: 12000 });
      }
      await page.keyboard.press("Escape");
      await page.locator(modalSelector).waitFor({ state: "hidden" });
    }

    await page.keyboard.press("Control+K");
    await page.fill("#commandPaletteInput", "Color Converter");
    await page.locator("#commandPaletteList [data-command-index]").first().click();
    await page.waitForSelector("#colorModal:not([hidden])");
    await page.fill("#hexInput", "#00ff00");
    assert.strictEqual(await page.locator("#rgbOutput").textContent(), "0, 255, 0");
    assert.strictEqual(await page.locator("#hslOutput").textContent(), "hsl(120, 100%, 50%)");
    await page.keyboard.press("Escape");
    await page.locator("#colorModal").waitFor({ state: "hidden" });

    await page.evaluate(() => { window.isHandyPremium = () => true; });
    await page.keyboard.press("Control+K");
    await page.fill("#commandPaletteInput", "Password Generator");
    await page.locator("#commandPaletteList [data-command-index]").first().click();
    await page.waitForSelector("#passwordModal:not([hidden])");
    await page.click("#generatePassword");
    assert.strictEqual(
      await page.locator("#generatedPassword").evaluate((output) => output.textContent.length),
      16
    );
    await page.keyboard.press("Escape");
    await page.locator("#passwordModal").waitFor({ state: "hidden" });

    await page.evaluate(() => window.navigateHandyPage("learn"));
    await page.click(".learn-link");
    await page.waitForSelector("#guidesModal:not([hidden])");
    await page.keyboard.press("Escape");
    await page.locator("#guidesModal").waitFor({ state: "hidden" });

    await page.evaluate(() => window.navigateHandyPage("tools"));
    await page.getByRole("link", { name: /Use QR Scanner/ }).click();
    await page.waitForURL(/\/qr-code-scanner\/$/);
    assert.strictEqual(await page.title(), "Free QR Code Scanner Online – UseHandy");
    await page.goto(new URL("/?tool=qr&mode=scan", deploymentUrl).href, { waitUntil: "networkidle" });
    await page.waitForSelector("#qrModal:not([hidden])");
    await page.waitForSelector("#qrScanTab");
    const qrImage = await page.evaluate(() => {
      const code = qrcode(0, "M");
      code.addData("https://deployed-smoke.example");
      code.make();
      return code.createDataURL(8, 4);
    });
    await page.locator("#qrImageInput").setInputFiles({
      name: "deployed-smoke.png",
      mimeType: "image/png",
      buffer: Buffer.from(qrImage.split(",")[1], "base64")
    });
    await page.waitForFunction(() =>
      document.querySelector("#qrScanText").textContent === "https://deployed-smoke.example"
    );
    await page.click("#qrCameraStart");
    await page.waitForFunction(
      () => !document.querySelector("#qrCameraFrame").hidden,
      null,
      { timeout: 10000 }
    );
    await page.waitForFunction(
      () =>
        document.querySelector("#qrScanStatus").textContent ===
        "Align the QR code inside the frame.",
      null,
      { timeout: 10000 }
    );
    assert(await page.locator("#qrCameraVideo").evaluate((video) => Boolean(video.srcObject)));
    await page.click("#qrCameraStop");
    await page.waitForFunction(() => document.querySelector("#qrCameraFrame").hidden);
    await page.keyboard.press("Escape");

    await page.evaluate(() => window.navigateHandyPage("tools"));
    await page.locator("#toolCustomizer summary").click();
    assert(await page.locator("#toolCustomizerList").isVisible());
    await page.click("#resetToolLayout");

    await page.evaluate(() => window.navigateHandyPage("savedTools"));
    await page.locator(".backup-settings summary").click();
    const downloadPromise = page.waitForEvent("download");
    await page.click("#exportSettingsBackup");
    const download = await downloadPromise;
    assert(download.suggestedFilename().startsWith("handy-backup-"));

    await page.locator("#privacyPanel summary").click();
    assert(await page.locator("#privacyPanel").evaluate((panel) => panel.open));
    await page.click("#refreshDiagnostics");
    await page.waitForFunction(() =>
      document.querySelector("#diagnosticsStatus").textContent === "Diagnostics refreshed."
    );
    assert.match(await page.locator("#offlineRecoveryStatus").textContent(), /Offline recovery/);
    assert.strictEqual(await page.locator("#diagnosticVersion").textContent(), "1.0.0");
    assert.match(await page.locator("#diagnosticBuild").textContent(), /^[a-f0-9]{12}$/);
    assert.strictEqual(await page.locator("#diagnosticProduction").textContent(), "https://handy-6on.pages.dev");

    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
    await context.setOffline(true);
    const sharedUrl = await page.evaluate(() => {
      const payload = {
        v: 1,
        n: "Deployed trip",
        d: "Tokyo, Japan",
        h: "USD",
        c: "JPY",
        z: "Asia/Tokyo",
        q: "",
        cl: [1, 2],
        b: { limit: 500, currency: "USD", spent: 50 },
        i: []
      };
      const bytes = new TextEncoder().encode(JSON.stringify(payload));
      let binary = "";
      bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
      const encoded = btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
      return `${location.origin}/?trip=${encoded}`;
    });
    const tripParam = new URL(sharedUrl).search;
    await page.evaluate((search) => {
      window.history.pushState(window.history.state, "", `/${search}`);
      window.dispatchEvent(new PopStateEvent("popstate"));
    }, tripParam);
    await page.waitForSelector("#sharedTripView:not([hidden])");
    assert.strictEqual(await page.locator("#sharedTripName").textContent(), "Deployed trip");
    await context.setOffline(false);

    if (consoleErrors.length) {
      throw new Error(`Console errors: ${consoleErrors.slice(0, 5).join(" | ")}`);
    }
    if (cspViolations.length) {
      throw new Error(`Content Security Policy violations: ${cspViolations.join("\n")}`);
    }
    console.log(`Deployed smoke test passed: ${deploymentUrl}`);
  } finally {
    await browser.close();
  }
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
