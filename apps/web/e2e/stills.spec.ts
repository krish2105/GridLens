import { expect, test } from "@playwright/test";

// Renders the images that come from our own 3D park (not AI-generated). Run on demand:
//   STILLS=1 npx playwright test e2e/stills.spec.ts
// Each file is "Concept render of a fictional park" and needs no AI-image label.
const SHOTS = [
  { file: "public/3d/diorama.png", q: "shot=iso_overview&step=58&w=1600&h=900&register=marketing&bg=transparent&ground=slab&zoom=2.7" },
  { file: "public/3d/diorama-dark.png", q: "shot=iso_overview&step=58&w=1600&h=900&register=marketing&bg=transparent&ground=slab&zoom=2.7&theme=dark" },
  { file: "public/3d/hero-poster.png", q: "shot=hero_left_space&step=30&w=1600&h=900&register=marketing" },
  { file: "public/3d/hero-poster-dark.png", q: "shot=hero_left_space&step=30&w=1600&h=900&register=marketing&theme=dark" },
  { file: "../../docs/course/renders/title-16x9.png", q: "shot=hero_left_space&step=40&w=3840&h=2160&register=marketing" },
  { file: "../../docs/course/renders/cover-a4.png", q: "shot=cover_portrait&step=40&w=2480&h=3508&register=marketing" },
  { file: "../../docs/course/renders/islanded-1430.png", q: "shot=park&step=58&w=1920&h=1080&register=operator&theme=dark" },
  { file: "../../docs/course/renders/isometric-cutaway.png", q: "shot=iso_overview&step=72&w=1920&h=1080&register=marketing&bg=transparent" },
];

test.describe("stills", () => {
  test.skip(!process.env.STILLS, "set STILLS=1 to render the stills");
  for (const s of SHOTS) {
    test(s.file, async ({ page }) => {
      await page.goto(`/render/still?${s.q}`);
      await page.waitForFunction(() => (window as Window & { __sceneReady?: boolean }).__sceneReady === true);
      await page.waitForTimeout(500);
      const canvas = page.locator("canvas");
      await expect(canvas).toBeVisible();
      await canvas.screenshot({ path: s.file, omitBackground: true });
    });
  }
});
