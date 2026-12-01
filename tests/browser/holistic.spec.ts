import { test, expect } from "@playwright/test";
import { toCrossJSONAsync } from "seroval";
import { holisticCompletion, holisticInputs } from "../holistic-fixtures";
import { runAnalysis } from "../../src/lib/ai-workflow";
test("holistic AI score and accurate methodology render in the unchanged results layout", async ({
  page,
}) => {
  const result = await runAnalysis(
    holisticInputs,
    async (_stage, schema, _prompt, _input, normalize) =>
      schema.parse(normalize!(holisticCompletion)),
  );
  const body = JSON.stringify(
    await toCrossJSONAsync({ result: { ok: true, analysis: result } }, { refs: new Map() }),
  );
  await page.route(/\/_serverFn\//, (route) =>
    route.fulfill({
      status: 200,
      headers: { "content-type": "application/json", "x-tss-serialized": "true" },
      body,
    }),
  );
  await page.goto("/");
  await page.getByRole("textbox", { name: "Resume", exact: true }).fill(holisticInputs.resume);
  await page
    .getByRole("textbox", { name: "Job description", exact: true })
    .fill(holisticInputs.job);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: /Analyse alignment/i }).click();
  await expect(page.getByText("73% provisional alignment")).toBeVisible();
  await page.getByText("How this score works", { exact: true }).click();
  await expect(
    page.getByText(/no fixed credit schedule, weighted sum or coverage multiplier/),
  ).toBeVisible();
  await expect(page.getByText(/strong = 1, partial = 0.5/)).toHaveCount(0);
  await expect(page.getByText("Supported API testing.", { exact: true })).toBeVisible();
});
