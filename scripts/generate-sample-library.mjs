// Offline authoring utility; never imported by the application or called by a visitor.
// Run: node --experimental-strip-types scripts/generate-sample-library.mjs
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import mammoth from "mammoth";
import { format, resolveConfig } from "prettier";
import { sourceUnits } from "../src/lib/evidence.ts";
import { CATEGORIES, AnalysisSchema } from "../src/lib/analysis-schema.ts";
import { buildHolisticAnalysis, HolisticCompletionSchema } from "../src/lib/holistic-analysis.ts";
import { assessments } from "./sample-assessments.mjs";
const directory = "public/samples";
const jobFile = "MatchMyResume_10_Fictional_Job_Descriptions.docx";
const read = async (file) =>
  (await mammoth.extractRawText({ path: path.join(directory, file) })).value
    .split(/\r?\n/)
    .filter((line) => line.trim())
    .join("\n");
const book = await read(jobFile);
const headings = [...book.matchAll(/^(\d{2})\. (.+)$/gm)];
if (headings.length !== 10 || assessments.length !== 10)
  throw Error("Expected exactly ten supplied pairs");
const files = await fs.readdir(directory);
const output = [];
for (const [i, heading] of headings.entries()) {
  const number = heading[1],
    company = heading[2];
  const resumeFile = files.find((file) => file.startsWith(number + "_") && file.endsWith(".docx"));
  if (!resumeFile) throw Error("Missing supplied resume " + number);
  const inputs = {
    resume: await read(resumeFile),
    job: book.slice(heading.index, headings[i + 1]?.index ?? book.length).replace(/\n$/, ""),
  };
  const role = inputs.job.match(/^Position: (.+)$/m)[1];
  const r = sourceUnits(inputs.resume, "r"),
    j = sourceUnits(inputs.job, "j");
  const find = (units, fragment) => {
    const unit = units.find((unit) => unit.text.includes(fragment));
    if (!unit) throw Error(number + ": unmatched source " + fragment);
    return unit;
  };
  const author = assessments[i];
  const skills = author.matches.map(
    ([category, skill, job, resume, status, explanation, priority = "required"]) => ({
      category,
      skill,
      priority,
      status,
      explanation,
      jobUnitIds: [find(j, job).id],
      resumeUnitIds: [find(r, resume).id],
    }),
  );
  const bulletRewrites = author.drafts.map(([fragment, before, after]) => {
    const original = find(r, fragment);
    return {
      sourceUnitId: original.id,
      after: original.text.replace(before, after),
      why: "Clearer professional action wording, retaining the original scope, named facts and metrics.",
    };
  });
  const coverLetter = author.drafts.map(([fragment], index) => {
    const original = find(r, fragment);
    return {
      text: "I " + original.text[0].toLowerCase() + original.text.slice(1),
      resumeUnitIds: [original.id],
      jobUnitIds: [find(j, author.letterJobs[index]).id],
    };
  });
  const categories = Object.keys(CATEGORIES).map((category, index) => ({
    category,
    score: author.categories[index],
    assessment: skills
      .filter((row) => row.category === category)
      .map((row) => row.explanation)
      .join(" ")
      .slice(0, 400),
  }));
  const completion = HolisticCompletionSchema.parse({
    matchScore: author.score,
    verdict: "Strong illustrative alignment with evidence-specific limitations",
    summary: author.summary,
    categories,
    skills,
    bulletRewrites,
    coverLetter,
  });
  const issues = [];
  const analysis = buildHolisticAnalysis(completion, inputs, (paths) => issues.push(...paths));
  if (analysis.matchScore !== author.score)
    throw Error(number + ": factual score conflict " + issues.join(","));
  if (
    analysis.bulletRewrites.length !== 3 ||
    analysis.coverLetterSources.length !== 3 ||
    issues.length
  )
    throw Error(number + ": sample failed factual validation " + issues.join(","));
  analysis.coverLetter = analysis.coverLetter.replace(
    "I am applying for this role.",
    `I am applying for the ${role} role at ${company}.`,
  );
  const candidate = inputs.resume.split("\n")[0];
  analysis.coverLetter = analysis.coverLetter.replace("[Your name]", candidate);
  analysis.warnings.unshift(
    "Fictional, precomputed portfolio demonstration. This illustrative score is authored for this matching pair, not a live AI evaluation or hiring prediction.",
  );
  output.push({
    id: number + "-" + company.toLowerCase().split(" ")[0],
    number,
    company,
    role,
    candidate,
    resumeFile,
    jobFile,
    inputs,
    analysis: AnalysisSchema.parse(analysis),
  });
}
const code =
  '// Generated offline from unchanged supplied DOCX files and curated sample assessments.\nimport type { SampleScenario } from "../sample-library.ts";\nconst scenarios: SampleScenario[] = ' +
  JSON.stringify(output, null, 2) +
  ";\nexport default scenarios;\n";
await fs.writeFile(
  "src/lib/samples/scenarios.ts",
  await format(code, {
    ...(await resolveConfig("src/lib/samples/scenarios.ts")),
    parser: "typescript",
  }),
);
const hashes = {};
for (const file of [...files.filter((file) => file.endsWith(".docx"))].sort())
  hashes[file] = crypto
    .createHash("sha256")
    .update(await fs.readFile(path.join(directory, file)))
    .digest("hex");
await fs.writeFile(
  path.join(directory, "source-manifest.json"),
  JSON.stringify(hashes, null, 2) + "\n",
);
console.log("Generated ten static holistic-ai-v1 assessments. No AI requests made.");
