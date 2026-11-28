import { test } from "@playwright/test";

// Captures real browser screenshots of every layer for visual review (not pixel assertions).
// Headless Chrome renders WebGL in software and its compositor lags behind scroll jumps, so layout
// captures use reduced motion (static SVG lattice, identical layout). The live 3D is reviewed in a GPU browser.
const SECTIONS = ["input", "thesis", "pretraining", "attention", "agents", "inference", "output"];

test("capture section screenshots @screens", async ({ page }, info) => {
  test.slow(); // one screenshot per section
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  for (const id of SECTIONS) {
    await page.evaluate((s) => {
      const el = document.getElementById(s)!;
      window.scrollTo({ top: el.offsetTop, behavior: "instant" as ScrollBehavior });
    }, id);
    await page.mouse.wheel(0, 1); // a real input event forces headless Chrome to repaint after the jump
    await page.waitForTimeout(700);
    await page.screenshot({ path: `screenshots/${info.project.name}-${id}.png` });
  }
});
