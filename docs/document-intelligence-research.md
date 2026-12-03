# Prax document intelligence — alternatives and preliminary decision

**Research reviewed:** 3 December 2026  
**Status:** Preliminary research / architecture not yet locked  
**Scope:** User-owned learning materials, local extraction, source provenance, AI-assisted study outputs, storage and privacy.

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
