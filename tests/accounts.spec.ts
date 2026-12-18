import { test, expect } from "@playwright/test";
import { randomBytes } from "node:crypto";
import { connect } from "../apps/api/db.ts";
import { create } from "../apps/api/server.ts";
import AxeBuilder from "@axe-core/playwright";

test("Super Admin manages departments, new staff, passwords and sign-in access", async ({
  page,
  browser,
}) => {
  test.setTimeout(90000);
  const { db, passwords } = await connect();
  const { app } = create(db, 4185);
  const url = "http://127.0.0.1:4185";
  const member = await browser.newPage();
  const temp = randomBytes(18).toString("hex"),
    final = randomBytes(18).toString("hex");
  try {
    await app.listen({ host: "127.0.0.1", port: 4185 });
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    const modal = page.getByRole("dialog");
    await page.goto(url);
    await page.getByLabel("Username").fill("admin");
    await page.getByLabel("Password").fill(passwords["lab/admin"]);
    await button("Enter workspace").click();
    await page.getByText("Super Admin", { exact: true }).click();
    await expect(button("Manage admin")).toBeVisible();
    await page.screenshot({ path: "docs/accounts.png", fullPage: true });
    const scan = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(scan.violations.map((v) => [v.id, v.nodes[0].target])).toEqual([]);
    await page.getByRole("button", { name: /Departments ·/ }).click();
    await button("Add department").click();
    await modal.getByLabel("Department name").fill("Practice lab");
    await modal.getByRole("button", { name: "Add department" }).click();
    await expect(page.getByText("Practice lab", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: /Accounts ·/ }).click();
    await button("Create account").click();
    await modal.locator("[name=username]").fill("example-staff");
    await modal.getByLabel("Display name").fill("Example Staff");
    await modal
      .getByLabel("Department")
      .selectOption({ label: "Practice lab" });
    await expect(
      modal.getByLabel("Student", { exact: true }),
    ).not.toBeChecked();
    await expect(
      modal.getByRole("button", { name: "Create account" }),
    ).toBeDisabled();
    await modal.getByLabel("Nurse", { exact: true }).check();
    await modal.getByLabel("Temporary password", { exact: true }).fill(temp);
    await modal.getByLabel("Confirm password").fill(temp);
    await modal.getByRole("button", { name: "Create account" }).click();
    await expect(button("Manage example-staff")).toBeVisible();
    await page.getByLabel("Filter by role").selectOption("nurse");
    await expect(button("Manage admin")).toHaveCount(0);
    const signIn = async (pass: string) => {
      await member.goto(url);
      await member.getByLabel("Username").fill("example-staff");
      await member.getByLabel("Password").fill(pass);
      await member.getByText("Enter workspace").click();
    };
    await signIn(temp);
    await expect(member.getByText("Replace temporary password")).toBeVisible();
    await member.getByLabel("Temporary password").fill(temp);
    await member.getByLabel("New password").fill(final);
    await member.getByLabel("Confirm password").fill(final);
    await member.getByText("Change password", { exact: true }).click();
    await expect(member.getByText(/Password changed/)).toBeVisible();
    await signIn(final);
    await expect(member.getByText("Charting sandbox")).toBeVisible();
    await expect(member.getByText("Super Admin")).toHaveCount(0);
    await button("Refresh").click();
    await expect(
      page
        .getByText("Password change due", { exact: true })
        .filter({ visible: true }),
    ).toHaveCount(0);
    await button("Manage example-staff").click();
    await modal.getByLabel("Instructor", { exact: true }).check();
    await modal.getByLabel("Default role").selectOption("instructor");
    await modal.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("Instructor · Nurse")).toBeVisible();
    await member.reload();
    await expect(member.getByText("Enter workspace")).toBeVisible();
    await button("Manage example-staff").click();
    await modal.getByRole("button", { name: "Reset password" }).click();
    const reset = randomBytes(18).toString("hex");
    await modal.getByLabel("Temporary password", { exact: true }).fill(reset);
    await modal.getByLabel("Confirm password").fill(reset);
    await modal.getByRole("button", { name: "Set temporary password" }).click();
    await expect(page.getByText(/Temporary password set/)).toBeVisible();
    await signIn(reset);
    await expect(member.getByText("Replace temporary password")).toBeVisible();
    await button("Manage example-staff").click();
    await modal.getByRole("button", { name: "Disable" }).click();
    await modal.getByRole("button", { name: "Disable account" }).click();
    await expect(page.getByText(/Account disabled/)).toBeVisible();
    await member.reload();
    await expect(member.getByText("Enter workspace")).toBeVisible();
    await page.getByLabel("Search accounts").fill("example-staff");
    await page.setViewportSize({ width: 390, height: 844 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(390);
    await button("Manage example-staff").click();
    await modal.getByRole("button", { name: "Enable" }).click();
    await modal.getByRole("button", { name: "Enable account" }).click();
    await expect(page.getByText(/Account enabled/)).toBeVisible();
    await page.getByText("اردو").click();
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(390);
  } finally {
    await member.close();
    await app.close();
    await db.close();
  }
});
