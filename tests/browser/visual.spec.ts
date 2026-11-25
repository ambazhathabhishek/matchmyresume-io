import { test, expect, type Page } from "@playwright/test";
import { toCrossJSONAsync } from "seroval";
import { visualInputs, visualAnalysis } from "../visual-fixture";

async function mockResult(page: Page) {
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
}
async function showResults(page: Page) {
  await mockResult(page);
  await page.goto("/");
  await page.getByRole("textbox", { name: "Resume", exact: true }).fill(visualInputs.resume);
  await page.getByRole("textbox", { name: "Job description", exact: true }).fill(visualInputs.job);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Analyse alignment" }).click();
  await expect(page.getByText("Review required", { exact: true })).toBeVisible();
  await page.getByRole("checkbox").check();
  await expect(page.getByRole("img", { name: /out of 100 alignment/ })).toBeVisible();
}
for (const width of [1440, 1024, 768, 390]) {
  test(`dark homepage and complete results stay within ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: "Make your resume match your ambition." }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Analyze your resume" }).click();
    await expect(page.getByRole("textbox", { name: "Resume", exact: true })).toBeFocused();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    const cards = page.locator(".mm-document");
    const first = await cards.nth(0).boundingBox(),
      second = await cards.nth(1).boundingBox();
    expect(first).not.toBeNull();
    expect(second).not.toBeNull();
    if (width >= 768) expect(Math.abs(first!.y - second!.y)).toBeLessThan(2);
    else expect(second!.y).toBeGreaterThan(first!.y + first!.height);
    await showResults(page);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await expect(page.getByRole("heading", { name: "Category breakdown" })).toBeVisible();
    for (const status of ["strong", "partial", "missing", "uncertain"])
      await expect(page.locator(`.mm-status-${status}`).first()).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Suggested bullet improvements" }),
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: "Tailored cover-letter draft" })).toBeVisible();
    await expect(page.getByRole("textbox")).toHaveCount(0);
  });
}

test("entrance is staggered, finishes under two seconds and does not replay", async ({ page }) => {
  await mockResult(page);
  await page.goto("/");
  const words = page.locator(".mm-hero-word");
  await expect(words).toHaveCount(6);
  const timing = await words.evaluateAll((elements) =>
    elements.map((element) => {
      const style = getComputedStyle(element);
      return {
        name: style.animationName,
        delay: parseFloat(style.animationDelay),
        duration: parseFloat(style.animationDuration),
      };
    }),
  );
  expect(timing[0].name).toBe("mm-word-enter");
  expect(timing[1].delay - timing[0].delay).toBeCloseTo(0.08);
  expect(Math.max(...timing.map((row) => row.delay + row.duration))).toBeLessThan(2);
  await page.getByRole("textbox", { name: "Resume", exact: true }).fill(visualInputs.resume);
  await page.getByRole("textbox", { name: "Job description", exact: true }).fill(visualInputs.job);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Analyse alignment" }).click();
  await page.getByRole("link", { name: "Edit inputs" }).click();
  await expect(page.locator("[data-entrance]")).toHaveAttribute("data-entrance", "false");
  expect(
    await page
      .locator(".mm-hero-word")
      .first()
      .evaluate((element) => getComputedStyle(element).animationName),
  ).toBe("none");
});

test("reduced motion disables entrance, retains headline and preserves focus", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  expect(
    await page
      .locator(".mm-hero-word")
      .first()
      .evaluate((element) => getComputedStyle(element).animationName),
  ).toBe("none");
  await page.getByRole("button", { name: "Analyze your resume" }).click();
  await expect(page.getByRole("textbox", { name: "Resume", exact: true })).toBeFocused();
  const focus = await page
    .getByRole("textbox", { name: "Resume", exact: true })
    .evaluate((element) => getComputedStyle(element).boxShadow);
  expect(focus).not.toBe("none");
});
