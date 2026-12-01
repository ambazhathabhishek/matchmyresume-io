import { test, expect } from "@playwright/test";
import fs from "node:fs/promises";
import crypto from "node:crypto";
import { toCrossJSONAsync } from "seroval";
import { holisticCompletion, holisticInputs } from "../holistic-fixtures";
import { runAnalysis } from "../../src/lib/ai-workflow";
import { sampleCatalogue } from "../../src/lib/sample-library";
const artifactDirectory =
  process.env.SAMPLE_SCREENSHOT_DIR ?? "test-results/sample-library-gallery";

for (const width of [1440, 390])
  test(`all ten samples, exact DOCX downloads and zero AI calls at ${width}px`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width, height: 1000 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    let aiRequests = 0;
    page.on("request", (request) => {
      if (request.url().includes("/_serverFn/") || request.url().includes("ai.gateway.lovable.dev"))
        aiRequests++;
    });
    const hashes = JSON.parse(await fs.readFile("public/samples/source-manifest.json", "utf8"));
    await fs.mkdir(artifactDirectory, { recursive: true });
    await page.goto("/");
    await expect(page.getByRole("textbox", { name: "Resume", exact: true })).toHaveValue("");
    await expect(page.getByRole("textbox", { name: "Job description", exact: true })).toHaveValue(
      "",
    );
    await page.getByRole("link", { name: "Explore sample analysis" }).click();
    await expect(page.getByRole("heading", { name: "Ten resumes. Ten roles." })).toBeVisible();
    await expect(page.getByRole("article")).toHaveCount(10);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({ path: `${artifactDirectory}/${width}-catalogue.png`, fullPage: true });
    for (const [index, sample] of sampleCatalogue.entries()) {
      await page
        .getByRole("link", { name: `View ${sample.company} assessment`, exact: true })
        .click();
      await expect(page.getByLabel("Synthetic sample analysis")).toContainText(sample.company);
      await expect(
        page.getByRole("heading", { name: `${sample.score}% illustrative alignment` }),
      ).toBeVisible();
      await expect(page.getByRole("heading", { name: "Category breakdown" })).toBeVisible();
      await expect(page.locator(".mm-comparison")).toHaveCount(3);
      await expect(page.locator(".mm-letter-copy")).toContainText(sample.candidate);
      await page.getByText("Inspect the synthetic source documents", { exact: true }).click();
      await expect(page.getByText("Synthetic resume", { exact: true })).toBeVisible();
      await expect(page.getByText("Synthetic job description", { exact: true })).toBeVisible();
      for (const [name, file] of [
        ["Download fictional resume", sample.resumeFile],
        ["Download supplied job descriptions (all 10)", sample.jobFile],
      ]) {
        const [download] = await Promise.all([
          page.waitForEvent("download"),
          page.getByRole("link", { name, exact: true }).click(),
        ]);
        expect(download.suggestedFilename()).toBe(file);
        const bytes = await fs.readFile((await download.path())!);
        expect(crypto.createHash("sha256").update(bytes).digest("hex")).toBe(hashes[file]);
      }
      // Keep source excerpts collapsed for a readable full-page screenshot.
      await page.getByText("Inspect the synthetic source documents", { exact: true }).click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await page.screenshot({
        path: `${artifactDirectory}/${width}-${sample.id}.png`,
        fullPage: true,
      });
      if (index < 9) {
        await page.getByRole("link", { name: "Next sample", exact: true }).click();
        await expect(page.getByLabel("Synthetic sample analysis")).toContainText(
          sampleCatalogue[index + 1].company,
        );
        await page.getByRole("link", { name: "Previous sample", exact: true }).click();
        await expect(page.getByLabel("Synthetic sample analysis")).toContainText(sample.company);
      }
      await page.getByRole("link", { name: "Change resume or job", exact: true }).click();
    }
    await page.getByRole("link", { name: "Use your resume", exact: true }).click();
    await expect(page.getByRole("textbox", { name: "Resume", exact: true })).toHaveValue("");
    await expect(page.getByRole("textbox", { name: "Job description", exact: true })).toHaveValue(
      "",
    );
    expect(aiRequests).toBe(0);
  });

test("sample browsing preserves active inputs and consent, with no cross-pair fallback", async ({
  page,
}) => {
  let calls = 0;
  page.on("request", (request) => {
    if (request.url().includes("/_serverFn/")) calls++;
  });
  await page.goto("/");
  const resume = "Synthetic private working resume. Supported API testing.";
  const job = "Synthetic working job. API testing experience is required.";
  await page.getByRole("textbox", { name: "Resume", exact: true }).fill(resume);
  await page.getByRole("textbox", { name: "Job description", exact: true }).fill(job);
  await page.getByRole("checkbox").check();
  await page.getByRole("link", { name: "Explore sample analysis" }).click();
  await page.getByRole("link", { name: `View ${sampleCatalogue[4].company} assessment` }).click();
  await page.getByRole("link", { name: "Use your resume", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Resume", exact: true })).toHaveValue(resume);
  await expect(page.getByRole("textbox", { name: "Job description", exact: true })).toHaveValue(
    job,
  );
  // Consent is deliberately page-local in the existing form and resets on route remount.
  await expect(page.getByRole("checkbox")).not.toBeChecked();
  await page.goto("/results?sample=true&scenario=01-northstar%2B10-cobalt");
  await expect(page.getByRole("heading", { name: "Sample not found" })).toBeVisible();
  await expect(page.getByRole("img", { name: /out of 100 alignment/ })).toHaveCount(0);
  await page.goto("/results");
  await expect(page.getByRole("heading", { name: "No analysis yet" })).toBeVisible();
  await page.goto("/results?sample=true");
  await page.reload();
  await expect(page.getByLabel("Synthetic sample analysis")).toContainText(
    sampleCatalogue[0].company,
  );
  expect(calls).toBe(0);
});

test("returning from samples retains an existing live assessment without another analysis request", async ({
  page,
}) => {
  const analysis = await runAnalysis(
    holisticInputs,
    async (_stage, schema, _prompt, _input, normalize) =>
      schema.parse(normalize!(holisticCompletion)),
  );
  const body = JSON.stringify(
    await toCrossJSONAsync({ result: { ok: true, analysis } }, { refs: new Map() }),
  );
  let calls = 0;
  await page.route(/\/_serverFn\//, (route) => {
    calls++;
    return route.fulfill({
      status: 200,
      headers: { "content-type": "application/json", "x-tss-serialized": "true" },
      body,
    });
  });
  await page.goto("/");
  await page.getByRole("textbox", { name: "Resume", exact: true }).fill(holisticInputs.resume);
  await page
    .getByRole("textbox", { name: "Job description", exact: true })
    .fill(holisticInputs.job);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Analyse alignment" }).click();
  await expect(page.getByRole("heading", { name: "73% provisional alignment" })).toBeVisible();
  await page.getByRole("link", { name: "Edit inputs" }).click();
  await page.getByRole("link", { name: "Explore sample analysis" }).click();
  await page.getByRole("combobox", { name: "Resume selector" }).selectOption("03-brightvale");
  await page
    .getByRole("combobox", { name: "Job-description selector" })
    .selectOption("02-avenridge");
  await page.getByRole("link", { name: "View selected assessment", exact: true }).click();
  await expect(page.getByRole("heading", { name: "64% illustrative alignment" })).toBeVisible();
  await page.goBack();
  await page.goBack();
  await page.goBack();
  await expect(page.getByRole("heading", { name: "73% provisional alignment" })).toBeVisible();
  expect(calls).toBe(1);
});
