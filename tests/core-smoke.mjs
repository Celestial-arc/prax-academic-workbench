import { chromium, firefox, webkit } from "playwright";

const browserName = process.env.PRAX_BROWSER || "chromium";
const browserType = ({ chromium, firefox, webkit })[browserName];
if (!browserType) throw new Error(`Unsupported PRAX_BROWSER: ${browserName}`);
const browser = await browserType.launch({ headless: true });
const failures = [];
const expectedViews = {
  home: "Good work starts with a clear view.",
  revision: "Four-pass revision",
  questions: "Question bank",
  assessments: "Assessments",
  planner: "Planner",
  documents: "Document library",
  trash: "Recently deleted",
  settings: "Settings"
};

async function checkViewport(name, viewport) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));

  await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
  await page.locator("#view").waitFor({ state: "visible" });
  const initialText = (await page.locator("#view").innerText()).trim();
  if (!initialText.includes(expectedViews.home)) {
    failures.push(`${name}: Overview did not render expected content. Actual text: ${initialText.slice(0, 240)}`);
  }

  for (const [view, expected] of Object.entries(expectedViews)) {
    const nav = page.locator(`.nav[data-view="${view}"]`);
    if (await nav.count()) {
      await nav.click();
      await page.waitForFunction(
        expected => document.querySelector("#view")?.innerText.includes(expected),
        expected,
        { timeout: 5000 }
      ).catch(() => failures.push(`${name}: ${view} view did not render "${expected}".`));
    } else {
      failures.push(`${name}: navigation control for "${view}" is missing.`);
    }
  }

  if (pageErrors.length) failures.push(`${name}: browser runtime errors: ${pageErrors.join(" | ")}`);

  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    document: document.documentElement.scrollWidth
  }));
  if (dimensions.document > dimensions.viewport + 2) {
    failures.push(`${name}: horizontal page overflow (${dimensions.document}px document vs ${dimensions.viewport}px viewport).`);
  }

  await context.close();
}



async function checkAccessibilityBasics() {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
  const unnamed = await page.locator(".rail button").evaluateAll(buttons =>
    buttons.filter(button => !(button.getAttribute("aria-label") || button.textContent.trim())).map(button => button.outerHTML)
  );
  if (unnamed.length) throw new Error("Icon-only navigation controls have no accessible names: " + unnamed.join(" "));
  const toast = page.locator("#toast");
  if (await toast.getAttribute("role") !== "status" || await toast.getAttribute("aria-live") !== "polite") {
    throw new Error("Toast region is not announced as a polite live status.");
  }
  const promptCalls = await page.evaluate(() => {
    window.__praxPromptCalls = 0;
    window.prompt = () => { window.__praxPromptCalls++; return ""; };
    return window.__praxPromptCalls;
  });
  await page.locator("#addCourse").click();
  const dialog = page.locator("#dialog");
  if (await dialog.getAttribute("role") !== "dialog" || await dialog.getAttribute("aria-modal") !== "true" ||
      !(await dialog.getAttribute("aria-labelledby"))) {
    throw new Error("The course editor is not exposed as a labelled modal dialog.");
  }
  await page.waitForFunction(() => document.activeElement?.id === "name");
  const labelForName = await page.locator('label').filter({ hasText: "Course name" }).getAttribute("for");
  if (labelForName !== "name") throw new Error("The Course name label is not associated with its input.");
  await page.locator("#submit").focus();
  await page.keyboard.press("Tab");
  if (await page.evaluate(() => document.activeElement?.id) !== "name") {
    throw new Error("Tab did not wrap from the last dialog control to the first.");
  }
  await page.keyboard.press("Shift+Tab");
  if (await page.evaluate(() => document.activeElement?.id) !== "submit") {
    throw new Error("Shift+Tab did not wrap from the first dialog control to the last.");
  }
  await page.locator("#name").focus();
  await page.keyboard.press("Control+K");
  if (await page.evaluate(() => window.__praxPromptCalls) !== promptCalls) {
    throw new Error("Quick Open shortcut hijacked typing while an input was focused.");
  }
  await page.keyboard.press("Escape");
  await page.locator("#modal").waitFor({ state: "hidden" });
  await page.waitForFunction(() => document.activeElement?.id === "addCourse");

  const aiOpen = page.locator("#praxAiOpen");
  await aiOpen.click();
  const aiDialog = page.locator(".prax-ai-dialog");
  if (await aiDialog.getAttribute("role") !== "dialog" || await aiDialog.getAttribute("aria-modal") !== "true" ||
      !(await aiDialog.getAttribute("aria-labelledby"))) {
    throw new Error("The AI workspace is not exposed as a labelled modal dialog.");
  }
  await page.waitForFunction(() => document.activeElement?.id === "praxAiClose");
  await page.locator("#praxAiUseNotes").focus();
  await page.keyboard.press("Tab");
  if (await page.evaluate(() => document.activeElement?.id) !== "praxAiClose") {
    throw new Error("Tab did not wrap from the last AI dialog control to the first.");
  }
  await page.keyboard.press("Shift+Tab");
  if (await page.evaluate(() => document.activeElement?.id) !== "praxAiUseNotes") {
    throw new Error("Shift+Tab did not wrap from the first AI dialog control to the last.");
  }
  await aiOpen.focus();
  await page.keyboard.press("Tab");
  if (await page.evaluate(() => document.activeElement?.id) !== "praxAiClose") {
    throw new Error("Tab escaped the AI dialog when focus was moved outside it.");
  }
  await page.keyboard.press("Escape");
  await aiDialog.waitFor({ state: "hidden" });
  await page.waitForFunction(() => document.activeElement?.id === "praxAiOpen");

  await aiOpen.click();
  await page.locator("#praxAiClose").click();
  await aiDialog.waitFor({ state: "hidden" });
  await page.waitForFunction(() => document.activeElement?.id === "praxAiOpen");

  await aiOpen.click();
  await page.locator("#praxAiBackdrop").click({ position: { x: 2, y: 2 } });
  await aiDialog.waitFor({ state: "hidden" });
  await page.waitForFunction(() => document.activeElement?.id === "praxAiOpen");
  await context.close();
}

async function checkCorruptWorkspaceRecovery() {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const corrupt = "{ this workspace JSON is damaged";
  await page.addInitScript(value => {
    localStorage.setItem("prax.workbench.v03", value);
  }, corrupt);
  await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
  const stored = await page.evaluate(() => ({
    primary: localStorage.getItem("prax.workbench.v03"),
    recovery: localStorage.getItem("prax.workbench.v03.recovery")
  }));
  if (stored.primary !== corrupt || stored.recovery !== corrupt) {
    throw new Error("Malformed startup workspace was not preserved in recovery storage.");
  }
  await page.locator("#homeAdd").click();
  await page.locator("#name").fill("Recovery Safety Test");
  await page.locator("#code").fill("RST101");
  await page.locator("#submit").click();
  await page.locator("#modal").waitFor({ state: "hidden" });
  const afterEdit = await page.evaluate(() => ({
    primary: localStorage.getItem("prax.workbench.v03"),
    recovery: localStorage.getItem("prax.workbench.v03.recovery")
  }));
  if (afterEdit.recovery !== corrupt || !JSON.parse(afterEdit.primary).courses.some(c => c.name === "Recovery Safety Test")) {
    throw new Error("A normal save overwrote or lost the preserved malformed workspace recovery copy.");
  }
  await context.close();

  const schemaContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const schemaPage = await schemaContext.newPage();
  const invalidSchema = JSON.stringify({ courses: [], questions: [] });
  await schemaPage.addInitScript(value => {
    localStorage.setItem("prax.workbench.v03", value);
  }, invalidSchema);
  await schemaPage.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
  const schemaStorage = await schemaPage.evaluate(() => ({
    primary: localStorage.getItem("prax.workbench.v03"),
    recovery: localStorage.getItem("prax.workbench.v03.recovery")
  }));
  if (schemaStorage.primary !== invalidSchema || schemaStorage.recovery !== invalidSchema) {
    throw new Error("Structurally invalid startup workspace was not preserved in recovery storage.");
  }
  await schemaContext.close();

  const repeatedContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const repeatedPage = await repeatedContext.newPage();
  const previousRecovery = "previous recovery copy must remain intact";
  const secondCorrupt = "{ a different damaged workspace";
  await repeatedPage.addInitScript(({ previousRecovery, secondCorrupt }) => {
    localStorage.setItem("prax.workbench.v03", secondCorrupt);
    localStorage.setItem("prax.workbench.v03.recovery", previousRecovery);
  }, { previousRecovery, secondCorrupt });
  await repeatedPage.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
  const repeatedStorage = await repeatedPage.evaluate(() => ({
    first: localStorage.getItem("prax.workbench.v03.recovery"),
    second: localStorage.getItem("prax.workbench.v03.recovery.2"),
    primary: localStorage.getItem("prax.workbench.v03")
  }));
  if (repeatedStorage.first !== previousRecovery || repeatedStorage.second !== secondCorrupt || repeatedStorage.primary !== secondCorrupt) {
    throw new Error("A later invalid startup workspace overwrote an earlier recovery copy or was not preserved separately.");
  }
  await repeatedContext.close();
}

async function checkRecoveryCopyFailure() {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const corrupt = "{ recovery storage is unavailable";
  await page.addInitScript(value => {
    localStorage.setItem("prax.workbench.v03", value);
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, storedValue) {
      if (key.startsWith("prax.workbench.v03.recovery")) {
        throw new DOMException("Quota exceeded", "QuotaExceededError");
      }
      return original.call(this, key, storedValue);
    };
  }, corrupt);
  await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
  const afterStartup = await page.evaluate(() => ({
    primary: localStorage.getItem("prax.workbench.v03"),
    recovery: localStorage.getItem("prax.workbench.v03.recovery")
  }));
  if (afterStartup.primary !== corrupt || afterStartup.recovery !== null) {
    throw new Error("Startup changed the original workspace when its recovery copy could not be written.");
  }
  await page.locator("#homeAdd").click();
  await page.locator("#name").fill("Must Remain Paused");
  await page.locator("#code").fill("MRP101");
  await page.locator("#submit").click();
  const afterEdit = await page.evaluate(() => ({
    primary: localStorage.getItem("prax.workbench.v03"),
    recovery: localStorage.getItem("prax.workbench.v03.recovery")
  }));
  if (afterEdit.primary !== corrupt || afterEdit.recovery !== null ||
      !(await page.locator("#modal").isVisible()) ||
      !(await page.locator("#toast").textContent()).includes("edits are paused to protect")) {
    throw new Error("Workspace edits were not paused after recovery-copy creation failed.");
  }
  await context.close();
}

async function checkSaveFailureRollback() {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
  const before = await page.evaluate(() => localStorage.getItem("prax.workbench.v03"));
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, value) {
      if (key === "prax.workbench.v03") throw new DOMException("Quota exceeded", "QuotaExceededError");
      return original.call(this, key, value);
    };
  });
  await page.locator("#homeAdd").click();
  await page.locator("#name").fill("Must Not Persist");
  await page.locator("#code").fill("MNP101");
  await page.locator("#submit").click();
  if (!(await page.locator("#modal").isVisible())) {
    throw new Error("The edit dialog closed even though workspace persistence failed.");
  }
  const after = await page.evaluate(() => localStorage.getItem("prax.workbench.v03"));
  if (after !== before || (await page.locator("#view").innerText()).includes("Must Not Persist")) {
    throw new Error("A failed save left an unpersisted edit visible or changed stored workspace data.");
  }
  await context.close();

  const directContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const directPage = await directContext.newPage();
  await directPage.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
  const directBefore = await directPage.evaluate(() => localStorage.getItem("prax.workbench.v03"));
  await directPage.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, value) {
      if (key === "prax.workbench.v03") throw new DOMException("Quota exceeded", "QuotaExceededError");
      return original.call(this, key, value);
    };
  });
  await directPage.locator('[data-view="revision"]').click();
  await directPage.locator('[data-pass="t1:0"]').click();
  const directAfter = await directPage.evaluate(() => localStorage.getItem("prax.workbench.v03"));
  const passButtonClass = await directPage.locator('[data-pass="t1:0"]').getAttribute("class");
  if (directAfter !== directBefore || passButtonClass?.includes("primary")) {
    throw new Error("A failed direct workspace save left an unpersisted revision change in memory or storage.");
  }
  await directContext.close();
}

async function checkMobileWorkflow() {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: browserName !== "firefox",
    hasTouch: true
  });
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });

  // Use the mobile-visible Overview action, not the desktop-only explorer sidebar.
  await page.locator("#homeAdd").click();
  await page.locator("#name").fill("Mobile Workflow Course");
  await page.locator("#code").fill("MWC101");
  await page.locator("#submit").click();
  await page.locator("#modal").waitFor({ state: "hidden" });
  if (!(await page.locator("#view").innerText()).includes("Mobile Workflow Course")) {
    throw new Error("Mobile course creation did not appear in the workspace.");
  }

  await page.locator("#addTopic").click();
  await page.locator("#course").selectOption({ label: "Mobile Workflow Course" });
  await page.locator("#name").fill("Mobile Topic");
  await page.locator("#submit").click();
  await page.locator("#modal").waitFor({ state: "hidden" });
  if (!(await page.locator("#view").innerText()).includes("Mobile Topic")) {
    throw new Error("Mobile topic creation did not open the new topic.");
  }

  const note = "Mobile browser workflow persistence check.";
  await page.locator("#notes").fill(note);
  await page.locator("#saveNotes").click();
  await page.reload({ waitUntil: "networkidle" });
  page.once("dialog", dialog => dialog.accept("Mobile Topic"));
  await page.locator("#quick").click();
  await page.locator("#notes").waitFor({ state: "visible" });
  if (!(await page.locator("#view").innerText()).includes("Mobile Topic")) {
    throw new Error("Quick Open did not reopen the created mobile topic.");
  }
  if (await page.locator("#notes").inputValue() !== note) {
    failures.push("mobile: notes did not persist after reload.");
  }
  if (pageErrors.length) failures.push("mobile workflow: runtime errors: " + pageErrors.join(" | "));
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    document: document.documentElement.scrollWidth
  }));
  if (dimensions.document > dimensions.viewport + 2) {
    failures.push(`mobile workflow: horizontal overflow (${dimensions.document}px vs ${dimensions.viewport}px).`);
  }
  console.log("PASS: mobile course creation, topic creation and Quick Open navigation work.");
  console.log("PASS: mobile topic notes persist across reload.");
  await context.close();
}

try {
  await checkViewport("desktop", { width: 1440, height: 900 });
  await checkViewport("mobile", { width: 390, height: 844 });
  await checkMobileWorkflow();
  await checkAccessibilityBasics();
  await checkCorruptWorkspaceRecovery();
  await checkRecoveryCopyFailure();
  await checkSaveFailureRollback();
} finally {
  await browser.close();
}

if (failures.length) {
  console.error("PRAX CORE SMOKE TEST FAILED");
  failures.forEach(item => console.error(" - " + item));
  process.exit(1);
}
console.log("PASS: Overview rendered on desktop and mobile.");
console.log("PASS: icon navigation names, live toast, labelled dialogs, AI dialog focus trap/Escape/restore and editable-shortcut protection.");
console.log("PASS: every registered navigation destination rendered expected content.");
console.log("PASS: no uncaught browser runtime errors.");
console.log("PASS: no horizontal page overflow at tested viewport sizes.");
console.log("PASS: malformed JSON and invalid-schema startup workspaces are preserved for recovery.");
console.log("PASS: workspace edits pause when a recovery copy cannot be created.");
console.log("PASS: failed local-storage writes do not close dialogs or leave unpersisted edits in the workspace.");
