const assert = require("node:assert/strict");
const { PDFDocument } = require("pdf-lib");
const { mergePdfFiles } = require("../merge-pdf-core");

async function makePdf(pages) {
  const document = await PDFDocument.create();
  pages.forEach(([width, height]) => document.addPage([width, height]));
  return document.save();
}

function asFile(name, bytes) {
  return {
    name,
    arrayBuffer: async () => bytes.slice().buffer
  };
}

async function run() {
  const firstPdf = await makePdf([[180, 240], [190, 250]]);
  const secondPdf = await makePdf([[300, 400]]);
  const mergedBytes = await mergePdfFiles([
    asFile("first.pdf", firstPdf),
    asFile("second.pdf", secondPdf)
  ]);
  const mergedPdf = await PDFDocument.load(mergedBytes);
  assert.deepEqual(
    mergedPdf.getPages().map((page) => page.getSize()),
    [{ width: 180, height: 240 }, { width: 190, height: 250 }, { width: 300, height: 400 }],
    "Merged PDF pages should preserve the selected file and page order."
  );
  await assert.rejects(
    () => mergePdfFiles([asFile("only.pdf", firstPdf)]),
    /at least two PDF files/
  );
  await assert.rejects(
    () => mergePdfFiles([asFile("first.pdf", firstPdf), asFile("broken.pdf", new Uint8Array([1, 2, 3]))]),
    /broken\.pdf.*damaged or password-protected/
  );

  console.log("PDF merge preserves page order and reports invalid selections.");
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
