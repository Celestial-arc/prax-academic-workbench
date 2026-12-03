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
- Responsive desktop and mobile layouts; Ctrl/Cmd+K quick open.

## Important limitations
- Data lives in the current browser profile on the current device. GitHub Pages does not provide accounts or cross-device sync.
- Browser storage can be cleared. Export backups regularly.
- Assessment answers are collected, but automatic correctness marking is not implemented; written answers need manual marking. The assessment percentage is an answer-completion score, not a grade.
- Background reminders and push notifications are not implemented.
- No multi-user collaboration, authentication, server database, cloud sync, file attachment storage, or native desktop/mobile packages.
- Google Fonts is an optional external font request; the app remains usable without it.

## Data
Use **Backup** to export a JSON snapshot. Restore it from Settings. Keep a copy somewhere separate from the browser and repository.

## Project status
This is a working rebuild for hands-on evaluation, not a release-ready complete product. Further work should add proper assessment marking, question formats and options, scheduling/notification adapters, richer learning resources, robust data migrations, accessibility and automated tests.
