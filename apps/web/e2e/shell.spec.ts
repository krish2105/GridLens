import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

async function signIn(page: import("@playwright/test").Page, role: "Viewer" | "Operator" | "Approver") {
  await page.goto("/login");
  await page.getByRole("button", { name: role, exact: true }).click();
  await expect(page).toHaveURL("/");
}

test("signing out and in: a signed-out visitor is sent to sign-in and comes back", async ({ page }) => {
  await page.goto("/approvals");
  await expect(page).toHaveURL(/\/login\?next=%2Fapprovals/);
  await page.getByRole("button", { name: "Viewer", exact: true }).click();
  await expect(page).toHaveURL("/approvals");
  await expect(page.getByRole("heading", { name: "Approvals" })).toBeVisible();
});

test("an operator requests a change and only a different person, the approver, can approve it", async ({ page }) => {
  await signIn(page, "Operator");
  await page.goto("/approvals");
  await page.getByLabel(/Reason for moving job/).fill("avoid the evening peak");
  await page.getByRole("button", { name: "Request approval" }).click();
  const row = page.getByRole("row", { name: /avoid the evening peak/ }).first();
  await expect(row.getByText("pending")).toBeVisible();
  await expect(row.getByTestId("role-note")).toBeVisible();          // the operator cannot decide

  await page.context().clearCookies();
  await signIn(page, "Approver");
  await page.goto("/approvals");
  const same = page.getByRole("row", { name: /avoid the evening peak/ }).first();
  await same.getByRole("button", { name: "Approve" }).click();
  await expect(same.getByText("approved")).toBeVisible();
});

test("the shell has no serious accessibility problems in light and dark", async ({ page }) => {
  await signIn(page, "Viewer");
  for (const theme of ["Light", "Dark"]) {
    await page.getByRole("radio", { name: theme }).click();
    const result = await new AxeBuilder({ page }).analyze();
    const bad = result.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(bad.map((v) => `${v.id}: ${v.help}`), theme).toEqual([]);
  }
});
