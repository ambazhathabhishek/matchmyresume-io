import { test, expect } from "@playwright/test";
import { toCrossJSONAsync } from "seroval";
import { marketingScenario } from "../functional-fixtures";
for (const kind of ["strong", "partial", "weak"] as const)
  test(`complete ${kind} assessment displays immediately without mandatory review`, async ({
    page,
  }) => {
    const scenario = marketingScenario(kind, true);
    const result = scenario.result();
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
    await page.getByRole("textbox", { name: "Resume", exact: true }).fill(scenario.resume);
    await page.getByRole("textbox", { name: "Job description", exact: true }).fill(scenario.job);
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Analyse alignment" }).click();
    await expect(
      page.getByRole("img", { name: `${result.matchScore} out of 100 alignment` }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: `${result.matchScore}% provisional alignment` }),
    ).toBeVisible();
    await expect(page.getByText(/Requirement review is optional/)).toBeVisible();
    await expect(page.getByRole("checkbox")).not.toBeVisible();
    await expect(page.getByRole("heading", { name: "Category breakdown" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Keywords to review" })).toBeVisible();
    if (kind !== "weak") {
      await expect(
        page.getByText("Coordinated Salesforce and LeadSquared workflows for customer outreach.", {
          exact: true,
        }),
      ).toBeVisible();
      await expect(page.locator(".mm-letter-copy")).toContainText("CRM Marketing Manager");
    } else await expect(page.locator(".mm-letter-copy")).not.toContainText("certification");
    await page
      .getByText("Review requirements and source excerpts (optional)", { exact: true })
      .click();
    await page.getByRole("checkbox").check();
    await expect(
      page.getByRole("img", { name: `${result.matchScore} out of 100 alignment` }),
    ).toBeVisible();
    await expect(page.getByText(/Excerpt \d+ · Needs clarification/)).toBeVisible();
  });
