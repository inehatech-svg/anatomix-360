import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { fixture } from "./fixture.ts";
import AxeBuilder from "@axe-core/playwright";
async function enter(page: Page, user: string) {
  await page.goto("/");
  await page.getByLabel("Username").fill(user);
  await page
    .getByLabel("Password")
    .fill(
      JSON.parse(readFileSync(".local/test/accounts.json", "utf8"))[
        "lab/" + user
      ],
    );
  await page.getByText("Enter workspace").click();
  await expect(page.getByText("Choose a workspace")).toBeVisible();
}
test("AT-001 and AT-030 login, navigation, RTL and tablet", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByText("Enter workspace")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: "docs/login.png" });
  const axe = async () => {
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(results.violations.map((v) => [v.id, v.nodes[0].target])).toEqual(
      [],
    );
  };
  await axe();
  await enter(page, "student");
  await expect(page.getByText("Charting sandbox")).toHaveCount(0);
  await page.screenshot({ path: "docs/workspace.png" });
  await axe();
  await page.getByText("Anatomy atlas").click();
  await expect(
    page.getByText("Anatomical dataset not installed"),
  ).toBeVisible();
  await page.getByText("Adult female").click();
  await expect(page.getByText("0 selectable structures")).toBeVisible();
  await page.screenshot({ path: "docs/atlas.png" });
  await page.getByRole("button", { name: "Workspace" }).click();
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.getByText("اردو").click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect
    .poll(() => page.evaluate(() => document.body.scrollWidth))
    .toBeLessThanOrEqual(768);
  await page.screenshot({ path: "docs/urdu.png" });
  await page.getByLabel("Sign out").click();
  await expect(page.getByText("سائن ان")).toBeVisible();
});
test("AT-012/022/026 doctor chart and print", async ({ page }) => {
  await enter(page, "doctor");
  const click = async (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const fill = async (name: string, v: string) =>
    page
      .locator('[name="' + name + '"]')
      .first()
      .fill(v);
  await page.getByText("Charting sandbox").click();
  await page.getByText("Register fictional patient").click();
  await fill("displayName", "Fictional " + Date.now());
  await click("Register");
  await fill("location", "Practice room");
  await fill("kind", "Training");
  await fill("complaint", "Fictional concern");
  await page.locator("[name=confirmed]").check();
  await click("Create encounter");
  await click("Start assessment");
  await page.getByText("Vital signs · manual entry").click();
  await page.getByLabel("Concept").selectOption("pulse");
  await fill("value", "90");
  await fill("method", "manual");
  await fill("context", "synthetic");
  await click("Record observation");
  await expect(page.getByText(/value = 90/)).toBeVisible();
  await page.screenshot({ path: "docs/chart.png", fullPage: true });
  await page.context().setOffline(true);
  await expect(page.getByText(/Connection unavailable/)).toBeVisible();
  await page.context().setOffline(false);
  await expect(page.getByText(/Connection unavailable/)).toHaveCount(0);
  await page.getByText("Map symptom").click();
  await page.locator("input[name=symptom]").fill("Fictional report");
  await page.locator("input[name=region]").fill("Reported area");
  await page.getByText(/Confirm subjective history/).click();
  await click("Confirm symptom");
  await expect(page.getByText(/region = Reported area/)).toBeVisible();
  await click("Request doctor review");
  await fill("diagnosis", "Independent fictional note");
  await fill("management", "Discussion only");
  await page.getByText(/I reviewed version/).click();
  await click("Sign fictional record");
  await capturePrint(page);
  await click("Print signed assessment");
  await expect(page.locator("body")).toHaveAttribute(
    "data-printed",
    /Independent fictional note/,
  );
  await pdf(page, "chart");
  await page.reload();
  await expect(page.getByText(/REVIEWED · v/)).toBeVisible();
});
test("AT-023 instructor, student join and private quiz", async ({
  page,
  browser,
}) => {
  const learner = await browser.newPage();
  await enter(page, "instructor");
  await enter(learner, "student");
  await page.getByText("Classroom").click();
  await page.getByText("Schedule a lesson").click();
  const title = "Practice " + Date.now();
  for (const [name, value] of Object.entries({
    title,
    course: "Practice",
    objective: "Explain accuracy",
    scheduled: "2026-12-17T09:00",
    question: "Describe an observation",
    answer: "Manual review",
    rubric: "Clarity",
  }))
    await page.locator('[name="' + name + '"]').fill(value);
  await page.locator("[value=student]").check();
  await page.locator("[name=scenario]").check();
  await page.getByText("Create session").click();
  const code = (
    await page
      .getByText(/Join code/)
      .first()
      .innerText()
  )
    .trim()
    .slice(-10);
  await page.locator("[name=open]").check();
  await page.getByText("Publish changes").click();
  await learner.getByText("Classroom").click();
  const card = learner.locator("article").filter({ hasText: title });
  await card.getByLabel("Room code").fill(code);
  await card.getByText("Join").click();
  await learner
    .getByLabel("Answer", { exact: true })
    .fill("Fictional response");
  await learner.getByText("Submit answer").click();
  await expect(page.getByText(/Fictional response/)).toBeVisible();
  await learner.reload();
  await expect(learner.getByText(/Fictional response/)).toBeVisible();
  await learner.screenshot({ path: "docs/lesson.png", fullPage: true });
  await learner.getByText("Start practice A").click();
  for (const n of [
    "history",
    "location",
    "observations",
    "hypothesis",
    "reasoning",
  ])
    await learner.locator("textarea[name=" + n + "]").fill("Training only");
  await learner.getByText("Submit for debrief").click();
  await expect(learner.getByText("Debrief · Case A")).toBeVisible();
  await capturePrint(learner);
  await learner.getByText("Print class report").click();
  await pdf(learner, "classroom");
  await learner.close();
});
async function capturePrint(page: Page) {
  await page.evaluate(() => {
    window.print = () => {
      const output = document.querySelector(".print")!;
      document.body.dataset.printed = output.textContent || "";
      document.body.append(output.cloneNode(true));
    };
  });
}
async function pdf(page: Page, name: string) {
  await expect(page.locator(".print")).toHaveCount(1);
  const bytes = await page.pdf({
    path: "docs/" + name + ".pdf",
    preferCSSPageSize: true,
  });
  expect(bytes.length).toBeGreaterThan(5000);
  expect(bytes.subarray(0, 4).toString()).toBe("%PDF");
}
test("AT-005 to AT-007 test-only nonclinical WebGL mesh, controls, search and clipping", async ({
  page,
}) => {
  const { data, b } = fixture();
  await enter(page, "student");
  await page.route("**/api/v1/anatomy/datasets", (r) =>
    r.fulfill({ json: { datasets: [data], rejected: [] } }),
  );
  await page.route("**/api/v1/anatomy/files/*", (r) =>
    r.fulfill({ contentType: "model/gltf-binary", body: b }),
  );
  await page.getByText("Anatomy atlas").click();
  await expect(page.locator("canvas")).toBeVisible();
  await page.getByRole("searchbox").fill("polygon");
  await page.getByRole("button", { name: /Triangle/ }).press("Enter");
  await expect(page.locator(".tag")).toBeVisible();
  await page.getByRole("button", { name: "Isolate" }).click();
  for (const axis of ["axial", "coronal", "sagittal"])
    await page.getByLabel("Cutaway").selectOption(axis);
  await page.getByRole("button", { name: "Hide", exact: true }).click();
  await expect(page.locator(".tag")).toBeHidden();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.locator(".tag")).toBeVisible();
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(page.locator(".tag")).toBeHidden();
  const size = await page.locator("canvas").boundingBox();
  if (!size) throw Error("WebGL viewport absent");
  await page.locator("canvas").click({
    position: {
      x: size.width / 2 + size.height * 0.125,
      y: size.height * 0.88,
    },
  });
  await expect(page.locator(".tag")).toBeVisible();
});
