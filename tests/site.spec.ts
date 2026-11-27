import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("portfolio", () => {
  test("loads without console errors and has the core content", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await page.goto("/");
    await expect(page).toHaveTitle(/Adharsha Velen · AI Engineer/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Adharsha Velen");
    for (const id of ["input", "embedding", "attention", "agents", "inference", "output"]) {
      await expect(page.locator(`#${id}`)).toBeAttached();
    }
    await page.waitForTimeout(1500);
    expect(errors).toEqual([]);
  });

  test("every in-page link targets an existing section", async ({ page }) => {
    await page.goto("/");
    const hrefs = await page.$$eval('a[href^="#"]', (as) => as.map((a) => a.getAttribute("href")!));
    expect(hrefs.length).toBeGreaterThan(5);
    for (const h of new Set(hrefs)) await expect(page.locator(h)).toBeAttached();
  });

  test("résumé PDF and résumé page are served", async ({ page, request }) => {
    await page.goto("/");
    const href = await page.locator('a[download]').first().getAttribute("href");
    const pdf = await request.get(href!);
    expect(pdf.status()).toBe(200);
    expect(pdf.headers()["content-type"]).toContain("application/pdf");
    expect((await pdf.body()).subarray(0, 4).toString()).toBe("%PDF");
    const resume = await request.get("/resume/");
    expect(resume.status()).toBe(200);
  });

  test("external links open safely and point to the right places", async ({ page }) => {
    await page.goto("/");
    const links = await page.$$eval('a[target="_blank"]:not(.react-flow__attribution a)', (as) => as.map((a) => ({ href: a.getAttribute("href")!, rel: a.getAttribute("rel") ?? "" })));
    expect(links.length).toBeGreaterThan(0);
    for (const l of links) {
      expect(l.rel).toContain("noopener");
      expect(l.href).toMatch(/^https:\/\/(github\.com\/Adharsha07|www\.linkedin\.com\/in\/adharsha-velen-kalyana-sundaram-1b4870434\/)/);
    }
    await expect(page.locator('a[href^="mailto:"]').first()).toHaveAttribute("href", "mailto:adharshavelengk@gmail.com");
  });

  test("no horizontal overflow", async ({ page }) => {
    await page.goto("/");
    await page.waitForTimeout(800);
    const { sw, cw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
    expect(sw).toBeLessThanOrEqual(cw);
  });

  test("timeline: selecting a role shows its details", async ({ page }) => {
    await page.goto("/");
    const tab = page.getByRole("tab", { name: /Fiserv/ }).filter({ visible: true }).first();
    await tab.click();
    await expect(tab).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("#role-panel")).toContainText("AI/ML Developer");
  });

  test("agent run: fallbacks, human approval, completion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" }); // fast step timing
    await page.goto("/");
    await page.locator("#agents").scrollIntoViewIfNeeded();
    await page.getByLabel("Vector search finds nothing").check();
    await page.getByLabel("LLM provider down").check();
    await page.getByRole("button", { name: "Run investigation" }).click();
    const approve = page.getByRole("button", { name: "Approve" });
    await expect(approve).toBeVisible({ timeout: 10_000 });
    const log = page.locator("#agents ol");
    await expect(log).toContainText("BM25 fallback");
    await expect(log).toContainText("template narrative");
    await expect(log).toContainText("awaiting_approval");
    await approve.click();
    await expect(log).toContainText("status completed (approved)");
  });

  test("architecture: choosing a component shows its description", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("tab", { name: "System architecture" }).click();
    await page.getByRole("button", { name: "PolicyRetriever" }).click();
    await expect(page.getByRole("button", { name: "PolicyRetriever" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#agents")).toContainText("BM25 fallback when vector search finds nothing");
  });

  test("theme toggle switches and persists", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /switch to light/i }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  });

  test("reduced motion: no WebGL scene, static lattice instead", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.waitForTimeout(2000);
    await expect(page.locator("canvas")).toHaveCount(0);
    await expect(page.locator(".lattice-fallback svg")).toBeVisible();
  });

  test("accessibility: no serious or critical axe violations (dark and light)", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    for (const theme of ["dark", "light"]) {
      await page.evaluate((t) => (document.documentElement.dataset.theme = t), theme);
      const results = await new AxeBuilder({ page }).exclude(".react-flow__attribution").analyze();
      const bad = results.violations
        .filter((v) => v.impact === "serious" || v.impact === "critical")
        .map((v) => `${theme}: ${v.id} → ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
      expect(bad).toEqual([]);
    }
  });

  test("menu (below 1024px): opens, closes with Escape, and navigates", async ({ page }, info) => {
    test.skip(info.project.name === "desktop", "desktop shows inline navigation");
    await page.goto("/");
    const btn = page.getByRole("button", { name: "Menu" });
    await btn.click();
    const dialog = page.getByRole("dialog", { name: "Sections" });
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(btn).toBeFocused();
    await btn.click();
    await dialog.getByRole("link", { name: /Projects/ }).click();
    await expect(dialog).toBeHidden();
    await expect.poll(() => page.evaluate(() => document.getElementById("inference")!.getBoundingClientRect().top), { timeout: 5000 }).toBeLessThan(200);
  });

  test("thesis: words light up with scroll; reduced motion shows it whole", async ({ page }) => {
    await page.goto("/");
    const lit = () => page.locator("#thesis .thesis-word.on").count();
    const total = await page.locator("#thesis .thesis-word").count();
    await page.evaluate(() => window.scrollTo({ top: document.getElementById("thesis")!.offsetTop, behavior: "instant" as ScrollBehavior }));
    await expect.poll(lit).toBeLessThan(total);
    await page.evaluate(() => {
      const t = document.getElementById("thesis")!;
      window.scrollTo({ top: t.offsetTop + t.offsetHeight - window.innerHeight, behavior: "instant" as ScrollBehavior });
    });
    await expect.poll(lit).toBe(total);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.reload();
    await expect(page.locator("#thesis .thesis-word.on")).toHaveCount(total);
  });
});
