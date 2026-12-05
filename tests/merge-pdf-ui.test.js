const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const http = require("node:http");
const path = require("node:path");
const { chromium } = require("playwright");
const { PDFDocument } = require("pdf-lib");
const axeSource = require("axe-core");

const root = path.resolve(__dirname, "..");
const dist = path.join(root, "dist");
const mimeTypes = {
  ".css": "text/css",
  ".html": "text/html",
  ".js": "text/javascript"
};

const server = http.createServer(async (request, response) => {
  const pathname = decodeURIComponent(new URL(request.url, "http://127.0.0.1").pathname);
  const relativePath = pathname.endsWith("/")
    ? path.join(pathname, "index.html")
    : pathname;
  const filePath = path.resolve(dist, `.${relativePath}`);
  if (!filePath.startsWith(`${dist}${path.sep}`)) {
    response.writeHead(403).end("Forbidden");
    return;
  }
  try {
    const content = await fs.readFile(filePath);
    response.writeHead(200, {
      "Content-Type": mimeTypes[path.extname(filePath)] || "application/octet-stream"
    });
    response.end(content);
  } catch {
    response.writeHead(404).end("Not found");
  }
});

async function makePdf(pages) {
  const pdf = await PDFDocument.create();
  pages.forEach(([width, height]) => pdf.addPage([width, height]));
  return Buffer.from(await pdf.save());
}

async function run() {
  await new Promise((resolve) => server.listen(4176, "127.0.0.1", resolve));
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ acceptDownloads: true });
    const remoteRequests = [];
    const browserErrors = [];
    page.on("pageerror", (error) => browserErrors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") browserErrors.push(message.text());
    });
    page.on("request", (request) => {
      if (new URL(request.url()).hostname !== "127.0.0.1") remoteRequests.push(request.url());
    });
    await page.goto("http://127.0.0.1:4176/merge-pdf/", { waitUntil: "networkidle" });
    await page.setViewportSize({ width: 390, height: 844 });
    assert(
      await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
      "The Merge PDF page should fit a mobile viewport without horizontal scrolling."
    );
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.addScriptTag({ content: axeSource.source });
    await page.locator("#mergePdfFiles").setInputFiles([
      {
        name: "first.pdf",
        mimeType: "application/pdf",
        buffer: await makePdf([[180, 240], [190, 250]])
      },
      {
        name: "second.pdf",
        mimeType: "application/pdf",
        buffer: await makePdf([[300, 400]])
      }
    ]);

    assert.equal(await page.locator("#mergePdfFileList > li").count(), 2);
    await page.getByRole("button", { name: "Move second.pdf up" }).click();
    assert.match(await page.locator("#mergePdfFileList").innerText(), /second\.pdf[\s\S]*first\.pdf/);
    const accessibilityViolations = await page.evaluate(async () => {
      const results = await axe.run(document, {
        runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] }
      });
      return results.violations
        .filter((violation) => ["serious", "critical"].includes(violation.impact))
        .map(({ id, impact, description }) => ({ id, impact, description }));
    });
    assert.deepEqual(accessibilityViolations, [], "The Merge PDF page should have no serious accessibility violations.");

    const mergeControlsDuringProcessing = await page.evaluate(() => {
      document.querySelector("#mergePdfButton").click();
      const transfer = new DataTransfer();
      transfer.items.add(new File(["ignored"], "during-merge.pdf", { type: "application/pdf" }));
      document.querySelector("#mergePdfDropzone").dispatchEvent(
        new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: transfer })
      );
      return {
        fileInputDisabled: document.querySelector("#mergePdfFiles").disabled,
        fileCount: document.querySelectorAll("#mergePdfFileList > li").length
      };
    });
    assert.deepEqual(mergeControlsDuringProcessing, { fileInputDisabled: true, fileCount: 2 });
    await page.getByText(/Done\./).waitFor();
    assert.deepEqual(browserErrors, [], "The PDF merge page should not produce browser errors.");
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("link", { name: "Download merged PDF" }).click();
    const download = await downloadPromise;
    assert.equal(download.suggestedFilename(), "handy-merged.pdf");
    const mergedPdf = await PDFDocument.load(await fs.readFile(await download.path()));
    assert.deepEqual(
      mergedPdf.getPages().map((pdfPage) => pdfPage.getSize()),
      [{ width: 300, height: 400 }, { width: 180, height: 240 }, { width: 190, height: 250 }]
    );
    assert.match(await page.locator("#mergePdfStatus").innerText(), /merged in the order shown/);
    assert.deepEqual(remoteRequests, [], "PDF library and merge processing should stay local.");

    await page.getByRole("button", { name: "Clear files" }).click();
    assert.equal(await page.locator("#mergePdfFileList > li").count(), 0);
  } finally {
    await browser.close();
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
  console.log("PDF merge UI reorders, merges, and downloads files without external requests.");
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
