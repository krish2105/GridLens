import { expect, test } from "@playwright/test";

test("the hero leads with AI in operations and shows the diorama poster under reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/welcome");
  await expect(page.getByRole("heading", { level: 1, name: /AI runs the park.s energy/ })).toBeVisible();
  await expect(page.getByRole("img", { name: /concept render of a fictional park/i }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: /try the live demo/i })).toHaveAttribute("href", "/login");
  expect(await page.locator("canvas").count()).toBe(0);
});

test("with motion allowed the diorama plays the storm with live labels and tiles", async ({ page }) => {
  await page.goto("/welcome");
  await page.waitForFunction(() => (window as Window & { __sceneReady?: boolean }).__sceneReady === true);
  const tiles = page.getByRole("region", { name: "Live readout" });
  await expect(tiles.getByText("Battery")).toBeVisible();
  await expect(page.getByText("Grid", { exact: true }).first()).toBeVisible();
  // the loop runs 13:00–16:30, so within a few seconds the grid is lost
  await expect(tiles.getByText("islanded")).toBeVisible({ timeout: 20_000 });
});

test("scrolling plays the day: the storm chapter comes into view over the live 3D park", async ({ page }) => {
  await page.goto("/welcome");
  const storm = page.getByRole("heading", { name: "The grid fails. The park keeps running." });
  await storm.scrollIntoViewIfNeeded();
  await expect(storm).toBeInViewport();
  await expect(page.locator("canvas").first()).toBeVisible();
});

test("the still route renders a named shot at the requested size", async ({ page }) => {
  await page.goto("/render/still?shot=hero_left_space&step=72&w=1600&h=900&register=marketing");
  await page.waitForFunction(() => (window as Window & { __sceneReady?: boolean }).__sceneReady === true);
  const size = await page.locator("canvas").evaluate((c: HTMLCanvasElement) => [c.width, c.height]);
  expect(size).toEqual([1600, 900]);
});
