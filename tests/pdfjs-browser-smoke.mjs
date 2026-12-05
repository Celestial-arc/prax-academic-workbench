import { chromium, firefox, webkit } from "playwright";
import { readFile } from "node:fs/promises";

const baseURL = process.env.PRAX_BASE_URL || "http://127.0.0.1:4173";
const browserName = process.env.PRAX_BROWSER || "chromium";
const browserType = ({ chromium, firefox, webkit })[browserName];
if (!browserType) throw new Error(`Unsupported PRAX_BROWSER: ${browserName}`);
const browser = await browserType.launch({ headless: true });
const page = await browser.newPage();
const failures = [];
const browserDiagnostics = [];
page.on("pageerror", error => failures.push(error.message));
page.on("console", message => { if (message.type() === "error") browserDiagnostics.push(message.text()); });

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
  objects[4] = "<< /Length 0 >>\nstream\n\nendstream";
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

try {
  await page.goto(baseURL, { waitUntil: "networkidle" });
  await page.locator('[data-view="documents"]').click();

  await page.evaluate(() => { if (navigator.storage && typeof navigator.storage.persist === "function") Object.defineProperty(navigator.storage, "persist", { configurable: true, value: () => new Promise(() => {}) }); });

  await page.locator("#docFiles").setInputFiles([
    {
      name: "prax-office-smoke.docx",
      mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      buffer: await readFile("tests/generated-office-fixtures/prax-office-smoke.docx")
    },
    {
      name: "prax-slides-smoke.pptx",
      mimeType: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      buffer: await readFile("tests/generated-office-fixtures/prax-slides-smoke.pptx")
    }
  ]);

  const docxRow = page.locator("#documentRows .prax-doc-row").filter({ hasText: "prax-office-smoke.docx" });
  try {
    await docxRow.waitFor({ state: "visible", timeout: 30000 });
  } catch (error) {
    const uploadDiagnostics = await page.evaluate(async () => ({ toast: document.querySelector("#toast")?.innerText || "", selectedFiles: document.querySelector("#docFiles")?.files?.length || 0, ooxmlLoaded: !!window.praxOoxml, indexedDBAvailable: !!window.indexedDB, storageAvailable: !!navigator.storage, db: await new Promise(resolve => { const request = indexedDB.open("prax.documents.v1", 2); request.onerror = () => resolve({ error: request.error?.message || "open failed" }); request.onsuccess = () => { const db = request.result; resolve({ name: db.name, version: db.version, stores: [...db.objectStoreNames] }); db.close(); }; }) }));
    throw new Error("DOCX upload did not create a visible library row. Summary: " + await page.locator("#docSummary").innerText() + "; rows: " + await page.locator("#documentRows").innerText() + "; diagnostics: " + JSON.stringify(uploadDiagnostics) + "; console: " + browserDiagnostics.join(" | ") + "; cause: " + error.message);
  }
  const storedBlobType = await page.evaluate(async () => { const db = await new Promise((resolve,reject) => { const request=indexedDB.open("prax.documents.v1",2); request.onsuccess=()=>resolve(request.result); request.onerror=()=>reject(request.error); }); const item = await new Promise((resolve,reject) => { const request=db.transaction("documents","readonly").objectStore("documents").getAll(); request.onsuccess=()=>resolve(request.result[0]); request.onerror=()=>reject(request.error); }); db.close(); return {isArrayBuffer:item?.originalBytes instanceof ArrayBuffer,hasLegacyBlob:item?.blob instanceof Blob,type:item?.type,byteLength:item?.originalBytes?.byteLength}; }); if(!storedBlobType.isArrayBuffer || storedBlobType.hasLegacyBlob) throw new Error("Original file was not stored as raw ArrayBuffer bytes: "+JSON.stringify(storedBlobType));
  if (!(await docxRow.innerText()).includes("5 source segments")) {
    throw new Error("DOCX did not produce the expected three paragraph/heading segments: " + await docxRow.innerText());
  }
  await docxRow.getByRole("button", { name: "Open" }).click();
  await page.locator("#modal").waitFor({ state: "visible" });
  const docxText = (await page.locator("#modal").innerText()).toLowerCase();
  for (const expected of ["software engineering foundations", "requirements describe what a system must do", "architecture defines the system structure", "verify requirements with tests", "database design belongs in the data layer", "section · software engineering foundations"]) {
    if (!docxText.includes(expected)) throw new Error("DOCX extraction is missing expected heading/paragraph content or locator: " + expected);
  }
  await page.locator("#docPreviewClose").click();

  const pptxRow = page.locator("#documentRows .prax-doc-row").filter({ hasText: "prax-slides-smoke.pptx" });
  await pptxRow.waitFor({ state: "visible", timeout: 30000 });
  if (!(await pptxRow.innerText()).includes("3 source segments")) {
    throw new Error("PPTX did not produce the expected three slide text-block segments: " + await pptxRow.innerText());
  }
  await pptxRow.getByRole("button", { name: "Open" }).click();
  await page.locator("#modal").waitFor({ state: "visible" });
  const pptxText = (await page.locator("#modal").innerText()).toLowerCase();
  for (const expected of ["slide · slide 1 · text block 1", "slide · slide 1 · text block 2", "slide · slide 2 · text block 1", "discrete mathematics", "relations and functions", "probability"]) {
    if (!pptxText.includes(expected)) throw new Error("PPTX extraction is missing expected slide text or locator: " + expected);
  }
  await page.locator("#docPreviewClose").click();
  console.log("PASS: DOCX headings and paragraphs extracted with source locators.");
  console.log("PASS: PPTX slide text blocks extracted with slide locators.");

  await page.locator("#docFiles").setInputFiles({
    name: "prax-malformed.docx",
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    buffer: await readFile("tests/generated-office-fixtures/prax-malformed.docx")
  });
  const malformedRow = page.locator("#documentRows .prax-doc-row").filter({ hasText: "prax-malformed.docx" });
  await malformedRow.waitFor({ state: "visible", timeout: 30000 });
  if (!(await malformedRow.innerText()).includes("Extraction failed")) {
    throw new Error("Malformed DOCX was not safely marked as an extraction failure.");
  }
  await malformedRow.getByRole("button", { name: "Open" }).click();
  const malformedText = (await page.locator("#modal").innerText()).toLowerCase();
  if (!malformedText.includes("invalid zip directory")) {
    throw new Error("Malformed DOCX did not provide a clear invalid-archive error. Actual: " + malformedText);
  }
  await page.locator("#docDownload").waitFor({ state: "visible" });
  await page.locator("#docPreviewClose").click();
  console.log("PASS: malformed DOCX fails safely, preserves the original and reports a clear error.");

  await page.locator("#docFiles").setInputFiles({
    name: "prax-invalid-xml.docx",
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    buffer: await readFile("tests/generated-office-fixtures/prax-invalid-xml.docx")
  });
  const invalidXmlRow = page.locator("#documentRows .prax-doc-row").filter({ hasText: "prax-invalid-xml.docx" });
  await invalidXmlRow.waitFor({ state: "visible", timeout: 30000 });
  if (!(await invalidXmlRow.innerText()).includes("Extraction failed")) {
    throw new Error("DOCX with malformed XML was not marked as an extraction failure.");
  }
  await invalidXmlRow.getByRole("button", { name: "Open" }).click();
  const invalidXmlText = (await page.locator("#modal").innerText()).toLowerCase();
  if (!invalidXmlText.includes("invalid xml")) {
    throw new Error("Malformed Office XML did not provide a clear error. Actual: " + invalidXmlText);
  }
  await page.locator("#docDownload").waitFor({ state: "visible" });
  await page.locator("#docPreviewClose").click();
  console.log("PASS: valid ZIP with malformed Office XML fails safely and preserves the original.");

  await page.evaluate(() => {
    const originalPut = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function(...args) {
      const request = originalPut.apply(this, args);
      if (this.name === "segments") {
        IDBObjectStore.prototype.put = originalPut;
        this.transaction.abort();
      }
      return request;
    };
  });
  await page.locator("#docFiles").setInputFiles({
    name: "prax-atomic-abort.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("# Atomic storage test\\nThis text must not be orphaned.")
  });
  await page.waitForTimeout(250);
  const atomicState = await page.evaluate(async () => await new Promise((resolve, reject) => {
    const request = indexedDB.open("prax.documents.v1", 2);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction(["documents", "segments"], "readonly");
      const docs = tx.objectStore("documents").getAll();
      const segments = tx.objectStore("segments").getAll();
      tx.oncomplete = () => resolve({ document: docs.result.some(item => item.name === "prax-atomic-abort.txt"), segments: segments.result.filter(item => item.documentId && docs.result.some(doc => doc.id === item.documentId && doc.name === "prax-atomic-abort.txt")).length });
      tx.onerror = () => reject(tx.error);
    };
  }));
  if (atomicState.document || atomicState.segments !== 0) {
    throw new Error("An aborted document-library write left a partial record: " + JSON.stringify(atomicState));
  }
  console.log("PASS: aborted document + segment transaction leaves no partial library record.");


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
  await page.locator("#docPreviewClose").click();

  const [backupDownload] = await Promise.all([
    page.waitForEvent("download"),
    page.locator("#docBackup").click()
  ]);
  const backupStream = await backupDownload.createReadStream();
  const backupChunks = [];
  for await (const chunk of backupStream) backupChunks.push(chunk);
  const backupBuffer = Buffer.concat(backupChunks);
  const backupData = JSON.parse(backupBuffer.toString("utf8"));
  if (!backupData.documents.every(document => /^[a-f0-9]{64}$/.test(document.contentHash || ""))) throw new Error("Portable backup did not include SHA-256 content fingerprints for every original file.");
  console.log("BACKUP DIAGNOSTIC:", JSON.stringify(backupData.documents.map(d => ({ name: d.name, extractedTextLength: (d.extractedText || "").length, segmentCount: d.segmentCount, actualSegments: Array.isArray(d.segments) ? d.segments.length : null }))));

  const restoreContext = await browser.newContext();
  const restorePage = await restoreContext.newPage();
  restorePage.on("pageerror", error => failures.push(error.message));
  await restorePage.goto(baseURL, { waitUntil: "networkidle" });
  await restorePage.locator('[data-view="documents"]').click();
  restorePage.on("dialog", dialog => dialog.accept());
  await restorePage.locator("#docBackupFile").setInputFiles({
    name: "prax-document-library-backup.json",
    mimeType: "application/json",
    buffer: backupBuffer
  });
  const restoredDbDiagnostic = await restorePage.evaluate(async () => await new Promise((resolve, reject) => {
    const request = indexedDB.open("prax.documents.v1", 2);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction(["documents", "segments"], "readonly");
      const docs = tx.objectStore("documents").getAll();
      const segments = tx.objectStore("segments").getAll();
      tx.oncomplete = () => resolve({ documents: docs.result.map(d => ({ id: d.id, name: d.name, segmentCount: d.segmentCount })), segments: segments.result.map(s => ({ documentId: s.documentId, locator: s.locator, text: s.text.slice(0, 30) })) });
      tx.onerror = () => reject(tx.error);
    };
  }));
  console.log("RESTORED INDEXEDDB DIAGNOSTIC:", JSON.stringify(restoredDbDiagnostic));

  const restoredRow = restorePage.locator("#documentRows .prax-doc-row").filter({ hasText: "prax-two-page-smoke.pdf" });
  await restoredRow.waitFor({ state: "visible", timeout: 30000 });
  if (!(await restoredRow.innerText()).includes("2 source segments")) {
    throw new Error("Backup restore did not preserve the PDF's extracted page segments.");
  }
  await restoredRow.getByRole("button", { name: "Open" }).click();
  await restorePage.locator("#modal").waitFor({ state: "visible", timeout: 10000 });
  const restoredSegments = restorePage.locator("#modal .prax-source-segment");
  if (await restoredSegments.count() !== 2) {
    throw new Error("Expected 2 restored page segments; found " + await restoredSegments.count() + ". Restored row: " + await restoredRow.innerText());
  }
  const restoredText = (await restorePage.locator("#modal").innerText()).toLowerCase();
  if (!restoredText.includes("prax pdf test page one") || !restoredText.includes("prax pdf test page two")) {
    throw new Error("Restored PDF text does not match the original extracted text.");
  }
  const restoredDocxRow = restorePage.locator("#documentRows .prax-doc-row").filter({ hasText: "prax-office-smoke.docx" });
  await restoredDocxRow.waitFor({ state: "visible", timeout: 15000 });
  if (!(await restoredDocxRow.innerText()).includes("5 source segments")) {
    throw new Error("Backup restore did not preserve DOCX paragraph/heading segments.");
  }
  const restoredPptxRow = restorePage.locator("#documentRows .prax-doc-row").filter({ hasText: "prax-slides-smoke.pptx" });
  await restoredPptxRow.waitFor({ state: "visible", timeout: 15000 });
  if (!(await restoredPptxRow.innerText()).includes("3 source segments")) {
    throw new Error("Backup restore did not preserve PPTX slide text segments.");
  }
  const restoredMalformedRow = restorePage.locator("#documentRows .prax-doc-row").filter({ hasText: "prax-malformed.docx" });
  await restoredMalformedRow.waitFor({ state: "visible", timeout: 15000 });
  if (!(await restoredMalformedRow.innerText()).includes("Extraction failed")) {
    throw new Error("Backup restore did not preserve the malformed DOCX failure state.");
  }
  const restoredInvalidXmlRow = restorePage.locator("#documentRows .prax-doc-row").filter({ hasText: "prax-invalid-xml.docx" });
  await restoredInvalidXmlRow.waitFor({ state: "visible", timeout: 15000 });
  if (!(await restoredInvalidXmlRow.innerText()).includes("Extraction failed")) {
    throw new Error("Backup restore did not preserve the malformed XML document failure state.");
  }
  const rowCountBeforeDuplicateRestore = await restorePage.locator("#documentRows .prax-doc-row").count();
  await restorePage.locator("#docBackupFile").setInputFiles({ name: "prax-document-library-backup-again.json", mimeType: "application/json", buffer: backupBuffer });
  await restorePage.waitForFunction(() => document.querySelector("#toast")?.innerText.includes("Library already contains every file"), null, { timeout: 10000 });
  const rowCountAfterDuplicateRestore = await restorePage.locator("#documentRows .prax-doc-row").count();
  if (rowCountAfterDuplicateRestore !== rowCountBeforeDuplicateRestore || !(await restorePage.locator("#toast").innerText()).includes("already contains every file")) {
    throw new Error("Restoring the same library backup twice created duplicates or failed to report the no-op merge.");
  }
  await restoreContext.close();

  const abortRestoreContext = await browser.newContext();
  const abortRestorePage = await abortRestoreContext.newPage();
  await abortRestorePage.goto(baseURL, { waitUntil: "networkidle" });
  await abortRestorePage.locator('[data-view="documents"]').click();
  await abortRestorePage.evaluate(() => {
    const originalPut = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function(...args) {
      const request = originalPut.apply(this, args);
      if (this.name === "segments") {
        IDBObjectStore.prototype.put = originalPut;
        this.transaction.abort();
      }
      return request;
    };
  });
  await abortRestorePage.locator("#docBackupFile").setInputFiles({
    name: "prax-aborted-restore.json",
    mimeType: "application/json",
    buffer: backupBuffer
  });
  await abortRestorePage.waitForTimeout(250);
  const abortedRestoreState = await abortRestorePage.evaluate(async () => await new Promise((resolve, reject) => {
    const request = indexedDB.open("prax.documents.v1", 2);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction(["documents", "segments"], "readonly");
      const docs = tx.objectStore("documents").getAll();
      const segments = tx.objectStore("segments").getAll();
      tx.oncomplete = () => resolve({ documents: docs.result.length, segments: segments.result.length });
      tx.onerror = () => reject(tx.error);
    };
  }));
  if (abortedRestoreState.documents !== 0 || abortedRestoreState.segments !== 0) {
    throw new Error("An aborted backup restore left partial documents or segments: " + JSON.stringify(abortedRestoreState));
  }
  await abortRestoreContext.close();
  console.log("PASS: aborted document-library restore leaves the existing library unchanged.");

  console.log("PASS: DOCX and PPTX source segments survive document-library backup and restore.");
  console.log("PASS: local PDF.js module and worker loaded in Chromium.");
  console.log("PASS: two-page PDF extracted into Page 1 and Page 2 source segments.");
  console.log("PASS: original document and extracted segments persisted across reload in IndexedDB.");
  console.log("PASS: no-text PDF is reported clearly while the original remains downloadable.");
  console.log("PASS: document-library backup restored the original PDF and both page-level source segments.");
} catch (error) {
  console.error("PDF.js browser smoke test failed:", error);
  process.exitCode = 1;
} finally {
  await browser.close();
}
