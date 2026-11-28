import { expect, test } from "@playwright/test";

async function signIn(page: import("@playwright/test").Page) {
  await page.goto("/login?next=%2Ftwin");
  await page.getByRole("button", { name: "Operator", exact: true }).click();
  await expect(page).toHaveURL("/twin");
}

test("the Spatial twin replays the demo day and stays usable from the keyboard", async ({ page }) => {
  await signIn(page);
  await page.waitForFunction(() => (window as Window & { __sceneReady?: boolean }).__sceneReady === true);
  await expect(page.getByRole("img", { name: /park at step/i })).toBeVisible();
  await expect(page.getByText(/synthetic demo day/i)).toBeVisible();

  const scrub = page.getByRole("slider", { name: "Time of day" });
  await scrub.focus();
  await scrub.fill("58");                                         // 14:30, inside the storm outage
  const hud = page.getByRole("region", { name: "Park state" });
  await expect(hud.getByText("14:30", { exact: true })).toBeVisible();
  await expect(hud.getByText("Grid lost: the park is islanded")).toBeVisible();
  await expect(hud.getByText(/T5 shed/)).toBeVisible();

  await page.getByRole("button", { name: "Battery" }).focus();
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "View as table" }).click();
  await expect(page.getByRole("table", { name: /park state at 14:30/i })).toBeVisible();
});

test("without WebGL the 2D table is shown instead of the 3D view", async ({ page }) => {
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  await signIn(page);
  await expect(page.getByText(/3D view is off/i)).toBeVisible();
  await expect(page.getByRole("table", { name: /park state at/i })).toBeVisible();
});
