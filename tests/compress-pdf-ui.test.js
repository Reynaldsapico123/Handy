const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { chromium } = require("playwright");
const { PDFDocument } = require("pdf-lib");
const { PNG } = require("pngjs");

const root = path.resolve(__dirname, "..", "dist");
const mimeTypes = { ".css": "text/css", ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".svg": "image/svg+xml" };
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

function createNoisyPng(width, height) {
  const image = new PNG({ width, height });
  let seed = 12345;
  for (let offset = 0; offset < image.data.length; offset += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    image.data[offset] = seed & 0xff;
    image.data[offset + 1] = (seed >>> 8) & 0xff;
    image.data[offset + 2] = (seed >>> 16) & 0xff;
    image.data[offset + 3] = 255;
  }
  return PNG.sync.write(image, { deflateLevel: 0 });
}

async function run() {
  await new Promise((resolve) => server.listen(4179, "127.0.0.1", resolve));
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true, serviceWorkers: "block" });
  const externalRequests = [];
  const localOrigin = `http://127.0.0.1:${server.address().port}`;
  const pageOrigin = new URL(process.env.HANDY_DEPLOYMENT_URL || localOrigin).origin;
  await context.route("**/*", async (route) => {
    if (new URL(route.request().url()).origin !== pageOrigin) {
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
    await page.goto(new URL("/compress-pdf/", process.env.HANDY_DEPLOYMENT_URL || localOrigin).href, { waitUntil: "networkidle" });
    const frame = page.frameLocator("iframe");
    assert.match(await frame.locator(".quality-notice").innerText(), /stay searchable or selectable/i);
    await page.locator("#siteThemeToggle").click();
    await page.waitForFunction(() => document.querySelector("iframe")?.contentDocument?.body?.classList.contains("dark"));
    await page.locator("#siteThemeToggle").click();
    await page.waitForFunction(() => !document.querySelector("iframe")?.contentDocument?.body?.classList.contains("dark"));

    const pdf = await PDFDocument.create();
    const image = await pdf.embedPng(createNoisyPng(900, 900));
    pdf.addPage([612, 792]).drawImage(image, { x: 0, y: 0, width: 612, height: 792 });
    const inputBuffer = Buffer.from(await pdf.save());
    assert(inputBuffer.length > 200_000, "The compression fixture should contain a large image stream.");
    const externalBeforeFile = externalRequests.length;
    await frame.locator("#pdfFile").setInputFiles({ name: "large-image-test.pdf", mimeType: "application/pdf", buffer: inputBuffer });
    await page.waitForFunction(() => {
      const status = document.querySelector("iframe")?.contentDocument?.querySelector("#status")?.textContent || "";
      return !status.startsWith("Checking the PDF");
    });
    assert.match(await frame.locator("#status").innerText(), /PDF ready/, await frame.locator("#status").innerText());
    await frame.locator("#fileSummary").waitFor({ state: "visible" });
    assert.match(await frame.locator("#fileSummary").innerText(), /^1 page/);
    await frame.locator("#compressionLevel").selectOption("small");

    const downloads = [];
    page.on("download", (download) => downloads.push(download));
    await frame.locator("#compressButton").click();
    await page.waitForFunction(() => document.querySelector("iframe")?.contentDocument?.querySelector("#status")?.textContent.startsWith("Done."), { timeout: 30000 });
    await page.waitForTimeout(100);
    assert.equal(downloads.length, 1, "Compression should create one PDF download.");
    assert.equal(downloads[0].suggestedFilename(), "large-image-test-compressed.pdf");
    const outputBytes = fs.readFileSync(await downloads[0].path());
    assert(outputBytes.length < inputBuffer.length, `Expected smaller output (${outputBytes.length}) than input (${inputBuffer.length}).`);
    const outputPdf = await PDFDocument.load(outputBytes);
    assert.equal(outputPdf.getPageCount(), 1);
    assert.match(await frame.locator("#status").innerText(), /Reduced by \d+%/);
    assert.equal(externalRequests.length, externalBeforeFile, "PDF selection or processing must not make external requests.");
    assert.deepEqual(pageErrors, []);
    const width = await frame.locator("body").evaluate((body) => ({ scroll: body.scrollWidth, client: body.clientWidth }));
    assert(width.scroll <= width.client + 1, `Mobile compression tool overflows horizontally: ${JSON.stringify(width)}`);
    console.log("Compress PDF UI test passed: real compression, local processing, download, disclosure, and mobile width.");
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
