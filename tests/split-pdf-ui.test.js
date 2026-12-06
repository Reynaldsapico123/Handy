const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { chromium } = require("playwright");
const { PDFDocument } = require("pdf-lib");

const root = path.resolve(__dirname, "..", "dist");
const mimeTypes = { ".css": "text/css", ".html": "text/html", ".js": "text/javascript", ".svg": "image/svg+xml" };
const server = http.createServer((request, response) => {
  const pathname = new URL(request.url, "http://127.0.0.1").pathname;
  const requestedPath = pathname === "/" ? "/index.html" : pathname === "/tools/" ? "/tools/index.html" : pathname;
  const cleanPath = decodeURIComponent(requestedPath);
  const filePath = path.resolve(root, `.${cleanPath.endsWith("/") ? `${cleanPath}index.html` : cleanPath}`);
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
  await new Promise((resolve) => server.listen(4178, "127.0.0.1", resolve));
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true, serviceWorkers: "block" });
  const externalRequests = [];
  await context.route("**/*", async (route) => {
    if (new URL(route.request().url()).origin !== `http://127.0.0.1:${server.address().port}`) {
      externalRequests.push(route.request().url());
      await route.abort();
      return;
    }
    await route.continue();
  });
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  try {
    await page.goto(`http://127.0.0.1:${server.address().port}/split-pdf/`, { waitUntil: "networkidle" });
    const frame = page.frameLocator("iframe");
    const pdf = await PDFDocument.create();
    for (let index = 0; index < 3; index += 1) pdf.addPage();
    const buffer = Buffer.from(await pdf.save());
    const externalBeforeFile = externalRequests.length;
    await frame.locator("#pdfFile").setInputFiles({ name: "three-page-test.pdf", mimeType: "application/pdf", buffer });
    await frame.locator("#fileSummary").waitFor({ state: "visible" });
    assert.match(await frame.locator("#fileSummary").innerText(), /^3 pages/);

    await frame.locator("#pageRanges").fill("1-4");
    await frame.locator("#splitButton").click();
    assert.match(await frame.locator("#status").innerText(), /between 1 and 3/);

    await frame.locator("#pageRanges").fill("1, 3");
    const downloads = [];
    page.on("download", (download) => downloads.push(download));
    await frame.locator("#splitButton").click();
    await page.waitForFunction(() => document.querySelector("iframe")?.contentDocument?.querySelector("#status")?.textContent.includes("Done"));
    await page.waitForTimeout(100);
    assert.deepEqual(downloads.map((download) => download.suggestedFilename()).sort(), [
      "three-page-test-pages-1.pdf",
      "three-page-test-pages-3.pdf"
    ]);
    for (const download of downloads) {
      const output = await PDFDocument.load(fs.readFileSync(await download.path()));
      assert.equal(output.getPageCount(), 1);
    }
    assert.match(await frame.locator("#status").innerText(), /Done\. Created 2 PDFs/);
    assert.equal(externalRequests.length, externalBeforeFile, "PDF selection or processing must not make external requests.");
    assert.deepEqual(pageErrors, []);
    const width = await frame.locator("body").evaluate((body) => ({ scroll: body.scrollWidth, client: body.clientWidth }));
    assert(width.scroll <= width.client + 1, `Mobile PDF tool overflows horizontally: ${JSON.stringify(width)}`);
    console.log("Split PDF UI test passed: local extraction, downloads, validation, privacy, and mobile width.");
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
