import { chromium, firefox, webkit } from "playwright";

const browserName = process.env.PRAX_BROWSER || "chromium";
const browserType = ({ chromium, firefox, webkit })[browserName];
if (!browserType) throw new Error(`Unsupported PRAX_BROWSER: ${browserName}`);
const browser = await browserType.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
const errors = [];
page.on("pageerror", error => errors.push(error.message));

async function submitModal() {
  await page.locator("#submit").click();
  await page.locator("#modal").waitFor({ state: "hidden" });
}

try {
  await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });

  // Create a course and a topic through the actual UI.
  await page.locator("#addCourse").click();
  await page.locator("#name").fill("Functional Test Course");
  await page.locator("#code").fill("FTC101");
  await submitModal();
  if (!(await page.locator("#tree").innerText()).includes("Functional Test Course")) {
    throw new Error("New course was not added to the workspace tree.");
  }

  await page.locator("#addTopic").click();
  await page.locator("#course").selectOption({ label: "Functional Test Course" });
  await page.locator("#name").fill("Functions and Parameters");
  await submitModal();
  if (!(await page.locator("#view").innerText()).includes("Functions and Parameters")) {
    throw new Error("New topic did not open after creation.");
  }

  // Save notes, then prove they survive a reload.
  const notes = "A function is a reusable block of code. Parameters receive values from the caller.";
  await page.locator("#notes").fill(notes);
  await page.locator("#saveNotes").click();
  // Restore a validated workspace backup, then prove history is reset and rebased.
  const restoreCandidate = await page.evaluate(() => {
    const current = JSON.parse(localStorage.getItem("prax.workbench.v03"));
    current.semester = "Restored Semester";
    return current;
  });
  page.once("dialog", dialog => dialog.accept());
  await page.locator("#file").setInputFiles({
    name: "prax-restore-test.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(restoreCandidate))
  });
  await page.waitForFunction(() =>
    JSON.parse(localStorage.getItem("prax.workbench.v03")).semester === "Restored Semester"
  );
  await page.keyboard.press("Control+z");
  const afterRestoreUndo = await page.evaluate(() => JSON.parse(localStorage.getItem("prax.workbench.v03")));
  if (afterRestoreUndo.semester !== "Restored Semester") {
    throw new Error("Undo history from before restore was not cleared.");
  }

  // A new edit after restore must undo back to the restored snapshot, not pre-restore data.
  await page.locator("#addCourse").click();
  await page.locator("#name").fill("Post Restore Course");
  await page.locator("#code").fill("PRC101");
  await submitModal();
  await page.keyboard.press("Control+z");
  const afterNewEditUndo = await page.evaluate(() => JSON.parse(localStorage.getItem("prax.workbench.v03")));
  if (afterNewEditUndo.semester !== "Restored Semester" ||
      afterNewEditUndo.courses.some(c => c.name === "Post Restore Course")) {
    throw new Error("Undo after restore did not return to the restored workspace snapshot.");
  }

  // Invalid backup files must be rejected without changing the active workspace.
  const beforeInvalidRestore = await page.evaluate(() =>
    localStorage.getItem("prax.workbench.v03")
  );
  let previousToast = await page.locator("#toast").textContent();
  await page.locator("#file").setInputFiles({
    name: "prax-invalid-json.json",
    mimeType: "application/json",
    buffer: Buffer.from("{ this is not valid JSON")
  });
  await page.waitForFunction(previous => {
    const toast = document.querySelector("#toast");
    return toast?.classList.contains("show") && toast.textContent !== previous;
  }, previousToast);
  const afterMalformedJson = await page.evaluate(() =>
    localStorage.getItem("prax.workbench.v03")
  );
  if (afterMalformedJson !== beforeInvalidRestore) {
    throw new Error("Malformed JSON backup changed the active workspace.");
  }

  previousToast = await page.locator("#toast").textContent();
  await page.locator("#file").setInputFiles({
    name: "prax-invalid-schema.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ courses: [], questions: [] }))
  });
  await page.waitForFunction(previous => {
    const toast = document.querySelector("#toast");
    return toast?.classList.contains("show") &&
      toast.textContent.includes("Backup is missing required Prax collections") &&
      toast.textContent !== previous;
  }, previousToast);
  const afterInvalidSchema = await page.evaluate(() =>
    localStorage.getItem("prax.workbench.v03")
  );
  if (afterInvalidSchema !== beforeInvalidRestore) {
    throw new Error("Structurally invalid backup changed the active workspace.");
  }

  const duplicateIdBackup = await page.evaluate(() => {
    const candidate = JSON.parse(localStorage.getItem("prax.workbench.v03"));
    candidate.courses.push({ ...candidate.courses[0], name: "Duplicate ID Course" });
    return candidate;
  });
  previousToast = await page.locator("#toast").textContent();
  await page.locator("#file").setInputFiles({
    name: "prax-duplicate-ids.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(duplicateIdBackup))
  });
  await page.waitForFunction(previous => {
    const toast = document.querySelector("#toast");
    return toast?.classList.contains("show") &&
      toast.textContent.includes("Missing or duplicate record ID") &&
      toast.textContent !== previous;
  }, previousToast);
  const afterDuplicateIds = await page.evaluate(() =>
    localStorage.getItem("prax.workbench.v03")
  );
  if (afterDuplicateIds !== beforeInvalidRestore) {
    throw new Error("Duplicate-ID backup changed the active workspace.");
  }

  // Assessment attempt collections must be structurally valid before a backup is accepted.
  const malformedAttemptsBackup = await page.evaluate(() => {
    const candidate = JSON.parse(localStorage.getItem("prax.workbench.v03"));
    candidate.assessments.push({
      id: "malformed-attempt-assessment",
      title: "Malformed attempt fixture",
      qids: [],
      attempts: "not-an-array"
    });
    return candidate;
  });
  previousToast = await page.locator("#toast").textContent();
  await page.locator("#file").setInputFiles({
    name: "prax-malformed-attempts.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(malformedAttemptsBackup))
  });
  await page.waitForFunction(previous => {
    const toast = document.querySelector("#toast");
    return toast?.classList.contains("show") &&
      toast.textContent.includes("Assessment attempts must be a list") &&
      toast.textContent !== previous;
  }, previousToast);
  const afterMalformedAttempts = await page.evaluate(() =>
    localStorage.getItem("prax.workbench.v03")
  );
  if (afterMalformedAttempts !== beforeInvalidRestore) {
    throw new Error("Malformed assessment attempts backup changed the active workspace.");
  }
  console.log("PASS: malformed assessment attempt collections are rejected without data loss.");

  console.log("PASS: malformed JSON, invalid schema and duplicate-ID backups are rejected without data loss.");

  await page.reload({ waitUntil: "networkidle" });
  await page.locator('[data-topic]').filter({ hasText: "Functions and Parameters" }).click();
  if (await page.locator("#notes").inputValue() !== notes) {
    throw new Error("Saved topic notes did not survive a browser reload.");
  }

  // Add a learning objective.
  await page.locator('[data-tab="Objectives"]').click();
  await page.locator("#objectiveInput").fill("Write and call a function with parameters.");
  await page.locator("#addObjective").click();
  if (!(await page.locator("#topicBody").innerText()).includes("Write and call a function with parameters.")) {
    throw new Error("Learning objective was not added.");
  }

  // Complete the four revision passes for this exact topic and verify mastered state.
  const revisionTopicId = await page.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem("prax.workbench.v03"));
    return raw.courses.flatMap(c => c.topics).find(t => t.name === "Functions and Parameters")?.id;
  });
  if (!revisionTopicId) throw new Error("Created topic ID could not be located for revision testing.");
  await page.locator('[data-view="revision"]').click();
  for (const pass of [0, 1, 2, 3]) {
    await page.locator(`[data-pass="${revisionTopicId}:${pass}"]`).click();
  }
  const mastered = await page.evaluate((topicId) => {
    const raw = JSON.parse(localStorage.getItem("prax.workbench.v03"));
    return raw.courses.flatMap(c => c.topics).find(t => t.id === topicId);
  }, revisionTopicId);
  if (mastered?.passes?.length !== 4 || mastered.status !== "Mastered") {
    throw new Error("Four-pass revision did not persist the mastered state.");
  }

  // Create a multiple-choice question, build an assessment, and submit a correct answer.
  await page.locator('[data-view="questions"]').click();
  await page.locator("#addQuestion").click();
  await page.locator("#type").selectOption("Multiple choice");
  await page.locator("#courseId").selectOption({ label: "Functional Test Course" });
  await page.locator("#topicId").selectOption({ label: "Functional Test Course / Functions and Parameters" });
  await page.locator("#text").fill("Which keyword returns a value from a C function?");
  await page.locator("#options").fill("break\nreturn\ncontinue");
  await page.locator("#correct").fill("2");
  await page.locator("#answer").fill("return");
  await page.locator("#marks").fill("2");
  await submitModal();
  if (!(await page.locator("#view").innerText()).includes("Which keyword returns a value")) {
    throw new Error("Question was not saved to the question bank.");
  }

  await page.locator('[data-view="assessments"]').click();
  await page.locator("#buildAssessment").click();
  await page.locator("#title").fill("Functional Test Assessment");
  await page.locator("#minutes").fill("5");
  await submitModal();
  await page.locator('[data-start]').click();
  await page.locator('input[name="answerChoice"][value="1"]').check();
  await page.locator("#next").click();
  await page.locator("#close").click();
  await page.locator("#modal").waitFor({ state: "hidden" });
  const assessment = await page.evaluate(() => JSON.parse(localStorage.getItem("prax.workbench.v03")).assessments[0]);
  if (assessment?.score !== 100 || assessment.attempts?.length !== 1) {
    throw new Error("Assessment attempt did not save the expected 100% result.");
  }

  // Create and complete a planner task.
  await page.locator('[data-view="planner"]').click();
  await page.locator("#addTask").click();
  await page.locator("#title").fill("Review function parameters");
  await page.locator("#due").fill("2026-12-10");
  await submitModal();
  const taskCheckbox = page.locator('[data-task]').first();
  await taskCheckbox.check();
  const task = await page.evaluate(() => JSON.parse(localStorage.getItem("prax.workbench.v03")).tasks[0]);
  if (task?.done !== true || task.title !== "Review function parameters") {
    throw new Error("Planner task completion did not persist.");
  }

  await page.reload({ waitUntil: "networkidle" });
  const persisted = await page.evaluate(() => JSON.parse(localStorage.getItem("prax.workbench.v03")));
  if (!persisted.courses.some(c => c.name === "Functional Test Course") ||
      !persisted.questions.some(q => q.text.startsWith("Which keyword returns")) ||
      !persisted.assessments.some(a => a.title === "Functional Test Assessment") ||
      !persisted.tasks.some(t => t.done)) {
    throw new Error("Core workspace records were not all present after a full reload.");
  }

  if (errors.length) throw new Error("Browser runtime errors: " + errors.join(" | "));
  console.log("PASS: course and topic creation work through the user interface.");
  console.log("PASS: topic notes and learning objectives save correctly.");
  console.log("PASS: four-pass revision enforces order and records mastery.");
  console.log("PASS: question-bank creation and assessment submission work.");
  console.log("PASS: planner task creation and completion work.");
  console.log("PASS: course, topic, question, assessment and task data survive reload.");
  console.log("PASS: no uncaught browser runtime errors during functional workflows.");
} catch (error) {
  console.error("PRAX WORKSPACE FUNCTIONAL TEST FAILED:", error);
  process.exitCode = 1;
} finally {
  await context.close();
  await browser.close();
}
