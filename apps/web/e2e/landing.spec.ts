import { expect, test } from "@playwright/test";

test("the landing page shows the poster first and keeps the headline readable", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/welcome");
  await expect(page.getByRole("img", { name: /concept render of a fictional park/i })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: /try the live demo/i })).toHaveAttribute("href", "/login");
  expect(await page.locator("canvas").count()).toBe(0);           // reduced motion: poster only
});

test("with motion allowed the 3D park replaces the poster once it has rendered", async ({ page }) => {
  await page.goto("/welcome");
  await page.waitForFunction(() => (window as Window & { __sceneReady?: boolean }).__sceneReady === true);
  await expect(page.locator("canvas")).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("scrolling plays the day: the storm chapter comes into view over the live 3D park", async ({ page }) => {
  await page.goto("/welcome");
  await page.waitForFunction(() => (window as Window & { __sceneReady?: boolean }).__sceneReady === true);
  const storm = page.getByRole("heading", { name: "The grid fails. The park keeps running." });
  await storm.scrollIntoViewIfNeeded();
  await expect(storm).toBeInViewport();
  await expect(page.locator("canvas")).toHaveCount(1);
});

test("the still route renders a named shot at the requested size", async ({ page }) => {
  await page.goto("/render/still?shot=hero_left_space&step=72&w=1600&h=900&register=marketing");
  await page.waitForFunction(() => (window as Window & { __sceneReady?: boolean }).__sceneReady === true);
  const size = await page.locator("canvas").evaluate((c: HTMLCanvasElement) => [c.width, c.height]);
  expect(size).toEqual([1600, 900]);
});
