# Milestone 1 — Prax Core Stability Acceptance Report

**Assessment date:** 2026-12-05  
**Target branch:** `work/prax-foundation`  
**Reviewed head:** `e6ac74c212af3f69ee707a25823dd10fd650847d`  
**Pull request:** [#1 — Prax foundation](https://github.com/Celestial-arc/prax-academic-workbench/pull/1)  
**Decision:** **Not accepted for release — evidence and owner actions remain outstanding.**

**Branch relationship at review:** `main` and `work/prax-foundation` are diverged. GitHub compare reports the feature branch is 141 commits ahead and 2 commits behind `main`; PR metadata currently reports `mergeable: false`. The two-commit integration gap must be investigated before merge readiness. No branch synchronization or conflict resolution was attempted in this review.

This report records the release-readiness evidence currently available. A passing automated test matrix is not equivalent to full device, deployment, accessibility, security, or owner acceptance.

## 1. Executive status

| Gate | Status | Evidence / outstanding work |
|---|---|---|
| Startup and core rendering | Pass (automated) | Playwright smoke coverage on Chromium, Firefox and WebKit |
| Navigation and academic workflows | Pass (automated) | Course/topic, notes, objectives, revision, question bank, assessment and planner flows |
| Responsive layout | Pass (automated emulation) | Desktop and 390×844 mobile viewport checks; real-device validation remains open |
| Document ingestion and extraction | Pass (automated, bounded) | Synthetic DOCX/PPTX fixtures and PDF.js text-native PDF fixtures; broad real-world corpus not established |
| Persistence and recovery | Pass (covered paths) | Invalid backup rejection, startup recovery copies, failed-save rollback, atomic IndexedDB writes and restore rollback tests |
| Keyboard and assistive technology | **Open** | Static source review found missing accessible names and modal focus/dialog behavior |
| Android device verification | **Not tested** | Requires a physical Android device and owner-run test session |
| GitHub Pages source and served commit | **Unverified** | Pages settings endpoint and live URL could not be independently inspected in this review |
| Owner acceptance / release approval | **Pending** | PR #1 remains draft and unmerged |

## 2. Automated verification evidence

The latest recorded three-engine run is [GitHub Actions run #47494122988](https://github.com/Celestial-arc/prax-academic-workbench/actions/runs/47494122988), on the reviewed head SHA above. Its conclusion is **success**.

The workflow runs:
- `tests/core-smoke.mjs`
- `tests/workspace-functional-smoke.mjs`
- `tests/pdfjs-browser-smoke.mjs`

The matrix covers Chromium, Firefox and WebKit. Covered behaviors include:
- Application startup, all registered navigation destinations, desktop and mobile-emulated viewport checks, horizontal overflow checks, and uncaught page errors.
- Course/topic creation, notes persistence, learning objectives, four-pass revision mastery, question creation, assessment submission, planner completion, and reload persistence.
- Workspace backup validation and restore safety, including malformed JSON, invalid schema, duplicate IDs and malformed assessment attempts.
- Preservation of corrupt startup data in separate recovery keys, including repeated recovery copies.
- Rollback when browser localStorage rejects a save.
- PDF.js module/worker loading, page-level text extraction, no-text PDF handling, IndexedDB persistence and document-library backup/restore.
- DOCX/PPTX text extraction, source locators, malformed Office input handling, and document-library backup/restore.
- Atomic document/segment writes and rollback after aborted IndexedDB writes.
- Extraction retry persistence safety.
- Upload progress when `navigator.storage.persist()` never resolves; the optional permission request must not block ingestion.

**Evidence boundary:** these are automated browser tests. Mobile viewport emulation is not Android Chrome testing. Synthetic Office fixtures and selected PDF fixtures do not establish compatibility with every real-world document.

## 3. Keyboard and accessibility review

A static review of `index.html`, `app.js`, and `documents.js` found the following issues. No source or visual changes were made during this review.

### Confirmed findings

1. **Icon-only primary navigation controls have no accessible names.** Several navigation buttons contain only glyphs. The document and trash controls have title attributes, but title-only naming is not a reliable substitute for explicit accessible names across assistive technologies.
2. **The application modal is not exposed as a complete dialog.** The modal container has no `role="dialog"`, `aria-modal="true"`, or programmatic association with its title.
3. **Modal focus management is missing.** Opening the modal does not move focus into it; focus is not trapped while open; closing it does not restore focus to the invoking control.
4. **Escape closes the modal globally.** The document-level key handler hides the modal on Escape without checking whether it is open or whether another nested interaction owns the key.
5. **Global shortcuts do not account for editable controls.** Ctrl/Cmd+K, Ctrl/Cmd+Z and Ctrl/Cmd+Y are handled at the document level without excluding inputs, textareas or content-editable regions. This can interfere with normal typing, text undo/redo and expected editor behavior.
6. **Toast messages have no live-region semantics.** Updates to the toast are not explicitly announced using an appropriate live region.
7. **Some dynamic form controls are not programmatically associated with labels.** The shared `field()` helper renders a `<label>` without a matching `for` attribute, and several inline labels precede controls without wrapping or association. Placeholders alone are insufficient.

### Keyboard behavior requiring further interactive validation

- Verify Tab and Shift+Tab order across all navigation, toolbars, dynamic lists, forms, dialogs and document preview actions.
- Verify that keyboard users can reach and activate all controls, including controls rendered after navigation or modal changes.
- Verify focus remains visible and is not obscured by overlays or responsive layout.
- Verify Ctrl/Cmd+K, Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z, Ctrl/Cmd+Y and Escape do not hijack typing in editable controls or conflict with browser/assistive-technology shortcuts; add regression coverage for focused inputs and textareas.
- Verify document preview, retry, backup and restore flows with keyboard only.
- Run automated accessibility scans and manual screen-reader checks after the owner approves semantic fixes.

**Owner decision required:** the findings can be addressed without changing the visual design, but they do change markup and interaction behavior. Do not implement these changes until the owner authorizes them. Preserve the existing UI.

## 4. Data recovery and persistence review

The current automated coverage provides evidence for the following paths:
- Malformed or invalid workspace data is validated before use. If it cannot be loaded, the original raw value is copied to a separate recovery key; if a recovery copy cannot be created, workspace writes are blocked.
- Repeated recovery attempts use a new recovery key rather than overwriting the earlier recovery copy.
- Invalid backup imports are rejected without changing the active workspace.
- Failed localStorage saves roll back the in-memory edit rather than presenting an unpersisted change as saved.
- Document records and extracted segments are committed atomically in IndexedDB.
- Aborted document upload/restore transactions do not leave partial records or orphan segments in the tested paths.
- Extraction retry applies new state to memory only after persistence succeeds.
- Existing Blob-based document records remain readable through the compatibility helper after original-file storage moved to ArrayBuffer.

### Remaining data-risk limitations

- Workspace JSON backup and document-library backup are separate exports.
- Browser-local data is not encrypted at rest, does not sync across devices, and can be cleared by the browser or user.
- The document-library portable backup has a 20 MB total original-file cap.
- Users must keep backups outside the browser profile and verify that they can restore them.
- This review did not conduct destructive testing against every browser storage quota, private-browsing mode, browser profile reset, device loss, or storage corruption scenario.

## 5. Functional and document-intelligence limitations

- Scanned PDFs and images require OCR; OCR is not implemented.
- DOCX/PPTX extraction is text-focused, not full-fidelity rendering. Comments, tracked changes, speaker notes, SmartArt, chart labels and image text are not covered by the current reader.
- Password-protected and ZIP64 Office archives are not supported by the lightweight reader.
- Local AI requires a separately installed compatible model server. Structured, provenance-backed generated learning objects and a review-and-approve workflow are not implemented.
- No account system, server database, secure multi-device vault, cloud sync, or native desktop/mobile package is included.
- Assessment percentage is an answer-completion score; automatic correctness marking for written responses is not implemented.
- Background reminders and push notifications are not implemented.

These are product-scope limitations, not claims of test failure. They must remain visible in release communication.

## 6. Deployment verification

The repository's current `main` head is `26031e15cfc5e2c40f5c928790af984021dc1684`. The feature branch contains the application entry point that loads the document-library, Office extraction, PDF.js and AI scripts. The previously inspected `main` entry point did not include those script references.

The GitHub Pages settings endpoint was not available through the connected GitHub inspection interface, and the live Pages URL could not be fetched through the available web inspection path during this review. Therefore:
- The Pages publishing source (branch/folder or Actions workflow) is **not confirmed**.
- The exact commit currently served by the public URL is **not confirmed**.
- Do not claim that the feature branch is deployed.
- Do not merge or publish merely to resolve this uncertainty. First verify the Pages source and served build, then obtain explicit owner approval for any release action.

## 7. Required actions before Milestone 1 acceptance

- [ ] Owner performs the physical Android-device test sequence and records device model, Android version, browser version, viewport/orientation, results and defects.
- [ ] Confirm GitHub Pages publishing source and the exact served commit; verify the live application loads the expected entry point and assets.
- [ ] Owner reviews and authorizes the proposed semantic accessibility fixes; then implement and test keyboard/focus behavior without visual redesign.
- [ ] Run automated accessibility checks and manual keyboard/screen-reader checks after fixes.
- [ ] Complete a documented backup/export/restore exercise on a real browser profile and verify both workspace and document-library backups independently.
- [ ] Re-run the full browser matrix after any approved changes.
- [ ] Review all known product limitations and decide which are acceptable for the intended release.
- [ ] Obtain explicit owner acceptance before marking the milestone accepted, converting the PR from draft, merging, or deploying.

## 8. Release control

As of the assessment date:
- PR #1 is open, draft, and unmerged.
- The reviewed feature-branch head is `e6ac74c212af3f69ee707a25823dd10fd650847d`.
- No merge or deployment is authorized by this report.
- The existing visual design is to remain unchanged.
- Milestone 1 is **not release-approved** until the outstanding actions above are completed and accepted.
