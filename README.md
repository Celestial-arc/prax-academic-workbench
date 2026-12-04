# Prax — Academic Workbench (GitHub Pages edition)

A local-first academic workspace prototype. No build step, package manager, backend, or API key is required.

## Run locally
Open `index.html` in a modern browser. For the best experience, use a local static server or GitHub Pages.

## Publish with GitHub Pages
1. Create a GitHub repository, e.g. `prax-academic-workbench`.
2. Upload the contents of this folder to the repository root (not the ZIP itself).
3. Open **Settings → Pages**.
4. Under **Build and deployment**, choose **Deploy from a branch**.
5. Select `main` and `/ (root)`, then Save.
6. Wait for GitHub Pages to publish and open the provided URL.

## Included in this edition
- Course and topic explorer; create courses and topics.
- Topic notes, learning objectives, worked-example records and resource links.
- Four-pass revision with sequential completion rules.
- Question bank CRUD and basic assessment creation/attempt workflow.
- Study task planner and completion tracking.
- Carbon Black, Forest Graphite, Carbon Arctic and Light Studio themes.
- Browser-local persistence and JSON backup/restore.
- Optional AI workspace: local compatible model connection (user-configured) and device Share handoff to installed AI apps. No paid hosted API, API key or MCP dependency.
- Personal document library using IndexedDB for local file storage; TXT/Markdown extraction is segmented by headings and paragraphs; DOCX paragraphs/headings and PPTX slide text are extracted locally with source locators. PDF.js 6.5.438 (legacy build) and its matching worker are now vendored locally; PDF text extraction is wired through page-number source segments. Automated Chromium browser integration has passed: the local module and worker loaded, a two-page PDF was extracted with page locators, and the original file plus extracted segments persisted across reload in IndexedDB. Android Chrome and other desktop browsers remain unverified. Selected source segments can be handed to the optional AI workspace, and a portable JSON backup/restore flow preserves original files, extracted segments and extraction metadata.
- Preliminary document-intelligence alternatives research and extraction architecture notes in [docs/document-intelligence-research.md](docs/document-intelligence-research.md).
- Responsive desktop and mobile layouts; Ctrl/Cmd+K quick open.

## Important limitations
- Data lives in the current browser profile on the current device. GitHub Pages does not provide accounts or cross-device sync.
- Browser storage can be cleared. Export backups regularly.
- Assessment answers are collected, but automatic correctness marking is not implemented; written answers need manual marking. The assessment percentage is an answer-completion score, not a grade.
- Background reminders and push notifications are not implemented.
- No multi-user collaboration, authentication, server database, cloud sync, or native desktop/mobile packages.
- The document library is local to one browser profile and is not encrypted at rest. Browser data can be cleared. A portable JSON library backup/restore is available but is capped at 20 MB total original file data per backup to limit browser memory pressure; keep original files and separate backups too. TXT/Markdown and DOCX/PPTX currently have local text extraction. The PDF.js 6.5.438 legacy main module, matching worker and Apache-2.0 licence are committed under `vendor/pdfjs/` on the active `work/prax-foundation` branch. Text-native PDFs can be extracted page by page when this branch is served. The local module-worker path has passed automated Chromium validation; Android Chrome and Firefox/Safari compatibility remain pending. Scanned PDFs and images still need OCR, which is not implemented. The lightweight OOXML reader does not preserve full Office layout, speaker notes, SmartArt, chart labels or image text.
- Local AI requires a separately installed compatible local model server. Prax only connects to localhost/private-LAN addresses; browser CORS and network security rules may require configuration. No model is bundled or downloaded automatically.
- Share-to-AI uses the device/browser share sheet when supported; external AI apps manage their own privacy and responses must be pasted back manually. The handoff shares the visible workspace and, when selected, extracted TXT/Markdown/DOCX/PPTX source segments as plain text with locators; it does not attach the original files.
- The local AI bridge can receive selected extracted source segments and their available locators, including DOCX paragraph and PPTX slide/text-block locators. PDF page segments are available on the active implementation branch with the matching PDF.js vendor files committed. The bridge is still an early integration layer: structured generated study objects, validated source citations, and a review-and-approve flow for question-bank drafts are not implemented.
- Google Fonts is an optional external font request; the app remains usable without it.

## Data
Use **Backup** to export a JSON snapshot. Restore it from Settings. Keep a copy somewhere separate from the browser and repository.

## Project status
This is a working rebuild for hands-on evaluation, not a release-ready complete product. Further work should add optional OCR for scanned PDFs/images, encryption and secure cross-device storage, reviewable AI-generated learning objects, richer assessment marking, scheduling/notification adapters, robust data migrations, accessibility and automated tests.
