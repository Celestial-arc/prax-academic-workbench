import { chromium } from "playwright";

const browser = await chromium.launch({ headless: true });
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

try {
  await checkViewport("desktop", { width: 1440, height: 900 });
  await checkViewport("mobile", { width: 390, height: 844 });
} finally {
  await browser.close();
}

if (failures.length) {
  console.error("PRAX CORE SMOKE TEST FAILED");
  failures.forEach(item => console.error(" - " + item));
  process.exit(1);
}
console.log("PASS: Overview rendered on desktop and mobile.");
console.log("PASS: every registered navigation destination rendered expected content.");
console.log("PASS: no uncaught browser runtime errors.");
console.log("PASS: no horizontal page overflow at tested viewport sizes.");
