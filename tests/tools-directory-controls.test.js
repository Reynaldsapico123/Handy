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
  const errors = [];
  try {
    const page = await context.newPage();
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(`${origin}/tools/`, { waitUntil: "networkidle" });

    assert.equal(await page.locator("body").evaluate((body) => body.classList.contains("dark")), false);
    await page.getByRole("button", { name: "Switch to dark mode" }).click();
    assert.equal(await page.locator("body").evaluate((body) => body.classList.contains("dark")), true);
    assert.equal(await page.evaluate(() => localStorage.getItem("handy-theme")), "dark");
    await page.getByRole("button", { name: "Switch to light mode" }).click();
    assert.equal(await page.locator("body").evaluate((body) => body.classList.contains("dark")), false);
    assert.equal(await page.evaluate(() => localStorage.getItem("handy-theme")), "light");

    await page.getByRole("button", { name: "Open Handy account" }).click();
    await page.waitForURL(`${origin}/`);
    await page.waitForSelector("#accountModal:not([hidden])", { timeout: 10000 });
    assert.equal(await page.locator("#welcomeModal").evaluate((modal) => modal.hidden), true);
    assert.equal(await page.locator("#accountTitle").innerText(), "Create your account");
    assert.deepEqual(errors, []);
    console.log("Tools directory controls passed: light/dark persistence and account navigation.");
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
