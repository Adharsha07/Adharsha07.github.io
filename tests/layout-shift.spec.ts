import { expect, test } from "@playwright/test";

// The systems diagram mounts lazily; its placeholder must reserve the same height so nothing below moves.
test("no layout shift when the systems diagram mounts", async ({ page }) => {
  await page.goto("/");
  const off = () => page.evaluate(() => document.getElementById("inference")!.offsetTop);
  const before = await off();
  await page.evaluate(() => document.getElementById("agents")!.scrollIntoView());
  await page.waitForTimeout(1500);
  expect(Math.abs((await off()) - before)).toBeLessThanOrEqual(8);
});
