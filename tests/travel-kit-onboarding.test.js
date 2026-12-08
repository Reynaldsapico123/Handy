const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..", "dist");
const mimeTypes = { ".css": "text/css", ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json" };
const server = http.createServer((request, response) => {
  const pathname = new URL(request.url, "http://127.0.0.1").pathname;
  const requestedPath = pathname === "/" ? "/index.html" : pathname === "/tools/" ? "/tools/index.html" : pathname;
  const filePath = path.resolve(root, `.${decodeURIComponent(requestedPath)}`);
  if (!filePath.startsWith(`${root}${path.sep}`)) {
    response.writeHead(403).end("Forbidden");
    return;
  }
  fs.readFile(filePath, (error, data) => {
    if (error) {
      response.writeHead(404).end("Not found");
      return;
    }
    response.writeHead(200, { "Content-Type": mimeTypes[path.extname(filePath)] || "application/octet-stream" });
    response.end(data);
  });
});

async function run() {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  const pageErrors = [];
  try {
    const page = await context.newPage();
    page.on("pageerror", (error) => pageErrors.push(error.message));
    await page.addInitScript(() => localStorage.setItem("handy-welcome-dismissed", "true"));
    await page.goto(`${origin}/#travelKit`, { waitUntil: "networkidle" });
    await page.waitForSelector("#travelKit.active");
    const travelKitAssets = await page.evaluate(() =>
      performance.getEntriesByType("resource")
        .map((entry) => new URL(entry.name).pathname)
    );
    assert(travelKitAssets.includes("/travel-kit-app.js"), "The Travel Kit route should load its expanded app script.");
    assert(travelKitAssets.includes("/styles.css"), "The Travel Kit route should load its full styling.");

    assert.equal(await page.locator("#travelKitEmpty").isVisible(), true);
    assert.match(await page.locator("#travelKitEmpty").innerText(), /name, destination, and dates/i);
    assert.equal(await page.locator("#travelKitPlanningDetails").evaluate((details) => details.open), false);
    assert.equal(await page.locator("#travelKitRegionalDetails").evaluate((details) => details.open), false);
    assert.equal(await page.locator("#travelChecklistList").isVisible(), false);

    await page.locator("#startFirstTravelKit").click();
    await page.locator("#travelKitName").fill("Test Weekend");
    await page.locator("#travelKitDestination").fill("Cebu, Philippines");
    await page.locator("#travelKitStartDate").fill("2027-04-10");
    await page.locator("#travelKitEndDate").fill("2027-04-12");
    await page.locator("#mobileTravelSave").click();
    await page.waitForFunction(() => document.querySelector("#travelKitPlanningDetails")?.open === true);
    assert.equal(await page.locator("#travelKitEmpty").isVisible(), false);
    assert.equal(await page.locator("#travelChecklistList").isVisible(), true);
    assert.match(await page.locator("#travelKitStatus").innerText(), /Saved just now on this device/);
    assert.match(await page.locator("#travelKitSelector option:checked").innerText(), /Test Weekend/);

    await page.reload({ waitUntil: "networkidle" });
    await page.waitForSelector("#travelKit.active");
    assert.equal(await page.locator("#travelKitPlanningDetails").evaluate((details) => details.open), true);
    assert.equal(await page.locator(".travel-kit-open .travel-kit-actions button").first().isEnabled(), true);
    assert.deepEqual(pageErrors, []);
    console.log("Travel Kit onboarding passed: compact first-trip basics, optional disclosures, save and restore.");
  } finally {
    await context.close();
    await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
