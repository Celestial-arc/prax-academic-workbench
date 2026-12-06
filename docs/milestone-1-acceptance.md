# Milestone 1 — Prax Core Stability Acceptance Report

**Assessment date:** 2026-12-06<br>
**Target branch:** `work/prax-foundation`  
**Reviewed application/test head:** `98dc358ba22a042c92721fcdea3bc52e3e23f252`<br>
**Pull request:** [#1 — Prax foundation](https://github.com/Celestial-arc/prax-academic-workbench/pull/1)  
**Decision:** **Not accepted for release — evidence and owner actions remain outstanding.**

**Branch relationship at review:** `main` and `work/prax-foundation` are diverged. At reviewed code head `98dc358ba22a042c92721fcdea3bc52e3e23f252`, GitHub compare reports the feature branch is 161 commits ahead and 2 commits behind `main` (main head `26031e15cfc5e2c40f5c928790af984021dc1684`; merge base `2fa5079164a3d4bd09828216652ce8a3ac1acdb0`). The two main-only commits add `.github/workflows/vendor-pdfjs.yml`; its baseline blob is identical on both branches, and the gap contains no application-code changes. This report update adds one documentation-only commit after the reviewed code head. PR #1 remains open, draft and unmerged. No branch synchronization or conflict resolution was attempted.

This report records the release-readiness evidence currently available. A passing automated test matrix is not equivalent to full device, deployment, accessibility, security, or owner acceptance.

## 1. Executive status

| Gate | Status | Evidence / outstanding work |
|---|---|---|
| Latest post-fix browser matrix | **Firefox passes; Chromium and WebKit fail** | GitHub Actions run #74 on the reviewed head: Chromium timed out finding the created course in the mobile topic picker; WebKit failed the malformed-workspace recovery-copy assertion. Later steps were skipped in both jobs |
| Navigation and academic workflows | Pass (automated) | Course/topic, notes, objectives, revision, question bank, assessment and planner flows |
| Responsive layout | Pass (automated emulation) | Desktop and 390×844 mobile viewport checks; real-device validation remains open |
| Document ingestion and extraction | Pass (automated, bounded) | Synthetic DOCX/PPTX fixtures and PDF.js text-native PDF fixtures; broad real-world corpus not established |
| Persistence and recovery | Pass (covered paths) | Invalid backup rejection, startup recovery copies, failed-save rollback, atomic IndexedDB writes and restore rollback tests |
| Keyboard and assistive technology | **Implemented; further validation open** | Semantic names, dialog behavior, focus management, editable-shortcut protection, live announcements and form-label association implemented; regression checks added. Manual screen-reader and automated accessibility audit remain open |
| Pre-merge fix regression tests | **Pass locally in Chromium; partial cross-browser CI** | The AI dialog regressions pass locally in Chromium and in the GitHub Firefox/WebKit jobs; Chromium's job stops earlier in the mobile workflow |
| CI event coverage | **Feature push verified; other event runs pending** | Run #74 was triggered by a feature-branch push and confirms `ai.js` is covered. No separate `pull_request` run was found for this head; the `main` push trigger is configured but was not exercised |
| Android device verification | **Not tested** | Requires a physical Android device and owner-run test session |
| GitHub Pages source and served commit | **Unverified** | Pages settings endpoint and live URL could not be independently inspected in this review |
| Owner acceptance / release approval | **Pending** | PR #1 remains draft and unmerged |

## 2. Automated verification evidence

The latest completed GitHub three-engine run before these fixes is [run #72](https://github.com/Celestial-arc/prax-academic-workbench/actions/runs/47505391173) on `9a999708a3afbbaab9009f7ae5f872cfd87b5c84`; Chromium, Firefox and WebKit passed. The previous accessibility and duplicate-restore regression suite passed in [run #71](https://github.com/Celestial-arc/prax-academic-workbench/actions/runs/47505089916) on `76f1022e62031407fc8ca97362d85dd71fd2d521`. Both runs predate commit `04bd4e94e3451b18350b3ec131336ed5db7ecb9d` and do not validate the pre-merge fixes.

The first post-fix GitHub workflow is [run #74](https://github.com/Celestial-arc/prax-academic-workbench/actions/runs/47692794795), event `push`, on code head `98dc358ba22a042c92721fcdea3bc52e3e23f252`. Firefox passed the core, workspace-functional and PDF/Office smoke steps. Chromium failed in `tests/core-smoke.mjs:314`: the mobile topic dialog did not expose the newly created course to Playwright's `selectOption` call. WebKit failed in `tests/core-smoke.mjs:168`: the malformed-workspace recovery-copy check failed after a normal save. Later steps were skipped in those two jobs; the matrix is not green.

On the same code head, all three browser test scripts passed locally in Chromium: `tests/core-smoke.mjs`, `tests/workspace-functional-smoke.mjs` and `tests/pdfjs-browser-smoke.mjs`. The local run used Playwright 1.56.1 and Node 24.22.3. Equivalent DOCX/PPTX fixtures were generated locally because the Windows Python launcher was unavailable; the checked-in Python fixture generator remains in the Ubuntu CI workflow. A focused WebKit run of the AI dialog focus/trap/Escape/restore regression also passed. The full Windows WebKit core suite stopped earlier at the existing main-dialog focus-restoration assertion, and local headless Firefox could not start because of a Windows graphics-compositor error; these local limitations do not replace the GitHub results in run #74.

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

The following issues were found in the initial review and have since been addressed in `index.html`, `app.js`, `documents.js` and `ai.js`. The CSS and visual layout were not changed.

### Fixes implemented

1. Primary icon-only navigation buttons now have explicit accessible names; the current destination is exposed with `aria-current="page"`.
2. The application modal now has dialog semantics and a programmatic title association.
3. Opening a dialog moves focus into it; Tab and Shift+Tab remain within it; closing with Cancel or Escape restores focus to the invoking control.
4. Escape closes the active Prax dialog only while it is open.
5. Ctrl/Cmd+K, Ctrl/Cmd+Z and Ctrl/Cmd+Y are ignored when focus is in an input, select, textarea, textbox or content-editable region.
6. Toast messages use a polite live status region.
7. Shared and inline form labels are associated with their corresponding controls.
8. The separate AI workspace dialog receives initial focus, traps Tab and Shift+Tab (including when focus is moved outside it), closes on Escape or its existing close/backdrop controls, and restores focus to the invoking control.

Regression coverage for the AI dialog has been added to `tests/core-smoke.mjs`. It passed locally in Chromium and in the GitHub Firefox and WebKit jobs on `98dc358ba22a042c92721fcdea3bc52e3e23f252`; the Chromium job failed earlier in the mobile workflow and did not reach these assertions. No manual screen-reader audit or axe-based scan has yet been completed.

### Keyboard behavior requiring further interactive validation

- Verify Tab and Shift+Tab order across all navigation, toolbars, dynamic lists, forms, dialogs and document preview actions.
- Verify that keyboard users can reach and activate all controls, including controls rendered after navigation or modal changes.
- Verify focus remains visible and is not obscured by overlays or responsive layout.
- Regression coverage currently verifies that Ctrl/Cmd+K is ignored in a focused input. Validate Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z, Ctrl/Cmd+Y and content-editable behavior manually and extend automated coverage where needed.
- Verify document preview, retry, backup and restore flows with keyboard only.
- Run automated accessibility scans and manual screen-reader checks against the implemented semantic fixes.

**Visual-preservation check:** the fixes change semantics and keyboard behavior only. No CSS or layout rules were changed. Confirm focus visibility and screen-reader behavior during the remaining manual validation.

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

### Document-library restore behavior

Document-library backup restore now uses **merge semantics**. Each original file is fingerprinted with SHA-256 and compared using filename, MIME type and content hash. Matching files already in the library are skipped; a confirmation explains how many new files will be added and how many duplicates will be skipped. Existing library records are never replaced or deleted by this operation. The backup format remains backward-compatible because missing fingerprints are calculated from the original file bytes during restore. A repeat-restore regression test is included in the browser suite.

The document-library interface now accurately states that PDF.js extracts selectable PDF text. Scanned PDFs and images still require OCR, which is not implemented.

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

The browser workflow now runs for pull requests targeting `main`, pushes to `main`, and pushes to `work/prax-foundation`; its push path filters include `ai.js`. Before this change it ran only manually and on feature-branch pushes, with no pull-request/main trigger and no `ai.js` path. The vendor workflow on `work/prax-foundation` now limits its target to that branch through both a single-choice dispatch input and runtime validation. Repository-level token permission is read-only, with `contents: write` granted only to the vendor job. The `main` copy remains unchanged until a later approved merge; do not run its currently broader workflow as though these branch-only restrictions already apply there.

The GitHub Pages settings endpoint was not available through the connected GitHub inspection interface, and the live Pages URL could not be fetched through the available web inspection path during this review. Therefore:
- The Pages publishing source (branch/folder or Actions workflow) is **not confirmed**.
- The exact commit currently served by the public URL is **not confirmed**.
- Do not claim that the feature branch is deployed.
- Do not merge or publish merely to resolve this uncertainty. First verify the Pages source and served build, then obtain explicit owner approval for any release action.

## 7. Required actions before Milestone 1 acceptance

- [ ] Owner performs the physical Android-device test sequence and records device model, Android version, browser version, viewport/orientation, results and defects.
- [ ] Confirm GitHub Pages publishing source and the exact served commit; verify the live application loads the expected entry point and assets.
- [x] Complete the three browser test scripts locally in Chromium on code head `98dc358ba22a042c92721fcdea3bc52e3e23f252`.
- [ ] Resolve the Chromium and WebKit failures in GitHub Actions run #74 and confirm a green full matrix.
- [ ] Run an automated accessibility audit and manual keyboard/screen-reader checks after the semantic fixes.
- [ ] Complete a documented backup/export/restore exercise on a real browser profile and verify both workspace and document-library backups independently.
- [ ] Re-run the full browser matrix after any approved changes.
- [ ] Review all known product limitations and decide which are acceptable for the intended release.
- [ ] Obtain explicit owner acceptance before marking the milestone accepted, converting the PR from draft, merging, or deploying.

## 8. Release control

As of the assessment date:
- PR #1 is open, draft, and unmerged.
- Pre-merge fixes and the cross-browser AI focus-restoration correction are committed on `work/prax-foundation` at code head `98dc358ba22a042c92721fcdea3bc52e3e23f252`. All three test scripts pass locally in Chromium; GitHub Actions run #74 passes Firefox but fails Chromium and WebKit as described above.
- No merge or deployment is authorized by this report.
- The existing visual design is to remain unchanged; no CSS/layout changes were made for the fixes.
- Milestone 1 is **not release-approved** until the outstanding actions above are completed and accepted.
