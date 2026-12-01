// Offline editorial compilation. Never imported by the application.
// node --experimental-strip-types scripts/generate-cross-pairs.mjs
import fs from "node:fs/promises";
import crypto from "node:crypto";
import { format, resolveConfig } from "prettier";
import originals from "../src/lib/samples/scenarios.ts";
import { crossPairReviews } from "./cross-pair-assessments.mjs";
import { AnalysisSchema, CATEGORIES } from "../src/lib/analysis-schema.ts";
import { HolisticCompletionSchema, buildHolisticAnalysis } from "../src/lib/holistic-analysis.ts";
import { sourceUnits, containsTerm } from "../src/lib/evidence.ts";
import { writingRisk } from "../src/lib/writing.ts";
const label =
  "Precomputed fictional portfolio demonstration. Illustrative assessment, not live AI analysis or a hiring prediction.";
const statusNames = { S: "strong", P: "partial", T: "transferable", M: "missing" };
const explanations = {
  S: "The original excerpt directly supports this responsibility at the scope requested.",
  P: "The cited evidence covers part of this responsibility, not its complete scope. Review the remaining requirement before describing a full match.",
  T: "The cited work offers a transferable foundation, not direct experience of the complete responsibility. Keep the original scope explicit.",
  M: "Not demonstrated in the supplied resume; the cited professional background is context, not evidence that this requirement is met.",
};
const keywords = [
  [
    "customer service",
    "customer enquiries",
    "CRM",
    "customer onboarding",
    "SaaS",
    "communication",
    "retention",
    "reports",
  ],
  [
    "business analysis",
    "business requirements",
    "business processes",
    "Microsoft Excel",
    "Power BI",
    "consulting",
    "Communicate findings",
    "deliverables",
    "SQL",
  ],
  [
    "marketing",
    "campaigns",
    "social media",
    "Google Analytics",
    "digital campaigns",
    "content",
    "Google Ads",
    "email marketing",
  ],
  [
    "finance operations",
    "reconciliation",
    "discrepancies",
    "Microsoft Excel",
    "operational controls",
    "documentation",
    "AML",
    "financial reporting",
  ],
  [
    "project coordination",
    "project activities",
    "Microsoft Project",
    "scheduling conflicts",
    "project planning",
    "stakeholder",
    "Agile",
    "resource planning",
  ],
  [
    "recruitment",
    "interview",
    "applicant tracking systems",
    "applications",
    "HR administration",
    "applicants",
    "confidential",
    "sourcing",
  ],
  [
    "account management",
    "portfolio",
    "negotiation",
    "CRM",
    "enterprise",
    "account reviews",
    "account growth",
    "implementation",
  ],
  [
    "data analysis",
    "validate",
    "Power BI",
    "SQL",
    "trends",
    "datasets",
    "communicate",
    "automated reporting",
    "Python",
    "Microsoft Excel",
  ],
  [
    "supply chain",
    "inventory",
    "suppliers",
    "ERP",
    "distribution",
    "reports",
    "demand forecasting",
    "stock discrepancies",
  ],
  [
    "software",
    "application components",
    "programming",
    "software tests",
    "Git",
    "computer science",
    "software development practices",
    "REST APIs",
  ],
];
const results = {};
const approvedHashes = JSON.parse(await fs.readFile("tests/approved-sample-hashes.json", "utf8"));
for (const original of originals)
  if (
    crypto.createHash("sha256").update(JSON.stringify(original.analysis)).digest("hex") !==
    approvedHashes[original.id]
  )
    throw Error("Approved matching result changed: " + original.id);
for (const candidate of originals) {
  const resume = sourceUnits(candidate.inputs.resume, "r");
  const reviews = crossPairReviews[candidate.number]?.trim().split("\n");
  if (reviews?.length !== 9)
    throw Error("Expected nine explicit cross-pair reviews for " + candidate.id);
  const seen = new Set();
  for (const line of reviews) {
    const [jobNumber, scoreText, categoryText, evidenceText, summary] = line.split("|");
    if (seen.has(jobNumber) || candidate.number === jobNumber)
      throw Error("Duplicate or diagonal editorial row");
    seen.add(jobNumber);
    const target = originals.find((s) => s.number === jobNumber);
    if (!target) throw Error("Unknown job");
    const key = candidate.id + "--" + target.id;
    const decisions = evidenceText.split(",");
    const criteria = structuredClone(target.analysis.skills);
    if (jobNumber === "02") {
      criteria[3].keyword = "Microsoft Excel";
      const sql = sourceUnits(target.inputs.job, "j").find((unit) =>
        unit.text.includes("Familiarity with SQL"),
      );
      if (!sql) throw Error("Missing original SQL requirement");
      criteria.push({
        ...criteria[3],
        keyword: "SQL",
        priority: "preferred",
        jobUnitIds: [sql.id],
        jobUnitId: sql.id,
        jobQuote: sql.text,
      });
    }
    if (jobNumber === "08") {
      criteria[3].keyword = "SQL";
      const job = sourceUnits(target.inputs.job, "j");
      const python = job.find((unit) => unit.text.includes("Exposure to Python"));
      if (!python) throw Error("Missing original Python requirement");
      criteria.push({
        ...criteria[3],
        keyword: "Python",
        priority: "preferred",
        jobUnitIds: [python.id],
        jobUnitId: python.id,
        jobQuote: python.text,
      });
      const excel = job.find((unit) =>
        unit.text.includes("Good working knowledge of Microsoft Excel"),
      );
      if (!excel) throw Error("Missing original Excel requirement");
      criteria.push({
        ...criteria[3],
        keyword: "Microsoft Excel",
        priority: "required",
        jobUnitIds: [excel.id],
        jobUnitId: excel.id,
        jobQuote: excel.text,
      });
    }
    if (decisions.length !== criteria.length)
      throw Error(key + ": explicit evidence decision missing");
    const rows = criteria.map((criterion, index) => {
      const decision = /^([SPTM])(\d+)$/.exec(decisions[index]);
      if (!decision) throw Error(key + ": invalid evidence decision");
      const source = resume.find((unit) => unit.id === "r" + decision[2]);
      if (!source) throw Error(key + ": unknown resume source");
      return {
        skill: criterion.keyword,
        category: criterion.category,
        priority: criterion.priority,
        status: statusNames[decision[1]],
        jobUnitIds: criterion.jobUnitIds ?? [criterion.jobUnitId],
        resumeUnitIds: [source.id],
        explanation: explanations[decision[1]],
      };
    });
    const scores = categoryText.split(",").map(Number);
    if (scores.length !== 5 || scores.some((s) => !Number.isInteger(s) || s < 0 || s > 100))
      throw Error(key + ": invalid category assessments");
    const categories = Object.keys(CATEGORIES).map((category, index) => {
      const relevant = rows.filter((row) => row.category === category);
      return {
        category,
        score: relevant.length ? scores[index] : null,
        assessment:
          relevant.map((row) => `${row.skill}: ${row.status}.`).join(" ") +
          " Read the source-linked conclusions for the scope and limitations.",
      };
    });
    const bulletRewrites = candidate.analysis.bulletRewrites.map((row) => ({
      sourceUnitId: row.sourceUnitId,
      after: row.after,
      why: row.why,
    }));
    const letter = [];
    for (const row of rows.filter((row) => row.status !== "missing")) {
      const source = resume.find((unit) => unit.id === row.resumeUnitIds[0]);
      if (
        (!/^(?:I |Set |Kept |Build |Write |Resolve |Keep |Look |Run |Review |Perform |Rewrote |Maintain |Document |Track |Spotted |Introduced |Worked|Ran |Mapped|Built |Developed|Wrote |Prepared|Maintained|Produced|Rebuilt|Investigated|Documented|Answered|Handled|Resolved|Processed|Logged|Trained|Organise|Coordinate|Support |Manage |Screen |Write |Collect |Prepare |Produce |Reviewed|Raise |Plan |Monitor |Contribute|Combine |Meet |Cleaned|Automated|Take |Fixed |Raised )/.test(
          source.text,
        ) &&
          !source.text.includes(": ")) ||
        letter.some((p) => p.resumeUnitIds[0] === source.id)
      )
        continue;
      const text = source.text.startsWith("I ")
        ? source.text
        : source.text.includes(": ") && !/^(?:Run|Prepare|Produce|Build|Write) /.test(source.text)
          ? "My experience includes " + source.text.split(": ").slice(1).join(": ")
          : "I " + source.text[0].toLowerCase() + source.text.slice(1);
      if (
        writingRisk(text, source.text, target.inputs.job, { reviewed: true, allowOmissions: true })
      )
        continue;
      letter.push({ text, resumeUnitIds: [source.id], jobUnitIds: row.jobUnitIds });
      if (letter.length === 3) break;
    }
    if (!letter.length) throw Error(key + ": no supported letter background");
    const completion = HolisticCompletionSchema.parse({
      matchScore: Number(scoreText),
      verdict: "Illustrative alignment: review the documented strengths and gaps",
      summary,
      categories,
      skills: rows,
      bulletRewrites,
      coverLetter: letter,
    });
    const paths = [];
    const analysis = buildHolisticAnalysis(
      completion,
      { resume: candidate.inputs.resume, job: target.inputs.job },
      (p) => paths.push(...p),
    );
    if (
      analysis.matchScore !== Number(scoreText) ||
      analysis.bulletRewrites.length !== 3 ||
      analysis.coverLetterSources.length !== letter.length ||
      paths.length
    )
      throw Error(key + ": failed factual validation " + paths.join(","));
    for (let i = 0; i < rows.length; i++)
      if (analysis.skills[i].status !== rows[i].status)
        throw Error(key + ": factual classification conflict");
    analysis.warnings.unshift(label);
    // Missing-source context is a fixed negative notice, not an asserted candidate fact.
    for (const row of analysis.skills)
      if (row.status === "missing") row.evidenceWarning = explanations.M;
    analysis.coverLetter = analysis.coverLetter
      .replace(
        "I am applying for this role.",
        `I am applying for the ${target.role} role at ${target.company}. The examples below describe my existing background; they do not establish that I meet the requirements identified as gaps in this assessment.`,
      )
      .replace("[Your name]", candidate.candidate);
    analysis.recommendations = analysis.skills.flatMap((row) =>
      row.status === "missing"
        ? [
            {
              keyword: row.keyword,
              kind: "missing",
              explanation: `Not demonstrated in the supplied resume. Review the cited job requirement for ${target.role}; do not add this skill or qualification unless you genuinely possess it.`,
            },
          ]
        : ["partial", "transferable"].includes(row.status)
          ? [
              {
                keyword: row.keyword,
                kind: "evidence",
                explanation: `Explain the cited ${row.status === "transferable" ? "adjacent" : "incomplete"} experience and its limits. It does not by itself establish the full ${row.keyword.toLowerCase()} requirement.`,
              },
            ]
          : [],
    );
    if (!analysis.recommendations.length)
      analysis.recommendations.push({
        keyword: "Role scope and seniority",
        kind: "evidence",
        explanation:
          "Use the cited examples to explain the scope and level of work you want. Confirm the role's seniority and daily responsibilities; a high illustrative alignment is not a hiring prediction.",
      });
    analysis.missingKeywords = rows.flatMap((row, index) =>
      row.status === "missing" &&
      containsTerm(target.inputs.job, keywords[Number(jobNumber) - 1][index]) &&
      !containsTerm(candidate.inputs.resume, keywords[Number(jobNumber) - 1][index])
        ? [keywords[Number(jobNumber) - 1][index]]
        : [],
    );
    results[key] = AnalysisSchema.parse(analysis);
  }
}
if (Object.keys(results).length !== 90)
  throw Error("Expected exactly 90 explicit cross-pair results");
const options = {
  ...(await resolveConfig("src/lib/samples/cross-pairs.ts")),
  parser: "typescript",
};
await fs.writeFile(
  "src/lib/samples/cross-pairs.ts",
  await format(
    '// Precomputed editorial results. No runtime score calculation or inference.\nimport type {Analysis} from "../analysis-schema.ts";\nconst crossPairs: Record<string,Analysis> = ' +
      JSON.stringify(results, null, 2) +
      ";\nexport default crossPairs;\n",
    options,
  ),
);
const mapping = originals.flatMap((candidate) =>
  originals.map((job) => ({
    resumeId: candidate.id,
    candidate: candidate.candidate,
    jobId: job.id,
    company: job.company,
    role: job.role,
    score:
      candidate.id === job.id
        ? candidate.analysis.matchScore
        : results[candidate.id + "--" + job.id].matchScore,
  })),
);
const csv = (value) => '"' + String(value).replaceAll('"', '""') + '"';
await fs.writeFile(
  "docs/sample-combinations.csv",
  [Object.keys(mapping[0]), ...mapping.map(Object.values)]
    .map((row) => row.map(csv).join(","))
    .join("\n") + "\n",
);
const bands = [
  ["Strong", 80, 100],
  ["Good", 60, 79],
  ["Moderate", 40, 59],
  ["Partial", 20, 39],
  ["Weak", 0, 19],
];
const distribution = bands.map(([name, min, max]) => ({
  name,
  range: `${min}–${max}`,
  count: mapping.filter((row) => row.score >= min && row.score <= max).length,
}));
const matrix = [
  "# Authored illustrative score matrix",
  "",
  "These are independent editorial scores, not live inference or a category-weight formula. Rows select resumes; columns select jobs 01–10. All 100 mappings are also in [CSV](sample-combinations.csv).",
  "",
  "| Candidate / job | " + originals.map((s) => s.number).join(" | ") + " |",
  "| --- | " + originals.map(() => "---:").join(" | ") + " |",
  ...originals.map(
    (c) =>
      "| " +
      c.candidate +
      " | " +
      originals
        .map((j) => mapping.find((r) => r.resumeId === c.id && r.jobId === j.id).score)
        .join(" | ") +
      " |",
  ),
  "",
  "The following bands describe the saved scores; they do not generate or adjust them.",
  "",
  "| Band | Score range | Count |",
  "| --- | --- | ---: |",
  ...distribution.map((d) => `| ${d.name} | ${d.range} | ${d.count} |`),
  "",
];
await fs.writeFile(
  "docs/sample-combinations.md",
  await format(matrix.join("\n"), {
    ...(await resolveConfig("docs/sample-combinations.md")),
    parser: "markdown",
  }),
);
console.log(
  "Compiled 90 explicit cross-pairs; retained ten original matching results. No AI calls.",
);
console.log(JSON.stringify(distribution));
