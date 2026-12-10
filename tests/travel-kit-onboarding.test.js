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
    await page.locator("#travelKitCountry").fill("Canada");
    await page.locator("#travelKitRegion").fill("");
    assert.equal(await page.locator("#travelKitCommonRegions option").count(), 13, "Canada should suggest its 10 provinces and 3 territories.");
    assert.deepEqual(
      await page.locator("#travelKitCitySuggestions option").evaluateAll((options) => options.map((option) => option.value)),
      ["Toronto", "Ottawa", "Vancouver", "Montreal", "Calgary", "Edmonton", "Quebec City", "Winnipeg", "Halifax"]
    );
    await page.locator("#travelKitRegion").fill("Ontario");
    assert.deepEqual(
      await page.locator("#travelKitCitySuggestions option").evaluateAll((options) => options.map((option) => option.value)),
      ["Toronto", "Ottawa"],
      "Selecting a region should narrow the suggested cities."
    );
    await page.locator("#travelKitRegion").fill("");
    await page.locator("#travelKitDestination").fill("Toronto");
    assert.equal(await page.locator("#travelKitRegion").inputValue(), "Ontario", "Choosing a known Canadian city should fill its province when empty.");
    assert.equal(await page.locator("#applyTravelPlanningSuggestion").innerText(), "Apply available suggestions");
    await page.locator("#applyTravelPlanningSuggestion").click();
    assert.equal(await page.locator("#travelKitTimeZone").inputValue(), "America/Toronto");
    assert.equal(await page.locator("#travelKitDestinationCurrency").inputValue(), "CAD");
    await page.locator("#travelKitRegionalDetails > summary").click();
    await page.locator("#travelKitTimeZone").selectOption("Europe/London");
    await page.locator("#travelKitDestinationCurrency").selectOption("USD");
    await page.locator("#travelKitRegion").fill("British Columbia");
    await page.locator("#travelKitDestination").fill("Vancouver");
    assert.equal(await page.locator("#travelKitTimeZone").inputValue(), "Europe/London", "Changing destination should not overwrite a manually selected time zone.");
    assert.equal(await page.locator("#travelKitDestinationCurrency").inputValue(), "USD", "Changing destination should not overwrite a manually selected currency.");
    assert.match(await page.locator("#travelPlanningSuggestionText").innerText(), /your current choice will be kept/);
    await page.locator("#travelKitRegion").fill("Ontario");
    await page.locator("#travelKitDestination").fill("Toronto");
    await page.locator("#travelKitCountry").fill("Australia");
    assert.equal(await page.locator("#travelKitCommonRegions option").count(), 9, "Australia should suggest its states, territories, and other territories.");
    await page.locator("#travelKitCountry").fill("Japan");
    assert.equal(await page.locator("#travelKitCommonRegions option").count(), 47, "Japan should suggest its prefectures.");
    await page.locator("#travelKitCountry").fill("United States");
    assert.equal(await page.locator("#travelKitCommonRegions option").count(), 51, "United States should suggest its 50 states and the District of Columbia.");
    await page.locator("#travelKitCountry").fill("Canada");
    await page.locator("#travelKitRegion").fill("Ontario");
    await page.locator("#travelKitDestination").fill("Toronto");
    await page.locator("#travelKitName").fill("Test Weekend");
    await page.locator("#travelKitStartDate").fill("2027-04-10");
    await page.locator("#travelKitEndDate").fill("2027-04-12");
    await page.locator("#mobileTravelSave").click();
    await page.waitForFunction(() => document.querySelector("#travelKitPlanningDetails")?.open === true);
    assert.equal(await page.locator("#travelKitEmpty").isVisible(), false);
    assert.equal(await page.locator("#travelChecklistList").isVisible(), true);
    assert.match(await page.locator("#travelKitStatus").innerText(), /Saved just now on this device/);
    assert.match(await page.locator("#travelKitSelector option:checked").innerText(), /Test Weekend — Toronto, Ontario, Canada/);
    assert.equal(await page.locator("#tripReadinessDestination").innerText(), "Toronto, Ontario, Canada");

    await page.reload({ waitUntil: "networkidle" });
    await page.waitForSelector("#travelKit.active");
    assert.equal(await page.locator("#travelKitPlanningDetails").evaluate((details) => details.open), true);
    assert.equal(await page.locator("#travelKitCountry").inputValue(), "Canada");
    assert.equal(await page.locator("#travelKitRegion").inputValue(), "Ontario");
    assert.equal(await page.locator("#travelKitDestination").inputValue(), "Toronto");
    assert.equal(await page.locator("#travelKitTimeZone").inputValue(), "Europe/London", "Saved manual time zone should be preserved on reload.");
    assert.equal(await page.locator("#travelKitDestinationCurrency").inputValue(), "USD", "Saved manual currency should be preserved on reload.");
    assert.equal(await page.locator("#tripReadinessDestination").innerText(), "Toronto, Ontario, Canada");
    assert.equal(await page.locator(".travel-kit-open .travel-kit-actions button").first().isEnabled(), true);
    await page.locator("#previewTripShare").click();
    await page.waitForFunction(() => document.querySelector("#travelSharePreview")?.open === true);
    assert.equal(await page.locator("#tripPreviewDestination").innerText(), "Toronto, Ontario, Canada");
    await page.locator("#closeTravelSharePreview").click();
    await page.evaluate(() => { window.print = () => {}; });
    await page.locator("#printSharedTrip").click();
    await page.waitForFunction(() => document.querySelector("#printTripDestination")?.textContent === "Toronto, Ontario, Canada");
    assert.equal(await page.locator("#printTripDestination").innerText(), "Toronto, Ontario, Canada");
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
