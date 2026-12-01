import { test, expect } from "@playwright/test";
import fs from "node:fs/promises";
import {
  sampleCatalogue,
  getCombination,
  sampleDemonstrationLabel,
} from "../../src/lib/sample-library";
const screenshotDirectory =
  process.env.SAMPLE_COMBINATION_SCREENSHOT_DIR ?? "test-results/sample-combinations";
const captures = new Set([
  "07-kestrel--01-northstar",
  "08-bluehaven--02-avenridge",
  "03-brightvale--02-avenridge",
  "01-northstar--10-cobalt",
]);
for (const width of [1440, 390])
  test(`all 100 independent selections work offline without AI at ${width}px`, async ({ page }) => {
    test.setTimeout(240_000);
    await page.setViewportSize({ width, height: 1000 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    let aiCalls = 0;
    page.on("request", (r) => {
      if (/\/_serverFn\/|ai\.gateway\.lovable\.dev|api\.openai\.com/.test(r.url())) aiCalls++;
    });
    await page.goto("/samples");
    await expect(
      page.getByRole("combobox", { name: "Resume selector" }).locator("option"),
    ).toHaveCount(10);
    await expect(
      page.getByRole("combobox", { name: "Job-description selector" }).locator("option"),
    ).toHaveCount(10);
    await expect(page.getByText(sampleDemonstrationLabel, { exact: true })).toBeVisible();
    await fs.mkdir(screenshotDirectory, { recursive: true });
    await page.screenshot({
      path: `${screenshotDirectory}/${width}-catalogue.png`,
      fullPage: true,
    });
    // Load both route assets once. Thereafter all hundred results must work offline.
    await page.getByRole("link", { name: "View selected assessment", exact: true }).click();
    await expect(page.getByRole("heading", { name: "92% illustrative alignment" })).toBeVisible();
    await page.getByRole("link", { name: "Change resume or job", exact: true }).click();
    await page.context().setOffline(true);
    for (const candidate of sampleCatalogue)
      for (const job of sampleCatalogue) {
        const result = getCombination(candidate.id, job.id)!;
        await page.getByRole("combobox", { name: "Resume selector" }).selectOption(candidate.id);
        await page.getByRole("combobox", { name: "Job-description selector" }).selectOption(job.id);
        await expect(
          page.getByText(
            `Selected comparison: ${candidate.candidate} → ${job.role} at ${job.company}.`,
            { exact: true },
          ),
        ).toBeVisible();
        await page.getByRole("link", { name: "View selected assessment", exact: true }).click();
        const banner = page.getByLabel("Synthetic sample analysis");
        await expect(banner).toContainText(candidate.candidate);
        await expect(banner).toContainText(job.company);
        await expect(banner).toContainText(job.role);
        await expect(
          page.getByRole("heading", {
            name: `${result.analysis.matchScore}% illustrative alignment`,
          }),
        ).toBeVisible();
        await expect(page.locator(".mm-comparison")).toHaveCount(3);
        await expect(page.locator(".mm-letter-copy")).toContainText(candidate.candidate);
        await expect(page.locator(".mm-letter-copy")).toContainText(job.company);
        await expect(
          page.getByRole("link", { name: "Download fictional resume", exact: true }),
        ).toHaveAttribute("download", candidate.resumeFile);
        await expect(
          page.getByRole("link", {
            name: "Download supplied job descriptions (all 10)",
            exact: true,
          }),
        ).toHaveAttribute("download", job.jobFile);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
        if (captures.has(result.id))
          await page.screenshot({
            path: `${screenshotDirectory}/${width}-${result.id}.png`,
            fullPage: true,
          });
        await page.getByRole("link", { name: "Change resume or job", exact: true }).click();
        await expect(page.getByRole("combobox", { name: "Resume selector" })).toHaveValue(
          candidate.id,
        );
        await expect(page.getByRole("combobox", { name: "Job-description selector" })).toHaveValue(
          job.id,
        );
      }
    expect(aiCalls).toBe(0);
    await page.context().setOffline(false);
    await page.getByRole("link", { name: "Use your resume", exact: true }).click();
    await expect(page.getByRole("textbox", { name: "Resume", exact: true })).toHaveValue("");
    await expect(page.getByRole("textbox", { name: "Job description", exact: true })).toHaveValue(
      "",
    );
  });

test("changing only the job preserves the candidate; invalid IDs never receive a result", async ({
  page,
}) => {
  await page.goto("/samples?candidate=07-kestrel&job=01-northstar");
  await page.getByRole("link", { name: "View selected assessment", exact: true }).click();
  await page.getByRole("link", { name: "Next sample", exact: true }).click();
  await expect(page.getByLabel("Synthetic sample analysis")).toContainText("Rebecca Thornbury");
  await expect(page.getByLabel("Synthetic sample analysis")).toContainText("Avenridge Consulting");
  await page.getByRole("link", { name: "Change resume or job", exact: true }).click();
  await page
    .getByRole("link", { name: "View Northstar Digital Works assessment", exact: true })
    .click();
  await expect(page.getByLabel("Synthetic sample analysis")).toContainText("Hannah Okafor-Lisle");
  await expect(page.getByRole("heading", { name: "92% illustrative alignment" })).toBeVisible();
  await page.goto("/results?sample=true&candidate=unknown&scenario=01-northstar");
  await expect(page.getByRole("heading", { name: "Sample not found" })).toBeVisible();
  await page.goto("/results?sample=true&candidate=01-northstar&scenario=unknown");
  await expect(page.getByRole("heading", { name: "Sample not found" })).toBeVisible();
});
