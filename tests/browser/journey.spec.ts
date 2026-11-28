import { test, expect, type Page } from "@playwright/test";
import { toCrossJSONAsync } from "seroval";
import { inputs, fixtureAnalysis } from "../fixtures";
import type { Analysis } from "../../src/lib/analysis-schema";

async function fillInputs(page: Page) {
  await page.goto("/");
  await page.getByRole("textbox", { name: "Resume", exact: true }).fill(inputs.resume);
  await page.getByRole("textbox", { name: "Job description", exact: true }).fill(inputs.job);
}
async function mockAnalysis(page: Page, analysis: Analysis = fixtureAnalysis()) {
  // Browser success tests exercise a synthetic RPC response, never a paid provider.
  const body = JSON.stringify(
    await toCrossJSONAsync({ result: { ok: true, analysis } }, { refs: new Map() }),
  );
  await page.route(/\/_serverFn\//, (route) =>
    route.fulfill({
      status: 200,
      headers: { "content-type": "application/json", "x-tss-serialized": "true" },
      body,
    }),
  );
}
async function analyse(page: Page) {
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Analyse alignment" }).click();
  await expect(
    page.getByRole("heading", { name: "Review job-requirement coverage" }),
  ).toBeVisible();
}

test("accessible input flow requires consent and recovers from unavailable AI", async ({
  page,
}) => {
  await fillInputs(page);
  const button = page.getByRole("button", { name: "Analyse alignment" });
  await expect(button).toBeDisabled();
  await page.getByRole("checkbox").check();
  await button.click();
  await expect(page.getByRole("alert")).toContainText("temporarily unavailable");
  await expect(page.getByRole("textbox", { name: "Resume", exact: true })).toHaveValue(
    inputs.resume,
  );
  await expect(button).toBeEnabled();
});

test("successful analysis is memory-only, editing survives routes and refresh clears it", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = Storage.prototype.setItem;
    (window as unknown as { documentWrites: string[] }).documentWrites = [];
    Storage.prototype.setItem = function (key, value) {
      if (key.startsWith("mmr:") || value.includes("Helped with testing"))
        (window as unknown as { documentWrites: string[] }).documentWrites.push(key);
      return original.call(this, key, value);
    };
  });
  await mockAnalysis(page);
  await fillInputs(page);
  await analyse(page);
  await expect(page.getByRole("heading", { name: "86% provisional alignment" })).toBeVisible();
  await expect(page.getByRole("img", { name: "86 out of 100 alignment" })).toBeVisible();
  await page
    .getByText("Review requirements and source excerpts (optional)", { exact: true })
    .click();
  await expect(page.getByRole("checkbox")).not.toBeChecked();
  await page.getByRole("checkbox").check();
  await expect(page.getByRole("heading", { name: "86% provisional alignment" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Suggested bullet improvements" })).toBeVisible();
  await expect(page.getByText("Supported API testing.", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Edit inputs" }).click();
  await expect(page.getByRole("textbox", { name: "Resume", exact: true })).toHaveValue(
    inputs.resume,
  );
  expect(
    await page.evaluate(() => (window as unknown as { documentWrites: string[] }).documentWrites),
  ).toEqual([]);
  expect(await page.evaluate(() => sessionStorage.getItem("mmr:session:v1"))).toBeNull();
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Resume", exact: true })).toHaveValue("");
});

test("insufficient information stays unscored despite optional review", async ({ page }) => {
  const analysis = fixtureAnalysis();
  analysis.matchScore = null;
  analysis.coverageSummary.sufficient = false;
  analysis.warnings = ["Incomplete extraction"];
  await mockAnalysis(page, analysis);
  await fillInputs(page);
  await analyse(page);
  await expect(page.getByText("Insufficient information", { exact: true })).toBeVisible();
  await page
    .getByText("Review requirements and source excerpts (optional)", { exact: true })
    .click();
  await page.getByRole("checkbox").check();
  await expect(page.getByRole("img", { name: /out of 100 alignment/ })).toHaveCount(0);
});

test("clear session removes active inputs and results", async ({ page }) => {
  await mockAnalysis(page);
  await fillInputs(page);
  await analyse(page);
  await page.getByRole("button", { name: "Clear session" }).click();
  await expect(page.getByRole("heading", { name: "No analysis yet" })).toBeVisible();
  await page.getByRole("link", { name: "Start an analysis" }).click();
  await expect(page.getByRole("textbox", { name: "Resume", exact: true })).toHaveValue("");
});

test("legacy cached personal data is deleted without restoring it", async ({ page }) => {
  await page.addInitScript(() => {
    sessionStorage.setItem("mmr:session:v1", "synthetic legacy resume");
    localStorage.setItem("mmr:analysis", "synthetic legacy result");
  });
  await page.goto("/");
  await expect(page.getByRole("textbox", { name: "Resume", exact: true })).toBeEnabled();
  expect(
    await page.evaluate(() => [
      sessionStorage.getItem("mmr:session:v1"),
      localStorage.getItem("mmr:analysis"),
    ]),
  ).toEqual([null, null]);
  await expect(page.getByRole("textbox", { name: "Resume", exact: true })).toHaveValue("");
});

test("blocked browser storage still allows an in-memory analysis and editing", async ({ page }) => {
  await page.addInitScript(() => {
    for (const key of ["sessionStorage", "localStorage"])
      Object.defineProperty(window, key, {
        get() {
          throw new Error("Storage denied");
        },
      });
  });
  await mockAnalysis(page);
  await fillInputs(page);
  await analyse(page);
  await page.getByRole("link", { name: "Edit inputs" }).click();
  await expect(page.getByRole("textbox", { name: "Resume", exact: true })).toHaveValue(
    inputs.resume,
  );
});

test("the active session expires after thirty idle minutes", async ({ page }) => {
  await mockAnalysis(page);
  await fillInputs(page);
  await page.clock.install();
  await analyse(page);
  await page.clock.fastForward(30 * 60 * 1000 + 1);
  await expect(page.getByRole("heading", { name: "No analysis yet" })).toBeVisible();
});

test("oversized uploads are rejected locally", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("checkbox").check();
  const upload = page.getByLabel("Upload resume", { exact: true });
  await upload.setInputFiles({
    name: "resume.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.alloc(3 * 1024 * 1024 + 1),
  });
  await expect(page.getByRole("alert")).toContainText("up to 3 MB");
});

test("DOCX extracts locally in a worker without an AI request", async ({ page }) => {
  let paidRequests = 0;
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().includes("_serverFn")) paidRequests++;
  });
  await page.goto("/");
  await page.getByRole("checkbox").check();
  const upload = page.getByLabel("Upload resume", { exact: true });
  await upload.setInputFiles("tests/fixtures/resume.docx");
  await expect(page.getByRole("textbox", { name: "Resume", exact: true })).toHaveValue(
    /Worked with Java and SQL for two years/,
  );
  expect(paidRequests).toBe(0);
});

test("the server rejects large request bodies before parsing", async ({ request }) => {
  const response = await request.post("/", {
    data: Buffer.alloc(5 * 1024 * 1024),
    headers: { "content-type": "application/json" },
  });
  expect(response.status()).toBe(413);
});
