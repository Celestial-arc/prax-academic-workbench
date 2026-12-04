import { chromium } from "playwright";

const baseURL = process.env.PRAX_BASE_URL || "http://127.0.0.1:4173";
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
const failures = [];
page.on("pageerror", error => failures.push(error.message));

function makeTwoPagePdf() {
  const objects = [];
  const stream1 = "BT /F1 18 Tf 72 720 Td (PRAX PDF TEST PAGE ONE) Tj ET";
  const stream2 = "BT /F1 18 Tf 72 720 Td (PRAX PDF TEST PAGE TWO) Tj ET";
  objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objects[2] = "<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>";
  objects[3] = "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 6 0 R >>";
  objects[4] = "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 7 0 R >>";
  objects[5] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>";
  objects[6] = `<< /Length ${Buffer.byteLength(stream1, "latin1")} >>\nstream\n${stream1}\nendstream`;
  objects[7] = `<< /Length ${Buffer.byteLength(stream2, "latin1")} >>\nstream\n${stream2}\nendstream`;
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (let i = 1; i < objects.length; i++) {
    offsets[i] = Buffer.byteLength(pdf, "latin1");
    pdf += `${i} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefOffset = Buffer.byteLength(pdf, "latin1");
  pdf += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let i = 1; i < objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, "latin1");
}

function makeBlankPdf() {
  const objects = [];
  objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objects[2] = "<< /Type /Pages /Kids [3 0 R] /Count 1 >>";
  objects[3] = "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /ProcSet [/PDF /Text] >> /Contents 4 0 R >>";
  objects[4] = "<< /Length 0 >>\\nstream\\n\\nendstream";
  let pdf = "%PDF-1.4\\n";
  const offsets = [0];
  for (let i = 1; i < objects.length; i++) {
    offsets[i] = Buffer.byteLength(pdf, "latin1");
    pdf += `${i} 0 obj\\n${objects[i]}\\nendobj\\n`;
  }
  const xrefOffset = Buffer.byteLength(pdf, "latin1");
  pdf += `xref\\n0 ${objects.length}\\n0000000000 65535 f \\n`;
  for (let i = 1; i < objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \\n`;
  }
  pdf += `trailer\\n<< /Size ${objects.length} /Root 1 0 R >>\\nstartxref\\n${xrefOffset}\\n%%EOF\\n`;
  return Buffer.from(pdf, "latin1");
}

try {
  await page.goto(baseURL, { waitUntil: "networkidle" });
  await page.locator('[data-view="documents"]').click();
  await page.locator("#docFiles").setInputFiles({
    name: "prax-two-page-smoke.pdf",
    mimeType: "application/pdf",
    buffer: makeTwoPagePdf()
  });

  const row = page.locator("#documentRows .prax-doc-row").filter({ hasText: "prax-two-page-smoke.pdf" });
  await row.waitFor({ state: "visible", timeout: 30000 });
  await row.getByRole("button", { name: "Open" }).click();

  const modal = page.locator("#modal");
  await modal.waitFor({ state: "visible" });
  const segments = modal.locator(".prax-source-segment");
  if (await segments.count() !== 2) {
    throw new Error(`Expected 2 page segments; found ${await segments.count()}.`);
  }
  const text = (await modal.innerText()).toLowerCase();
  for (const expected of ["page · page 1", "page · page 2", "prax pdf test page one", "prax pdf test page two"]) {
    if (!text.includes(expected)) throw new Error(`Missing expected extracted content: ${expected}. Actual modal text: ${text}`);
  }
  if (failures.length) throw new Error("Browser runtime errors: " + failures.join(" | "));

  await page.reload({ waitUntil: "networkidle" });
  await page.locator('[data-view="documents"]').click();
  const persistedRow = page.locator("#documentRows .prax-doc-row").filter({ hasText: "prax-two-page-smoke.pdf" });
  await persistedRow.waitFor({ state: "visible", timeout: 15000 });
  if (!(await persistedRow.innerText()).includes("2 source segments")) {
    throw new Error("The document and its extracted source segments were not persisted in IndexedDB.");
  }
  await persistedRow.getByRole("button", { name: "Open" }).click();
  await page.locator("#modal .prax-source-segment").nth(1).waitFor({ state: "visible" });
  await page.locator("#docPreviewClose").click();

  await page.locator("#docFiles").setInputFiles({
    name: "prax-blank-page.pdf",
    mimeType: "application/pdf",
    buffer: makeBlankPdf()
  });
  const blankRow = page.locator("#documentRows .prax-doc-row").filter({ hasText: "prax-blank-page.pdf" });
  await blankRow.waitFor({ state: "visible", timeout: 30000 });
  if (!(await blankRow.innerText()).includes("Extraction failed")) {
    throw new Error("A PDF with no selectable text was not marked as an extraction failure.");
  }
  await blankRow.getByRole("button", { name: "Open" }).click();
  const blankModalText = (await page.locator("#modal").innerText()).toLowerCase();
  if (!blankModalText.includes("no selectable text") || !blankModalText.includes("ocr is not included")) {
    throw new Error("The no-text PDF did not explain the OCR limitation. Actual modal text: " + blankModalText);
  }
  await page.locator("#docDownload").waitFor({ state: "visible" });

  console.log("PASS: local PDF.js module and worker loaded in Chromium.");
  console.log("PASS: two-page PDF extracted into Page 1 and Page 2 source segments.");
  console.log("PASS: original document and extracted segments persisted across reload in IndexedDB.");
  console.log("PASS: no-text PDF is reported clearly while the original remains downloadable.");
} catch (error) {
  console.error("PDF.js browser smoke test failed:", error);
  process.exitCode = 1;
} finally {
  await browser.close();
}
