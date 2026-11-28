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
    for (const id of ["input", "pretraining", "attention", "agents", "inference", "output"]) {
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

  test("resume PDF and resume page are served", async ({ page, request }) => {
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
      expect(l.href).toMatch(/^https:\/\/(github\.com\/Adharsha07|adharsha07\.github\.io\/|www\.linkedin\.com\/in\/adharsha-velen-kalyana-sundaram-1b4870434\/)/);
      // The old monorepo sub-paths 404 now that each project has its own repository.
      expect(l.href).not.toContain("/tree/main/projects/");
    }
    // Each project shows its repository, or says plainly why there is no link.
    const projects = page.locator("#inference article");
    await expect(projects).toHaveCount(6);
    await expect(page.locator("#inference").getByText("Repository private", { exact: true })).toHaveCount(1);
    await expect(page.locator('#inference a[href^="https://adharsha07.github.io/"]')).toHaveCount(2);
    await expect(page.locator('a[href^="mailto:"]').first()).toHaveAttribute("href", "mailto:adharshavelengk@gmail.com");
  });

  test("projects: healthcare first, a card opens to a quick overview, then full details", async ({ page }) => {
    await page.goto("/");
    const names = await page.locator("#inference .proj-name").allTextContents();
    expect(names.slice(0, 3)).toEqual(["HealthIntel AI", "Northstar CareOps Intelligence", "Fraud intelligence platform"]);
    const hook = page.locator("#p-healthintel");
    await expect(hook).toHaveAttribute("aria-expanded", "false");
    // A click that lands before React hydrates does nothing (the static HTML has no handler yet), which happens on
    // a slow machine; retry until the card responds.
    await expect(async () => {
      if ((await hook.getAttribute("aria-expanded")) !== "true") await hook.click();
      await expect(hook).toHaveAttribute("aria-expanded", "true", { timeout: 1500 });
    }).toPass({ timeout: 20_000 });
    const panel = page.locator("#pd-healthintel");
    await expect(panel.getByText("Quick overview")).toBeVisible();
    await expect(panel.locator("img")).toHaveAttribute("src", /\/projects\/healthintel\.webp$/);
    const more = panel.getByRole("button", { name: "Full details" });
    await more.click();
    await expect(more).toHaveAttribute("aria-expanded", "true");
    await expect(panel.getByText("Full stack")).toBeVisible();
    // Opening another project closes the first.
    await page.locator("#p-sentinel").click();
    await expect(hook).toHaveAttribute("aria-expanded", "false");
  });

  test("experience case studies: five pages, architecture, demo, navigation, no metrics", async ({ page }) => {
    test.slow(); // walks all five pages
    const slugs = ["hca", "fiserv", "la-county", "ups", "apollo"];
    for (const [k, slug] of slugs.entries()) {
      await page.goto(`/experience/${slug}/`);
      await expect(page.locator("h1")).toBeVisible();
      await expect(page.getByText("Illustrative portfolio simulation · synthetic data")).toBeVisible();
      // Selecting a component explains it (retry the click until React has hydrated).
      const items = page.locator(".cs-step button");
      const target = items.nth(2);
      const name = (await target.locator(".cs-step-label").textContent())!.trim();
      await expect(async () => {
        await target.click();
        await expect(page.locator(".cs-detail h3")).toHaveText(name, { timeout: 1500 });
      }).toPass({ timeout: 20_000 });
      // Previous / next links follow the case order.
      if (k > 0) await expect(page.locator(`a.case-next[href$="/experience/${slugs[k - 1]}/"]`)).toHaveCount(1);
      if (k < slugs.length - 1) await expect(page.locator(`a.case-next[href$="/experience/${slugs[k + 1]}/"]`)).toHaveCount(1);
      // No percentages or performance metrics are published (synthetic demo readouts aside).
      const text = await page.evaluate(() => {
        const main = document.querySelector("main")!.cloneNode(true) as HTMLElement;
        main.querySelectorAll(".demo").forEach((d) => d.remove());
        return main.innerText;
      });
      expect(text, slug).not.toMatch(/\d\s?%/);
    }
  });

  test("experience: five glass cards, each a real link to its case study, no metrics", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".xp-card")).toHaveCount(5);
    for (const [slug, title] of [
      ["apollo", "Healthcare Analytical Intelligence"],
      ["ups", "Predictive Logistics Intelligence"],
      ["la-county", "Cloud Data Intelligence"],
      ["fiserv", "Financial AI and Risk Intelligence"],
      ["hca", "Enterprise Agentic Intelligence"],
    ]) {
      await expect(page.getByRole("link", { name: new RegExp(title) })).toHaveAttribute("href", new RegExp(`/experience/${slug}/$`));
    }
    expect(await page.locator("main").innerText()).not.toMatch(/\d\s?%/);
  });

  test("experience: a card opens its case study in place; previous/next, Escape, Back and history return", async ({ page }) => {
    test.slow(); // three animated open/close cycles
    await page.goto("/");
    await page.getByRole("link", { name: /Enterprise Agentic Intelligence/ }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.locator("#xp-title")).toHaveText(/Enterprise Healthcare AI/);
    // The page's own address, numbering and order: HCA is case study 01, newest first.
    await expect(page).toHaveURL(/\/experience\/hca\/$/);
    await expect(dialog.locator(".case-hero .t-label").first()).toHaveText("01 / 05 · HCA Healthcare");
    await expect(dialog.getByRole("button", { name: "Back to Experience" })).toBeFocused();
    // The full case study, in place: architecture labelled conceptual, demo labelled synthetic.
    await expect(dialog.getByText(/Conceptual architecture/)).toBeAttached();
    await expect(dialog.getByText(/synthetic data/).first()).toBeAttached();
    await dialog.getByRole("button", { name: "Next: Fiserv" }).click();
    await expect(dialog.locator("#xp-title")).toHaveText(/Fraud Detection/);
    await expect(page).toHaveURL(/\/experience\/fiserv\/$/);
    await expect(dialog.getByRole("button", { name: "Previous: HCA Healthcare" })).toBeVisible();
    const text = await dialog.evaluate((d) => {
      const c = d.cloneNode(true) as HTMLElement;
      c.querySelectorAll(".demo").forEach((x) => x.remove());
      return c.textContent ?? "";
    });
    expect(text).not.toMatch(/\d\s?%/);
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(page).not.toHaveURL(/experience/);
    await expect(page.getByRole("link", { name: /Financial AI and Risk Intelligence/ })).toBeFocused();
    await expect(page.locator("#main")).not.toHaveAttribute("inert");
    // The browser's back button closes it too.
    await page.getByRole("link", { name: /Predictive Logistics Intelligence/ }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.goBack();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    // And the Back button.
    await page.getByRole("link", { name: /Cloud Data Intelligence/ }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Back to Experience" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByRole("link", { name: /Cloud Data Intelligence/ })).toBeFocused();
  });

  test("experience: the opened case study scrolls with the mouse wheel", async ({ page }, info) => {
    test.skip(info.project.name === "mobile", "touch devices scroll by touch");
    await page.goto("/");
    await page.getByRole("link", { name: /Enterprise Agentic Intelligence/ }).click();
    const panel = page.locator(".xp-panel");
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.waitForTimeout(900);
    const box = await panel.boundingBox();
    await page.mouse.move(box!.x + 200, box!.y + box!.height / 2);
    for (let i = 0; i < 6; i++) await page.mouse.wheel(0, 500);
    await expect.poll(() => panel.evaluate((el) => el.scrollTop)).toBeGreaterThan(1000);
    // A case-study section, not the title screen, is now what is on screen.
    const sectionOnScreen = await page.evaluate(() =>
      [...document.querySelectorAll(".xp-overlay [data-case-section]")].some((e) => {
        const r = e.getBoundingClientRect();
        return r.bottom > 0 && r.top < innerHeight;
      }),
    );
    expect(sectionOnScreen).toBe(true);
  });

  test("experience: the case study opened in place is the same as its page", async ({ page }) => {
    const read = (root: string) =>
      page.evaluate((sel) => {
        const r = document.querySelector(sel)!;
        const txt = (q: string) => [...r.querySelectorAll(q)].map((e) => (e.textContent ?? "").replace(/\s+/g, " ").trim());
        return { label: txt(".case-hero .t-label"), meta: txt(".case-meta dt, .case-meta dd"), sections: [...r.querySelectorAll("[data-case-section]")].map((e) => e.id), nav: txt('nav[aria-label="Case studies"] .case-next'), footer: txt('nav[aria-label="Case studies"] footer') };
      }, root);
    await page.goto("/experience/hca/");
    const onPage = await read("main");
    await page.goto("/");
    await page.getByRole("link", { name: /Enterprise Agentic Intelligence/ }).click();
    await expect(page.getByRole("dialog").locator("[data-case-section]").first()).toBeAttached();
    const inPlace = await read(".xp-overlay");
    expect(inPlace).toEqual(onPage);
    expect(onPage.sections.length).toBeGreaterThan(5);
  });

  test("experience: a deep link opens the case study; reduced motion; no serious axe violations", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/#experience-ups");
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.locator("#xp-title")).toHaveText(/Predictive Logistics/);
    for (const theme of ["dark", "light"]) {
      await page.evaluate((t) => (document.documentElement.dataset.theme = t), theme);
      const results = await new AxeBuilder({ page }).include(".xp-overlay").exclude(".react-flow__attribution").analyze();
      const bad = results.violations
        .filter((v) => v.impact === "serious" || v.impact === "critical")
        .map((v) => `${theme}: ${v.id} → ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
      expect(bad).toEqual([]);
    }
    await dialog.getByRole("button", { name: "Back to Experience" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page).not.toHaveURL(/experience/);
  });

  test("case study accessibility: no serious or critical axe violations (dark and light)", async ({ page }) => {
    test.slow(); // four full-page axe scans
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const slug of ["hca", "ups"]) {
      await page.goto(`/experience/${slug}/`);
      await page.waitForTimeout(1200);
      for (const theme of ["dark", "light"]) {
        await page.evaluate((t) => (document.documentElement.dataset.theme = t), theme);
        const results = await new AxeBuilder({ page }).exclude(".react-flow__attribution").analyze();
        const bad = results.violations
          .filter((v) => v.impact === "serious" || v.impact === "critical")
          .map((v) => `${slug} ${theme}: ${v.id} → ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
        expect(bad).toEqual([]);
      }
    }
  });

  test("case studies: no horizontal overflow", async ({ page }) => {
    for (const slug of ["hca", "fiserv", "la-county", "ups", "apollo"]) {
      await page.goto(`/experience/${slug}/`);
      await page.waitForTimeout(600);
      const { sw, cw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
      expect(sw, slug).toBeLessThanOrEqual(cw);
    }
  });

  test("no horizontal overflow", async ({ page }) => {
    await page.goto("/");
    await page.waitForTimeout(800);
    const { sw, cw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
    expect(sw).toBeLessThanOrEqual(cw);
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
    const node = page.getByRole("button", { name: /^PolicyRetriever/ });
    await node.click();
    await expect(node).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#agents")).toContainText("BM25 fallback when vector search finds nothing");
  });

  test("architecture: a flow can be traced step by step", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("tab", { name: "System architecture" }).click();
    await page.getByRole("button", { name: "Approve or reject" }).click();
    await page.getByRole("button", { name: "Pause", exact: true }).click();
    await expect(page.locator(".arch-now")).toContainText("Step 1 of 5");
    await page.getByRole("button", { name: "Next step" }).click();
    await page.getByRole("button", { name: "Next step" }).click();
    await page.getByRole("button", { name: "Next step" }).click();
    await expect(page.locator(".arch-now")).toContainText("finalize records the decision in audit_log");
    await expect(page.locator('.arch-step[aria-current="step"]')).toContainText("finalize");
    await page.getByRole("button", { name: "Show all" }).click();
    await expect(page.locator(".arch-now")).toHaveCount(0);
  });

  test("skills: streams, domain filter, role trace, timeline and table views", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".st-skill")).toHaveCount(15);
    await page.getByRole("button", { name: "Cloud", exact: true }).click();
    await expect(page.locator(".st-skill")).toHaveCount(3);
    const fiserv = page.getByRole("button", { name: /^Fiserv\s*2022/ });
    await fiserv.click();
    await expect(fiserv).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".st-skill.on")).toHaveCount(1); // AWS is the only cloud skill named at Fiserv
    await page.getByRole("button", { name: "Timeline", exact: true }).click();
    await expect(page.locator(".sk-skill")).toHaveCount(3);
    await page.getByRole("button", { name: "Table", exact: true }).click();
    await expect(page.locator('#attention tbody th[scope="row"]')).toHaveCount(3);
    await expect(page.locator("#attention table")).toContainText("Azure");
  });

  test("theme toggle switches and persists", async ({ page }) => {
    await page.goto("/");
    // Dark cinematic is the default; the silver theme (data-theme="light") is one click away and persists.
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.getByRole("button", { name: /switch to silver/i }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  });

  test("reduced motion: no animated background, static sphere instead", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.waitForTimeout(2000);
    // No WebGL or canvas sphere in the background layer and no custom cursor; small badges draw one still frame.
    await expect(page.locator(".lattice-layer canvas")).toHaveCount(0);
    await expect(page.locator(".sphere-cursor")).toHaveCount(0);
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
