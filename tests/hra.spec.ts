import { test, expect } from "@playwright/test";
import { existsSync, readFileSync } from "node:fs";
import { hraIntake } from "../packages/intake";

const root = ".local/anatomy/quarantine/";
test("HRA partial reference is isolated, searchable and restricted to technical reviewers", async ({
  page,
}) => {
  test.skip(!existsSync(root + "hra.json"), "HRA technical intake absent");
  test.setTimeout(100000);
  const accounts = JSON.parse(
    readFileSync(".local/test/accounts.json", "utf8"),
  );
  const report = hraIntake.parse(
    JSON.parse(readFileSync(root + "hra.json", "utf8")),
  );
  const hash = report.batches[0].sha256;
  const path = "/api/v1/review/hra";
  await page.goto("/");
  await page.getByLabel("Username").fill("reviewer");
  await page.getByLabel("Password").fill(accounts["lab/reviewer"]);
  await page.getByText("Enter workspace").click();
  await page.getByText("Mesh inspection").click();
  const female = page.getByRole("button", { name: /Female · HRA/ });
  const received = new Set<string>();
  page.on("response", (r) => {
    if (r.ok() && r.url().includes(path + "/"))
      received.add(r.url().split("/").at(-1)!);
  });
  await female.click();
  await expect(page.getByText("120 selectable meshes")).toBeVisible();
  await expect(page.locator(".watermark")).toContainText("HRA");
  await expect.poll(() => received.size, { timeout: 30000 }).toBe(11);
  const ready = async () => {
    await expect(page.locator(".overlay")).toHaveText("Background", {
      timeout: 30000,
    });
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
  };
  await ready();
  expect(
    (await page.request.get("/api/v1/anatomy/files/" + hash)).status(),
  ).toBe(403);
  expect(
    (await page.request.get("/api/v1/review/geometry/" + hash)).status(),
  ).toBe(403);
  await page.screenshot({ path: ".local/anatomy/hra.png", fullPage: true });
  const canvas = page.locator("canvas");
  const rect = (await canvas.boundingBox())!;
  await canvas.click({
    position: { x: rect.width / 2 + 110, y: rect.height / 2 - 140 },
  });
  await expect(page.locator(".tag")).toContainText("kidney capsule · left");
  await page.getByRole("button", { name: "Reset view" }).click();
  const search = page.getByRole("searchbox");
  await search.fill("UBERON:0002015");
  await expect(page.locator(".matching button")).toHaveCount(2);
  await page
    .getByRole("button", { name: /VH_F_kidney_capsule_L/ })
    .press("Enter");
  await expect(page.locator(".tag")).toContainText("kidney capsule · left");
  await page.getByRole("button", { name: "Isolate" }).click();
  await page.getByLabel("Section plane").selectOption("axial");
  await expect(page.getByLabel(/Plane position/)).toHaveAttribute(
    "min",
    "-0.05",
  );
  await page.getByRole("button", { name: "Reset view" }).click();
  await search.fill("FMA:7214");
  await page.locator(".matching button").click();
  await expect(page.getByText(/Embedded ID FMA:7214/)).toBeVisible();
  await expect(page.locator(".tag")).toContainText("Left ovary");
  await page.getByRole("button", { name: "Isolate" }).click();
  await ready();
  await page.screenshot({
    path: ".local/anatomy/hra-selected.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Reset view" }).click();
  await page.getByRole("checkbox", { name: /Kidneys/ }).uncheck();
  await expect(page.getByText("6 visible")).toBeVisible();
  await ready();
  await search.fill("VH_F_kidney_capsule_R");
  await page.locator(".matching button").click();
  await expect(page.getByRole("checkbox", { name: /Kidneys/ })).toBeChecked();
  await expect(page.locator(".tag")).toContainText("kidney capsule · right");
  await ready();
  await page.getByRole("button", { name: /Male · BodyParts3D/ }).click();

  await expect(page.getByText(/Embedded ID FMA:7214/)).toHaveCount(0);
  if (existsSync(root + "intake.json")) {
    await expect(search).toHaveValue("");
    await expect(page.getByLabel("Section plane")).toHaveValue("off");
    await expect(page.locator(".watermark")).toContainText("BodyParts3D");
  }
  await page.route(
    "**/review/hra/" + hash,
    (route) => route.fulfill({ status: 503 }),
    { times: 1 },
  );
  await female.click();
  await page.getByRole("button", { name: /Model failed/ }).click();
  await ready();
  await expect(canvas).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(390);
  await page.screenshot({
    path: ".local/anatomy/hra-mobile.png",
    fullPage: true,
  });
});
