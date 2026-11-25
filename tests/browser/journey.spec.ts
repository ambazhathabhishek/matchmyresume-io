import { test, expect } from "@playwright/test";
import { buildAnalysis } from "../../src/lib/analysis";
const inputs = {
  resume: "Worked with Java and SQL.\n- Assisted  a team of 3 developers.",
  job: "Java experience is required.",
};
const analysis = buildAnalysis(
  {
    criteria: [
      {
        keyword: "Java",
        jobQuote: inputs.job,
        category: "skills",
        priority: "required",
        status: "strong",
        resumeQuote: "Worked with Java and SQL.",
      },
    ],
  },
  inputs.resume,
  inputs.job,
);

test("accessible input flow requires consent and recovers from unavailable AI", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("textbox", { name: "Resume", exact: true }).fill(inputs.resume);
  await page.getByRole("textbox", { name: "Job description", exact: true }).fill(inputs.job);
  const analyse = page.getByRole("button", { name: "Analyse alignment" });
  await expect(analyse).toBeDisabled();
  await page.getByRole("checkbox").check();
  await expect(analyse).toBeEnabled();
  await analyse.click();
  await expect(page.getByRole("alert")).toContainText("temporarily unavailable");
  await expect(page.getByRole("textbox", { name: "Resume", exact: true })).toHaveValue(
    inputs.resume,
  );
  await expect(analyse).toBeEnabled();
});

test("results explain evidence, restore inputs, and clear personal data", async ({ page }) => {
  await page.addInitScript(
    ({ inputs, analysis }) => {
      sessionStorage.setItem(
        "mmr:session:v1",
        JSON.stringify({ inputs, analysis, expires: Date.now() + 1_800_000 }),
      );
    },
    { inputs, analysis },
  );
  await page.goto("/results");
  await expect(page.getByRole("heading", { name: "How this score works" })).toBeVisible();
  await expect(page.getByText("not a hiring probability", { exact: false })).toBeVisible();
  await expect(page.getByRole("cell", { name: "“Worked with Java and SQL.”" })).toBeVisible();
  await page.getByRole("link", { name: "Edit inputs" }).click();
  await expect(page.getByRole("textbox", { name: "Resume", exact: true })).toHaveValue(
    inputs.resume,
  );
  await page.getByRole("button", { name: "Clear session" }).click();
  await expect(page.getByRole("textbox", { name: "Resume", exact: true })).toHaveValue("");
  expect(await page.evaluate(() => sessionStorage.getItem("mmr:session:v1"))).toBeNull();
});

test("malformed stored results recover to an empty state", async ({ page }) => {
  await page.addInitScript(() =>
    sessionStorage.setItem("mmr:session:v1", '{"analysis":{"skills":null}}'),
  );
  await page.goto("/results");
  await expect(page.getByRole("heading", { name: "No analysis yet" })).toBeVisible();
});

test("expired sessions are removed", async ({ page }) => {
  await page.addInitScript(
    ({ inputs, analysis }) =>
      sessionStorage.setItem(
        "mmr:session:v1",
        JSON.stringify({ inputs, analysis, expires: Date.now() - 1 }),
      ),
    { inputs, analysis },
  );
  await page.goto("/results");
  await expect(page.getByRole("heading", { name: "No analysis yet" })).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem("mmr:session:v1"))).toBeNull();
});

test("storage denial does not crash the input page", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "sessionStorage", {
      get() {
        throw new Error("Storage denied");
      },
    }),
  );
  await page.goto("/");
  await expect(page.getByRole("textbox", { name: "Resume", exact: true })).toBeVisible();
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
