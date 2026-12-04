# Prax document intelligence — alternatives and preliminary decision

# Current verification status — 4 December 2026

> This status update supersedes earlier statements in this research log that describe PDF.js vendor installation or browser integration as pending. Those statements are retained below as historical records of the work at that time.

- **Vendor package:** PDF.js 6.5.438 legacy main module, matching worker and Apache-2.0 licence are committed on `work/prax-foundation`. The vendor workflow verified the release archive SHA-256 before extraction.
- **Automated browser verification:** GitHub Actions run [47402219007](https://github.com/Celestial-arc/prax-academic-workbench/actions/runs/47402219007) completed successfully on Ubuntu 24.04 with Chromium 141. The browser loaded the local module and worker, uploaded a generated two-page text-native PDF, extracted two page-level source segments with expected text, reloaded the app, and confirmed the original document and source segments persisted in IndexedDB.
- **What this proves:** the implemented local PDF.js module-worker path and the tested upload → extraction → page-locator → IndexedDB persistence flow work in the tested Chromium environment.
- **What this does not prove:** broad browser/device compatibility, scanned-PDF OCR, encrypted/malformed/CID-font edge cases, large-file performance, backup/restore correctness for PDF files, or accessibility. These remain separate verification items.
- **Known platform warning:** the workflow emitted a Node.js 20 deprecation warning for upstream GitHub Actions v4 actions. It did not fail the test. Review action-version compatibility as part of CI maintenance.
- **Release decision:** do not describe PDF ingestion as fully production-validated yet. Keep this branch unmerged until the wider regression and compatibility review is complete.


**Research reviewed:** 3 December 2026  
**Implementation review:** 3 December 2026
**Status:** Preliminary research / architecture not yet locked  
**Scope:** User-owned learning materials, local extraction, source provenance, AI-assisted study outputs, storage and privacy.

### Follow-up verification — 4 December 2026

- Browser run [47403659860](https://github.com/Celestial-arc/prax-academic-workbench/actions/runs/47403659860) passed after adding a valid one-page PDF with an empty content stream. Chromium confirmed Prax reports the absence of selectable text and the OCR limitation while retaining the original for download.
- The earlier failure in run 47403202636 was caused by an invalid synthetic test fixture, not by the PDF.js adapter. The corrected fixture and test now exercise the intended no-text path.
- A further browser test is now being added for document-library backup/restore. It exports the library containing a two-page extracted PDF and a no-text PDF, imports the backup into a fresh browser context, and verifies that the original PDF and both extracted page segments survive. This test is pending; do not treat backup/restore as verified until it passes.

## 1. Product and workflow alternatives

| Alternative | Verified capabilities | Useful lesson for Prax | Trade-offs / gaps for Prax's direction |
|---|---|---|---|
| Google NotebookLM | Accepts user sources and generates source-grounded answers and study materials; Google describes inline citations that lead to supporting source material. [Google source-grounding and citations](https://blog.google/innovation-and-ai/technology/ai/notebooklm-google-ai/) · [Google's current product guide](https://services.google.com/fh/files/misc/quick_start_guide_to_google_ai.pdf) | Keep answers tied to the actual uploaded source and make citations navigable. | Hosted Google product and account-dependent; it is an alternative to learn from, not a required Prax dependency. |
| RemNote | PDF/file reader supports PDF, DOCX, PPTX and text formats; users can annotate and link notes/cards to source highlights. Free tier includes up to 3 annotated PDFs; AI learning features use credits and higher tiers are paid. [Reader workflow](https://help.remnote.com/en/articles/6690975-learning-from-pdfs-and-files-with-the-remnote-reader) · [Pricing](https://www.remnote.com/pricing) | Source-linked study objects and one workspace for reading, notes and revision are strong patterns. | Some reader and AI features are paid/credit-limited; Prax should not require a subscription. |
| Knowt | Supports uploads such as PDFs, slides and images to produce notes and flashcards; its free-plan guide says AI summarizers are limited to one summary per month. [Product overview](https://knowt.com/) · [Free-plan details](https://help.knowt.com/en/articles/16905163-what-s-included-in-the-free-plan-for-students) | Make upload-to-practice a short workflow, but keep generation limits and provider dependencies visible. | AI access is controlled by the service and plan; not a dependable local/offline foundation. |

## 2. Open-source extraction and OCR alternatives

| Technology | Verified capability / licence | Preliminary assessment |
|---|---|---|
| Mozilla PDF.js | Browser-based PDF parsing/rendering; Apache-2.0. [Repository](https://github.com/mozilla/pdf.js) · [Getting started](https://mozilla.github.io/pdf.js/getting_started/) | Strong candidate for text-native PDF page extraction and page-aware preview. |
| Mammoth.js | Browser can extract raw text from DOCX ArrayBuffer; BSD-2-Clause. [Documentation](https://github.com/mwilliamson/mammoth.js) | Candidate for DOCX paragraph extraction. Raw-text mode discards formatting; do not treat it as preserving page layout. The project warns that HTML conversion does not sanitise untrusted source documents. |
| @fefeding/pptx-parser | Browser and Node parser; can extract structured slide data; MIT. [Repository and usage](https://github.com/fefeding/pptx-parser) | Promising candidate for slide-level extraction and speaker notes. Validate parser coverage, bundle size, maintenance and sample decks before adoption. |
| Tesseract.js | Browser OCR engine; Apache-2.0. PDF OCR requires a separate PDF-to-image renderer such as PDF.js. [Tesseract.js FAQ](https://github.com/naptha/tesseract.js/blob/master/docs/faq.md) | Candidate for optional local OCR on scanned images. CPU/time and language-pack size need device testing. |
| Scribe.js | JavaScript text extraction/OCR for images and PDFs; AGPL-3.0. It supports text-native PDF extraction and OCR of image-based PDFs. [Project](https://github.com/scribeocr/scribe.js) · [Comparison and licence](https://github.com/scribeocr/scribe.js/blob/master/docs/scribe_vs_tesseract.md) | Technically attractive, but AGPL obligations conflict with a permissive/proprietary distribution unless Prax deliberately adopts AGPL or obtains a suitable commercial licence. Do not adopt by default. |
| Apache Tika | Server-side Java toolkit detects/extracts metadata and text from 1,000+ file types through a common interface. [Official site](https://tika.apache.org/) | Useful self-hosted/local-service alternative for broad format coverage, but adds a Java runtime/service and a larger deployment footprint. |

## 3. Storage alternatives and limitations

- **IndexedDB:** Suitable for structured records and Blob storage in the browser, works offline, but does not provide built-in synchronisation or full-text search. Browser storage is quota-managed and may be evicted; users can request persistent storage, but that is not a backup. [MDN quotas and eviction](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria) · [IndexedDB characteristics](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Basic_Terminology)
- **OPFS:** Provides an origin-private file system and can be more suitable for file-oriented or worker-based processing, but remains tied to browser-origin storage and can still be removed when site data is cleared. [MDN OPFS](https://developer.mozilla.org/en-US/docs/Web/API/File_System_API/Origin_private_file_system.)
- **Self-hosted storage/service:** Can provide encryption, accounts and cross-device sync, but requires a machine/server to run, maintain, back up and secure. It is not free of operational cost merely because the software is open source.

## 4. Facts versus assumptions

### Verified facts
- Existing browser storage is not a cross-device sync or backup system.
- IndexedDB is appropriate for larger structured browser-local data, but browser quotas and eviction policies vary.
- PDF.js, Mammoth.js and the selected PPTX parser have permissive licences as described above.
- Tesseract.js does not itself parse PDF documents; PDF rendering/extraction requires another component.
- RemNote, Knowt and NotebookLM demonstrate that users value upload-to-study workflows, source-linked outputs and citation review.

### Assumptions to validate
- Browser-first extraction will be fast enough on lower-powered Android phones and modest laptops.
- A single browser build can provide acceptable PDF, DOCX, PPTX and OCR coverage without a backend.
- Users will accept a separate optional local AI engine for advanced generation.
- The chosen PPTX parser will reliably extract real lecture decks, including tables, notes and unusual OOXML structures.

## 5. Preliminary direction — not final architecture approval

1. Keep Prax useful without any AI engine, hosted API, MCP server or paid inference service.
2. Keep file ingestion and deterministic extraction separate from AI generation.
3. Prefer local, permissively licensed parsers where their format coverage is adequate. Evaluate PDF.js, Mammoth.js and the MIT PPTX parser with real sample files before bundling.
4. Evaluate Tesseract.js as an optional local OCR path. Do not adopt AGPL Scribe.js by default.
5. Store extracted content as structured source segments, not one undifferentiated text blob. Each segment should retain document ID, page/slide/section locator, text, extraction method and (for OCR) confidence where available.
6. Require every generated summary, flashcard, worked example or question to carry source references. Unsupported answers must be flagged. Generated questions remain drafts until a user approves them for the question bank.
7. Treat browser IndexedDB as a prototype/local cache, not secure long-term storage. Design export/backup and a future optional self-hosted encrypted sync service before calling the library secure or multi-device.
8. No paid API or MCP integration is introduced by this direction.

## 6. Next verification gate

Before choosing parser versions or shipping them, test a representative corpus:
- text-native and scanned PDFs, including mixed documents;
- DOCX with headings, tables, lists and images;
- PPTX with text, tables, speaker notes and diagrams;
- images with clean print, skew, low contrast and multiple languages.

Record extraction completeness, page/slide mapping accuracy, processing time, memory use, mobile performance, licence obligations and failure handling. Keep original files untouched and make extraction repeatable.

## 7. Implementation update — native OOXML reader and parser selection

The first Office reader has been implemented in Prax as a small browser-native OOXML ZIP/XML extractor. It introduces no remote API, package manager, third-party runtime bundle or recurring service dependency.

- **DOCX:** reads `word/document.xml` and paragraph styles, producing heading/paragraph source segments. It preserves inline run order, but does not reproduce pagination or full Word layout.
- **PPTX:** follows the presentation's slide order and extracts text blocks from slide XML, assigning slide/text-block locators.
- **Safety boundaries:** rejects encrypted ZIP entries, ZIP64 files, unsupported compression, oversized archive entries and archives whose expanded content exceeds a fixed limit. The reader extracts XML text only; it does not execute document macros or render embedded content.
- **Known omissions:** DOCX headers/footers, footnotes, comments, tracked changes, floating text boxes and pagination are not represented. PPTX speaker notes, SmartArt semantics, chart labels, embedded objects and text inside images are not extracted. Images require a separate, explicit OCR stage.
- **Provenance:** extracted segments retain the source document ID, locator type/value, extraction method and timestamp. Extraction method and warnings are included in the portable document-library backup.

### Updated library comparison

| Library | Current evidence | Decision |
|---|---|---|
| PDF.js / `pdfjs-dist` | npm lists version 6.5.438, Apache-2.0, and Mozilla describes it as a browser PDF parser/renderer. [npm package](https://www.npmjs.com/package/pdfjs-dist) · [Mozilla releases](https://github.com/mozilla/pdf.js/releases) | Still the preferred PDF candidate. Do not load from a CDN at runtime; vendor a pinned, tested build and its matching worker locally before enabling extraction. |
| Mammoth.js | npm lists version 1.13.0 under BSD-2-Clause. Its browser API accepts an ArrayBuffer and supports raw-text extraction. [npm package](https://www.npmjs.com/package/mammoth) · [API types](https://github.com/mwilliamson/mammoth.js/blob/master/lib/index.d.ts) | Retain as a possible alternative/fallback for richer DOCX extraction, but not necessary for the initial text-only path. |
| `@fefeding/ppt-parser` | Repository documents browser support and MIT licensing. A third-party npm package index reports a 17.4 MB package size and very low weekly downloads at review time. [Repository](https://github.com/fefeding/pptx-parser) · [Package size/metadata](https://npm.io/package/%40fefeding/ppt-parser) | Do not bundle by default: package footprint and limited adoption are poor fits for a lightweight browser-first app until real-deck testing proves the value. The native OOXML text extractor is narrower but has no added runtime dependency. |

### Facts versus assumptions after implementation

**Verified by source inspection and code checks**
- The reader uses browser ZIP decompression and XML parsing APIs rather than uploading documents to a service.
- DOCX and PPTX extraction records are stored alongside the original file in IndexedDB.
- The selected document handoff carries the extracted text segments and their locators.
- The document-library backup preserves extracted segments and extraction metadata.

**Smoke-test evidence (3 December 2026)**
- Generated a small DOCX containing two heading levels and paragraphs, then extracted it through the new reader. Heading labels and paragraph text were returned.
- Generated a two-slide PPTX with text in title, body and text-box shapes, then extracted it in slide order with text-block locators.
- The test used Node's ZIP/decompression APIs and a lightweight XML DOM shim. It validates ZIP traversal, decompression and the reader's OOXML mapping for those fixtures, but it is not a browser integration test and does not establish compatibility with arbitrary Office files.

**Still requiring real-device/document validation**
- Compatibility of `DecompressionStream("deflate-raw")` across the full browser/device range Prax intends to support.
- Accuracy across complex DOCX/PPTX files created by Microsoft Office, LibreOffice, Google Slides and mobile editors.
- Performance and memory use on lower-powered Android devices.
- Whether the native OOXML extractor should be supplemented by Mammoth or a more complete PPTX parser.

**PDF remains unimplemented.** PDF.js is the selected candidate, but it must be bundled with a matching worker and tested locally. Scanned-PDF OCR remains a separate optional stage, not silently mixed into ordinary text extraction.


## 8. PDF.js release pin and dependency verification — 3 December 2026

The current upstream stable release is **PDF.js 6.5.438** (released 1 November 2026). The npm distribution reports Apache-2.0, zero runtime dependencies, and 6.5.438 as the latest tag. Mozilla's getting-started page also identifies 6.5.438 as the current stable prebuilt release.

- npm package/version/licence: https://www.npmjs.com/package/pdfjs-dist
- Mozilla stable release: https://github.com/mozilla/pdf.js/releases/tag/v6.5.438
- Mozilla getting started: https://mozilla.github.io/pdf.js/getting_started/
- Release archive metadata: the 6.5 MB generic distribution is listed with SHA-256 `fcbe9ba21d9911843e3502adc178a7f549a524a4055f887bedc942e5490c6ba1` by the SourceForge mirror. Treat this as a verification checksum, not as proof that the mirror is an upstream publisher.

### Security and compatibility note

A third-party advisory index reports CVE-2026-16633 (arbitrary JavaScript execution when opening a malicious PDF) as affecting versions >=5.6.83 and <6.2.108, with the fix in 6.2.108. The selected 6.5.438 release is outside that affected range. This does not eliminate the general risk of parsing untrusted PDFs; keep PDF.js updated and do not enable PDF scripting or execute document actions in Prax.

The 6.5.438 release notes include API-minor changes to rendering and text-layer behavior, so the integration should use only the documented display API needed for text extraction and be tested against the exact pinned worker. Never mix versions of the main module and worker.

### Implementation gate — dependency not yet vendored

The exact upstream prebuilt archive and matching worker still need to be placed in the repository as locally served assets. Runtime CDN loading is not acceptable. The current execution environment could not retrieve the npm/GitHub release archive, so no binary has been committed and PDF extraction remains **not implemented**. Do not add a loader that silently depends on a missing file or remote CDN.

When the archive is available, pin and record its checksum, include the matching main module and worker plus any required CMaps/standard-font/WASM assets, retain the upstream licence notices, and add a small adapter that:
1. loads only the locally bundled matching PDF.js build;
2. extracts text page-by-page using `getDocument`, `getPage` and `getTextContent`;
3. stores one source segment per page with locator type `page`, locator `Page N`, extraction method `pdfjs-6.5.438`, and timestamp;
4. treats an encrypted/password-protected file as a clear failed extraction state rather than repeatedly prompting or storing a password;
5. marks pages with no extractable text as empty/scanned candidates, without claiming OCR has occurred;
6. bounds page count, text size, processing time and memory pressure, and always destroys the PDF loading task/document after extraction;
7. validates text-native, mixed, scanned, malformed, truncated and encrypted PDFs, including page numbering and repeatability.

The library integration must preserve the original PDF Blob and use the existing IndexedDB source-segment store. OCR remains a separately requested operation with separately supplied local language assets.


## 6. PDF.js integration update — 3 December 2026

- The user supplied both the standard and legacy PDF.js 6.5.438 distribution archives. Both were inspected. The legacy distribution was selected for Prax's broad-browser compatibility target; its matching main module and worker are kept as a pair.
- `pdf.js` now provides lazy loading of the local PDF.js module, same-origin module-worker configuration, page-by-page text extraction, page-number source locators, password/invalid-file error messages, a 2,000-page safety ceiling and a 20 MB extracted-text ceiling. `documents.js` routes PDF uploads and retries through this module; `index.html` loads it before the document library.
- A two-page text-native PDF smoke fixture was extracted with the supplied legacy build under Node 22.16. The test returned the expected text separately for Page 1 and Page 2. This is a parser smoke test, not browser/device validation. The Prax `pdf.js` integration module was then exercised against the same fixture and returned `pdfjs-text` segments with `Page 1` and `Page 2` locators. An image-only PDF fixture was correctly rejected with the explicit scanned-PDF/OCR-not-included message. These tests ran in Node 22.16 using the supplied legacy distribution; they do not establish browser module-worker compatibility.
- A reduced vendor archive was prepared at `vendor/pdfjs/` containing `pdf.mjs`, its matching `pdf.worker.mjs`, and the Apache-2.0 licence. The archive deliberately excludes optional CMaps, standard-font data and WASM assets; some uncommon CID-font PDFs may have incomplete text extraction. OCR is not included.
- **Repository integration remains incomplete until the vendor directory is committed to the branch.** The current GitHub file-content workflow can update text files but cannot directly transfer the binary archive from the conversation sandbox. Do not describe PDF extraction as ready for users until those two matching modules are present at the expected paths and browser tests pass.
- Remaining validation: real browser loading of the module worker; Android Chrome and desktop Chromium/Firefox/Safari checks; multi-page PDFs; encrypted/password-protected PDFs; malformed PDFs; PDFs with CID fonts/CMaps; scanned PDFs; large/slow files; and IndexedDB backup/restore of PDF records.


## 6. PDF.js implementation update — 3 December 2026

### Implementation status
- Prax now has a local-only PDF extraction adapter in `pdf.js`. It dynamically imports `vendor/pdfjs/pdf.mjs` and points PDF.js at the matching local `vendor/pdfjs/pdf.worker.mjs`; no CDN is used.
- `documents.js` routes PDF uploads and extraction retries through this adapter. Each non-empty page becomes a source segment with a page locator (for example, `Page 3`), extraction method `pdfjs-text`, and an extraction timestamp.
- PDF text extraction is capped at 2,000 pages and 20 MiB of extracted text per document. The existing 50 MiB file-size limit remains.
- Password-protected and invalid PDFs produce explicit errors. A PDF with no selectable text is reported as likely scanned/image-only; OCR is not silently attempted.
- The selected source text passed to the AI workspace includes page locators because it uses the same source-segment handoff path.

### Build selection and validation
- The supplied PDF.js 6.5.438 legacy distribution was selected rather than the modern build for a wider browser compatibility target. The core library and matching worker must always come from the same exact distribution.
- Node 22.16 smoke test with the supplied two-page sample PDF: PDF.js parsed two pages and extracted selectable text from each, preserving page separation.
- Node 22.16 smoke test with the supplied one-page scanned sample: PDF.js found zero text characters, correctly exercising the scanned-PDF detection path.
- JavaScript syntax checks passed for the adapter and document-library integration.
- These are parser smoke tests only. Real browser module-worker loading, Android Chrome, desktop browser and varied real-world PDF corpus tests remain pending. Node emitted optional canvas/DOMMatrix warnings unrelated to text extraction; rendering has not been tested.

### Packaging requirement
- The vendor archive is prepared separately and contains `vendor/pdfjs/pdf.mjs`, `vendor/pdfjs/pdf.worker.mjs`, the Apache-2.0 licence and installation notes.
- Until the `vendor/` directory is actually committed into the repository, PDF extraction in a deployed Prax build will fail with an actionable missing-local-files message. The module adapter alone is not a complete deployed feature.
- Optional CMaps, standard-font data and WASM assets are not bundled in the prepared minimal package. Uncommon PDFs may need those resources; validate before broad release.

### Remaining validation
1. Add the matching vendor directory to the repository and verify deployed relative paths.
2. Run module-worker extraction in current Android Chrome and desktop Chromium/Firefox/Safari where supported.
3. Test encrypted PDFs, malformed PDFs, large PDFs, rotated pages, multi-column text, ligatures, embedded fonts and non-Latin text.
4. Evaluate optional OCR separately, with explicit user control, offline language data and device-performance measurements.


## 9. PDF.js vendor commit verification — 4 December 2026

- The manual GitHub Actions workflow **Vendor pinned PDF.js build** completed successfully (run [47395827012](https://github.com/Celestial-arc/prax-academic-workbench/actions/runs/47395827012)). It checked out `work/prax-foundation`, downloaded the PDF.js 6.5.438 legacy distribution, and verified the archive against the pinned SHA-256 before extraction.
- The workflow committed the matching files to `work/prax-foundation` in commit `40ece164` (`Vendor verified PDF.js 6.5.438 legacy build`): `vendor/pdfjs/pdf.mjs`, `vendor/pdfjs/pdf.worker.mjs`, and `vendor/pdfjs/LICENSE`.
- Repository reads independently confirmed all three files exist on the branch and are non-empty. The main module and worker are approximately 1.10 MB and 2.44 MB respectively; the licence is approximately 10 KB.
- The existing browser application wiring was reviewed: `index.html` loads `pdf.js` before `documents.js`; the adapter lazily imports the local module, configures the same-origin matching worker, extracts selectable text page by page, and returns `Page N` locators. PDF upload and retry paths call this adapter and preserve the original file in IndexedDB.
- **Validation status: dependency installation and repository wiring verified; real browser integration is not yet verified.** The available execution environment could not reach GitHub or launch the deployed branch in a browser. Do not treat the PDF feature as release-validated until a browser run confirms worker loading, page extraction, IndexedDB persistence and source-locator display.
- Remaining tests: Android Chrome and desktop Chromium/Firefox/Safari; multi-page and mixed text/image PDFs; encrypted/password-protected and malformed files; non-Latin/CID-font PDFs; large/slow documents; and retry/backup/restore behavior. Scanned PDFs remain unsupported until a separately scoped OCR implementation is selected and tested.
