// Review artifacts only. All analysis responses are synthetic; no paid requests.
// Usage: node --experimental-strip-types scripts/capture-premium-ui.mjs [local-app-url] [output-dir]
import { chromium, expect } from "@playwright/test";
import { toCrossJSONAsync } from "seroval";
import { mkdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { visualInputs, visualAnalysis } from "../tests/visual-fixture.ts";
const base = process.argv[2] || "http://127.0.0.1:5180";
const output = path.resolve(process.argv[3] || "/workspace/artifacts/matchmyresume-premium");
if (!["127.0.0.1", "localhost"].includes(new URL(base).hostname))
  throw new Error("Capture only an explicitly local development server");
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || "/usr/bin/chromium",
  headless: true,
});
const screenshots = [];
async function shot(target, name, options = {}) {
  await target.screenshot({ path: path.join(output, name), ...options });
  screenshots.push(name);
}
async function mockedJourney(page) {
  const body = JSON.stringify(
    await toCrossJSONAsync(
      { result: { ok: true, analysis: visualAnalysis() } },
      { refs: new Map() },
    ),
  );
  await page.route(/\/_serverFn\//, (route) =>
    route.fulfill({
      status: 200,
      headers: { "content-type": "application/json", "x-tss-serialized": "true" },
      body,
    }),
  );
  await page.getByRole("textbox", { name: "Resume", exact: true }).fill(visualInputs.resume);
  await page.getByRole("textbox", { name: "Job description", exact: true }).fill(visualInputs.job);
  await page.getByRole("checkbox").check();
}
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1050 },
    deviceScaleFactor: 1,
    recordVideo: { dir: output, size: { width: 1440, height: 1050 } },
  });
  const page = await context.newPage();
  await page.goto(base, { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("button", { name: "Analyze your resume" })).toBeEnabled();
  await page.waitForTimeout(1500); // Wait for the actual sub-two-second entrance to settle for still images.
  await shot(page, "01-desktop-homepage.png", { fullPage: true });
  await page.getByRole("button", { name: "Analyze your resume" }).click();
  await mockedJourney(page);
  await shot(page.locator(".mm-document-grid"), "02-input-workspace.png");
  await page.getByRole("button", { name: "Analyse alignment" }).click();
  await expect(
    page.getByRole("heading", { name: "Review job-requirement coverage" }),
  ).toBeVisible();
  await shot(page.locator(".mm-dashboard-top"), "03-coverage-review-state.png");
  await shot(page.locator(".mm-dashboard-top"), "04-match-overview-and-categories.png");
  const section = (name) =>
    page
      .locator("section.mm-panel")
      .filter({ has: page.getByRole("heading", { name, exact: true }) });
  await page
    .getByText("Inspect requirement matches and original evidence", { exact: true })
    .click();
  await shot(section("Requirements & source evidence"), "05-skills-and-evidence.png");
  await shot(section("Suggested bullet improvements"), "06-original-and-suggested-bullets.png");
  await shot(section("Tailored cover-letter draft"), "07-cover-letter.png");
  await shot(page, "08-desktop-results.png", { fullPage: true });
  const video = page.video();
  await context.close();
  if (video) await rename(await video.path(), path.join(output, "entrance-and-workspace.webm"));
  const mobileContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    reducedMotion: "reduce",
  });
  const mobile = await mobileContext.newPage();
  await mobile.goto(base, { waitUntil: "domcontentloaded" });
  await expect(mobile.getByRole("textbox", { name: "Resume", exact: true })).toBeEnabled();
  await shot(mobile, "09-mobile-homepage.png", { fullPage: true });
  await mockedJourney(mobile);
  await mobile.getByRole("button", { name: "Analyse alignment" }).click();
  await expect(
    mobile.getByRole("heading", { name: "Review job-requirement coverage" }),
  ).toBeVisible();
  await expect(mobile.getByRole("img", { name: /out of 100 alignment/ })).toBeVisible();
  await shot(mobile, "10-mobile-results.png", { fullPage: true });
  await mobileContext.close();
  await writeFile(
    path.join(output, "index.html"),
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>MatchMyResume — UI review</title><style>body{margin:0;background:#090b16;color:#f4f4f8;font:15px/1.6 system-ui;padding:40px;max-width:1440px;margin:auto}p{color:#a1a5bb}video,img{display:block;max-width:100%;height:auto;border:1px solid #292e43;border-radius:8px}section{margin:40px 0}a{color:#a0a9ff}h2{font-size:18px}</style><h1>MatchMyResume · UI review</h1><p>All results shown here are synthetic review fixtures. No real resumes or paid AI calls were used.</p><section><h2>Entrance and workspace recording</h2><video controls src="entrance-and-workspace.webm"></video></section>${screenshots.map((file) => `<section><h2>${file.replace(/[-.]/g, " ")}</h2><a href="${file}"><img loading="lazy" src="${file}" alt="${file}"></a></section>`).join("")}</html>`,
  );
  console.log(
    `Saved ${screenshots.length} screenshots, animation recording and review gallery to ${output}`,
  );
} finally {
  await browser.close();
}
