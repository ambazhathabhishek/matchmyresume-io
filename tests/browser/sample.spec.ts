import { test, expect } from "@playwright/test";

test("explicit sample needs no consent or AI request and preserves active input privacy", async ({
  page,
}) => {
  let serverRequests = 0;
  page.on("request", (request) => {
    if (request.url().includes("/_serverFn/")) serverRequests++;
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const resume = "Synthetic private working resume. Supported API testing.";
  const job = "Synthetic working job. API testing experience is required.";
  await page.getByRole("textbox", { name: "Resume", exact: true }).fill(resume);
  await page.getByRole("textbox", { name: "Job description", exact: true }).fill(job);
  await expect(page.getByRole("checkbox")).not.toBeChecked();
  await page.getByRole("link", { name: "Explore sample analysis" }).click();
  await expect(page.getByLabel("Synthetic sample analysis")).toContainText("not a live AI result");
  await expect(page.getByText("Review required", { exact: true })).toBeVisible();
  await page.getByRole("checkbox").check();
  await expect(page.getByRole("img", { name: "73 out of 100 alignment" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Suggested bullet improvements" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Tailored cover-letter draft" })).toBeVisible();
  await page.getByText("Inspect the synthetic source documents", { exact: true }).click();
  await expect(page.getByText("Synthetic resume", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(serverRequests).toBe(0);
  expect(page.url()).not.toContain(encodeURIComponent(resume));
  await page.getByRole("link", { name: "Use your resume" }).click();
  await expect(page.getByRole("textbox", { name: "Resume", exact: true })).toHaveValue(resume);
  await expect(page.getByRole("textbox", { name: "Job description", exact: true })).toHaveValue(
    job,
  );
  await page.goto("/results");
  await expect(page.getByRole("heading", { name: "No analysis yet" })).toBeVisible();
  await page.goto("/results?sample=true");
  await page.reload();
  await expect(page.getByLabel("Synthetic sample analysis")).toBeVisible();
  await expect(page.getByText("Review required", { exact: true })).toBeVisible();
  expect(serverRequests).toBe(0);
});
