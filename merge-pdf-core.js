const { PDFDocument } = require("pdf-lib");

async function mergePdfFiles(files) {
  if (!Array.isArray(files) || files.length < 2) {
    throw new Error("Choose at least two PDF files to merge.");
  }

  const mergedPdf = await PDFDocument.create();
  for (const file of files) {
    let sourcePdf;
    try {
      sourcePdf = await PDFDocument.load(await file.arrayBuffer());
    } catch (error) {
      const fileName = file.name || "A selected PDF";
      throw new Error(
        `${fileName} could not be opened. It may be damaged or password-protected.`,
        { cause: error }
      );
    }

    const pageIndices = sourcePdf.getPageIndices();
    if (pageIndices.length === 0) {
      throw new Error(`${file.name || "A selected PDF"} contains no pages.`);
    }
    const pages = await mergedPdf.copyPages(sourcePdf, pageIndices);
    pages.forEach((page) => mergedPdf.addPage(page));
  }

  return mergedPdf.save();
}

module.exports = { mergePdfFiles };
