import { test, expect } from "@playwright/test";
import { readFileSync, existsSync } from "node:fs";
const file = ".local/anatomy/quarantine/intake.json";
test("Real BodyParts3D inspection stays quarantined from teaching and clinical sessions", async ({
  page,
  browser,
}) => {
  test.skip(!existsSync(file), "Licensed private intake absent");
  test.setTimeout(125000);
  const accounts = JSON.parse(
    readFileSync(".local/test/accounts.json", "utf8"),
  );
  const intake = JSON.parse(readFileSync(file, "utf8"));
  const hash = intake.batches[0].sha256;
  const fileUrl = "/api/v1/review/geometry/" + hash;
  const opts = { headers: { "X-Anatomix": "1" }, data: {} };
  for (const actor of ["student", "instructor", "doctor", "admin"]) {
    const client = await browser.newContext();
    const res = await client.request.post("/api/v1/login", {
      ...opts,
      data: { actor, org: "lab", password: accounts["lab/" + actor] },
    });
    expect(res.status()).toBe(200);
    expect(
      (await client.request.post("/api/v1/review/geometry", opts)).status(),
    ).toBe(403);
    expect((await client.request.get(fileUrl)).status()).toBe(403);
    expect(
      (await client.request.get("/api/v1/anatomy/files/" + hash)).status(),
    ).toBe(403);
    await client.close();
  }
  await page.goto("/");
  await page.getByLabel("Username").fill("reviewer");
  await page.getByLabel("Password").fill(accounts["lab/reviewer"]);
  await page.getByText("Enter workspace").click();
  const loaded = page.waitForResponse((r) => r.url().endsWith(fileUrl));
  await page.getByText("Mesh inspection").click();
  expect((await loaded).status()).toBe(200);
  await expect(page.getByText(/Unreviewed geometry/)).toBeVisible();
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.locator(".overlay")).toHaveText("Background", {
    timeout: 30000,
  });
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  await page.screenshot({
    path: ".local/anatomy/inspection.png",
    fullPage: true,
  });
  await page.getByRole("searchbox").fill("FMA24475");
  await page.getByRole("button", { name: /left femur/i }).press("Enter");
  await expect(page.locator(".tag")).toContainText("left femur");
  await page.getByRole("button", { name: "Isolate" }).click();
  await page.getByRole("button", { name: "Reset view" }).click();
  const cartilage = page.waitForResponse((r) =>
    r
      .url()
      .endsWith(
        intake.batches.find((x: { layer: string }) => x.layer === "Cartilage")
          .sha256,
      ),
  );
  await page.getByRole("checkbox", { name: /Cartilage/ }).check();
  expect((await cartilage).status()).toBe(200);
  await expect(page.locator(".overlay")).toHaveText("Background", {
    timeout: 30000,
  });
  await page.getByRole("searchbox").fill("FMA24474");
  await page.getByRole("button", { name: /right femur/i }).click();
  await expect(page.locator(".tag")).toContainText("right femur");
  await page.screenshot({
    path: ".local/anatomy/selected.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Reset view" }).click();
  await page.getByRole("searchbox").fill("");
  const box = (layer: string) =>
    page.getByRole("checkbox", { name: new RegExp(layer) });
  await box("Cartilage").uncheck();
  for (const layer of [
    "Muscles",
    "Arterial",
    "Venous",
    "Neural",
    "Airway",
    "Dental",
    "Other",
  ]) {
    const src = intake.batches
      .filter((x: { layer: string }) => x.layer === layer)
      .at(-1);
    const seen = page.waitForResponse((r) => r.url().endsWith(src.sha256), {
      timeout: 30000,
    });
    await box(layer).check();
    expect((await seen).status()).toBe(200);
    await expect(page.locator(".overlay")).toHaveText("Background", {
      timeout: 30000,
    });
    if (layer === "Muscles") {
      await page.mouse.move(20, 20);
      await page.screenshot({
        path: ".local/anatomy/muscles.png",
        fullPage: true,
      });
    }
    await box(layer).uncheck();
  }
});
