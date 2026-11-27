// Prints /resume from the static export to public/Adharsha_Velen_Resume.pdf (and out/ if present).
// Uses Playwright with the locally installed Chrome. Run after `next build`: npm run resume:pdf
import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import { copyFileSync, existsSync } from "node:fs";

const PORT = 4174;
const server = spawn(process.execPath, ["scripts/serve-out.mjs", "out", String(PORT)], { stdio: "ignore" });
await new Promise((r) => setTimeout(r, 600));
try {
  const browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${PORT}/resume/`, { waitUntil: "networkidle" });
  await page.emulateMedia({ media: "print" });
  await page.pdf({ path: "public/Adharsha_Velen_Resume.pdf", format: "Letter", printBackground: true, preferCSSPageSize: true });
  await browser.close();
  if (existsSync("out")) copyFileSync("public/Adharsha_Velen_Resume.pdf", "out/Adharsha_Velen_Resume.pdf");
  console.log("wrote public/Adharsha_Velen_Resume.pdf");
} finally {
  server.kill();
}
