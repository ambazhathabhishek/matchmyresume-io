import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs/promises";
import crypto from "node:crypto";
import {
  sampleCatalogue,
  getSample,
  getCombination,
  combinationCatalogue,
} from "../src/lib/sample-library.ts";
import crossPairs from "../src/lib/samples/cross-pairs.ts";
import { AnalysisSchema } from "../src/lib/analysis-schema.ts";
import { sourceUnits } from "../src/lib/evidence.ts";
import { writingRisk } from "../src/lib/writing.ts";

test("100 explicit saved combinations exist; no invalid-ID or diagonal substitution", () => {
  assert.equal(Object.keys(crossPairs).length, 90);
  assert.equal(combinationCatalogue.length, 100);
  assert.equal(
    new Set(combinationCatalogue.map((row) => row.resumeId + "--" + row.jobId)).size,
    100,
  );
  assert.equal(getCombination("unknown", sampleCatalogue[0].id), undefined);
  assert.equal(getCombination(sampleCatalogue[0].id, "unknown"), undefined);
  assert.equal(getCombination("01-northstar--10-cobalt", sampleCatalogue[0].id), undefined);
});

test("ten approved results retain their original PR #12 content hashes", async () => {
  const hashes = JSON.parse(await fs.readFile("tests/approved-sample-hashes.json", "utf8"));
  assert.equal(Object.keys(hashes).length, 10);
  for (const sample of sampleCatalogue) {
    const result = getCombination(sample.id, sample.id)!.analysis;
    assert.equal(
      crypto.createHash("sha256").update(JSON.stringify(result)).digest("hex"),
      hashes[sample.id],
    );
    assert.deepEqual(result, getSample(sample.id)!.analysis);
  }
});

for (const resume of sampleCatalogue)
  for (const job of sampleCatalogue)
    test(`${resume.id} → ${job.id}: complete result and sources belong to the selected documents`, () => {
      const result = getCombination(resume.id, job.id)!;
      const analysis = AnalysisSchema.parse(result.analysis);
      assert.equal(analysis.rubricVersion, "holistic-ai-v1");
      assert.equal(result.candidate, resume.candidate);
      assert.equal(result.company, job.company);
      assert.equal(result.role, job.role);
      assert.equal(result.resumeFile, resume.resumeFile);
      assert.equal(result.jobFile, job.jobFile);
      assert.equal(result.inputs.resume, getSample(resume.id)!.inputs.resume);
      assert.equal(result.inputs.job, getSample(job.id)!.inputs.job);
      assert.notEqual(analysis.matchScore, null);
      assert.ok(analysis.summary.length > 90);
      assert.equal(analysis.breakdown.length, 5);
      assert.ok(
        analysis.breakdown.every((category) => category.assessment && category.score !== null),
      );
      assert.ok(analysis.skills.length >= 8);
      const r = sourceUnits(result.inputs.resume, "r"),
        j = sourceUnits(result.inputs.job, "j");
      for (const row of analysis.skills) {
        assert.ok(row.jobUnitIds!.every((id) => j.some((unit) => unit.id === id)));
        assert.ok(row.resumeUnitIds.every((id) => r.some((unit) => unit.id === id)));
        assert.equal(
          row.jobQuote,
          row.jobUnitIds!.map((id) => j.find((unit) => unit.id === id)!.text).join("\n"),
        );
        assert.equal(
          row.resumeQuote,
          row.resumeUnitIds.map((id) => r.find((unit) => unit.id === id)!.text).join("\n"),
        );
        assert.ok(row.evidenceWarning);
        if (row.status === "missing" && resume.id !== job.id)
          assert.ok(row.evidenceWarning!.includes("context, not evidence"));
      }
      for (const row of analysis.skills.filter((row) => row.status === "strong")) {
        if (["Microsoft Excel", "SQL", "Python", "Git workflows"].includes(row.keyword)) {
          const term =
            row.keyword === "Microsoft Excel"
              ? "Excel"
              : row.keyword === "Git workflows"
                ? "Git"
                : row.keyword;
          assert.ok(
            (term === "Git" ? /\bGit(?:Hub)?\b/i : new RegExp(`\\b${term}\\b`, "i")).test(
              row.resumeQuote ?? "",
            ),
            `Specific tool ${term} needs actual source evidence`,
          );
        }
        if (row.keyword === "Computer science qualification")
          assert.match(row.resumeQuote ?? "", /computer science|software engineering/i);
      }
      for (const unit of analysis.coverage)
        assert.equal(result.inputs.job.slice(unit.start, unit.end), unit.text);
      assert.equal(analysis.bulletRewrites.length, 3);
      for (const row of analysis.bulletRewrites) {
        assert.equal(row.before, r.find((unit) => unit.id === row.sourceUnitId)!.text);
        assert.equal(
          writingRisk(row.after, row.before, result.inputs.job, { reviewed: true }),
          null,
        );
      }
      assert.ok(analysis.coverLetter.includes(resume.candidate));
      assert.ok(analysis.coverLetter.includes(job.company));
      assert.ok(analysis.coverLetter.includes(job.role));
      assert.ok(analysis.coverLetterSources.length > 0);
      for (const paragraph of analysis.coverLetterSources) {
        assert.ok(paragraph.resumeQuotes.every((text) => r.some((unit) => unit.text === text)));
        assert.ok(paragraph.jobQuotes.every((text) => j.some((unit) => unit.text === text)));
        assert.equal(
          writingRisk(paragraph.text, paragraph.resumeQuotes.join("\n"), result.inputs.job, {
            reviewed: true,
            allowOmissions: true,
          }),
          null,
        );
      }
      for (const term of analysis.missingKeywords)
        assert.ok(result.inputs.job.toLowerCase().includes(term.toLowerCase()));
      if (resume.id !== job.id) {
        assert.ok(analysis.recommendations.length > 0);
        assert.notEqual(analysis.summary, getSample(job.id)!.analysis.summary);
      }
    });

test("cross-pair decisions distinguish transferable evidence from specific technical or financial claims", () => {
  const marketingBA = getCombination("03-brightvale", "02-avenridge")!.analysis;
  assert.equal(marketingBA.matchScore, 64);
  assert.equal(
    marketingBA.skills.find((row) => row.keyword === "Process mapping")!.status,
    "missing",
  );
  assert.ok(marketingBA.skills.some((row) => row.status === "strong"));
  assert.equal(
    getCombination("03-brightvale", "04-meridian")!.analysis.skills.find(
      (row) => row.keyword === "Reconciliation",
    )!.status,
    "missing",
  );
  assert.equal(getCombination("02-avenridge", "08-bluehaven")!.analysis.matchScore, 86);
  assert.equal(
    getCombination("02-avenridge", "08-bluehaven")!.analysis.skills.find(
      (row) => row.keyword === "Python",
    )!.status,
    "missing",
  );
  assert.equal(getCombination("07-kestrel", "01-northstar")!.analysis.matchScore, 89);
  assert.equal(getCombination("08-bluehaven", "02-avenridge")!.analysis.matchScore, 84);
  assert.equal(getCombination("01-northstar", "10-cobalt")!.analysis.matchScore, 12);
  assert.equal(getCombination("10-cobalt", "05-fieldstone")!.analysis.matchScore, 54);
  for (const job of ["02-avenridge", "08-bluehaven"])
    assert.equal(
      getCombination("10-cobalt", job)!.analysis.skills.find(
        (row) => row.keyword === "Microsoft Excel",
      )!.status,
      "missing",
    );
  for (const row of sampleCatalogue.filter(
    (row) => !["08-bluehaven", "10-cobalt"].includes(row.id),
  )) {
    const software = getCombination(row.id, "10-cobalt")!.analysis;
    assert.equal(
      software.skills.find((item) => item.keyword === "Git workflows")!.status,
      "missing",
    );
    assert.equal(
      software.skills.find((item) => item.keyword === "Computer science qualification")!.status,
      "missing",
    );
  }
  assert.equal(
    getCombination("08-bluehaven", "10-cobalt")!.analysis.skills.find(
      (row) => row.keyword === "Computer science qualification",
    )!.status,
    "partial",
  );
  assert.equal(
    getCombination("05-fieldstone", "09-evertrail")!.analysis.skills.find(
      (row) => row.keyword === "ERP and warehouse systems",
    )!.status,
    "missing",
  );
});

test("scores and summaries are pair-specific saved judgements; access never mutates approved data", () => {
  const cases = sampleCatalogue.flatMap((resume) =>
    sampleCatalogue
      .filter((job) => job.id !== resume.id)
      .map((job) => getCombination(resume.id, job.id)!),
  );
  assert.equal(new Set(cases.map((row) => row.analysis.summary)).size, 90);
  assert.ok(cases.some((row) => row.analysis.matchScore! >= 80));
  assert.ok(cases.some((row) => row.analysis.matchScore! < 20));
  const result = getCombination("07-kestrel", "01-northstar")!;
  result.analysis.matchScore = 0;
  result.inputs.resume = "changed";
  result.analysis.skills.length = 0;
  assert.equal(getCombination("07-kestrel", "01-northstar")!.analysis.matchScore, 89);
  assert.ok(getCombination("07-kestrel", "01-northstar")!.analysis.skills.length > 0);
  assert.equal(getSample("07-kestrel")!.analysis.matchScore, 95);
});
