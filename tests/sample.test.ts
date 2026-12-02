import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs/promises";
import crypto from "node:crypto";
import mammoth from "mammoth";
import { sampleAnalysis } from "../src/lib/sample-analysis.ts";
import { sampleCatalogue, defaultSampleId, getSample } from "../src/lib/sample-library.ts";
import { AnalysisSchema } from "../src/lib/analysis-schema.ts";
import { sourceUnits } from "../src/lib/evidence.ts";
import { writingRisk } from "../src/lib/writing.ts";

const mapping = [
  ["Northstar Digital Works", "Customer Success Associate", "Hannah Okafor-Lisle", 92],
  ["Avenridge Consulting", "Business Analyst", "Daniel Whitcombe", 94],
  ["Brightvale Creative Studio", "Marketing Executive", "Sofia Marchetti-Hale", 91],
  ["Meridian Ledger Services", "Financial Operations Analyst", "Marcus Adebayo-Reid", 93],
  ["Fieldstone Project Group", "Project Coordinator", "Aisling Brennan", 92],
  ["Alderwick People Partners", "Talent Acquisition Coordinator", "Jordan Ellery-Nkemelu", 89],
  ["Kestrel Client Systems", "Account Manager", "Rebecca Thornbury", 95],
  ["Bluehaven Insights Lab", "Data Analyst", "Nadia Kowalczyk", 94],
  ["Evertrail Logistics Group", "Supply Chain Planner", "Callum Pryce", 93],
  ["Cobalt Grove Technologies", "Junior Software Engineer", "Ethan Varga-Moss", 90],
];
const readDocx = async (file: string) =>
  (await mammoth.extractRawText({ path: `public/samples/${file}` })).value
    .split(/\r?\n/)
    .filter((line) => line.trim())
    .join("\n");

test("catalogue contains exactly the ten supplied, correctly paired fictional scenarios", () => {
  assert.equal(sampleCatalogue.length, 10);
  assert.equal(new Set(sampleCatalogue.map((row) => row.id)).size, 10);
  for (const [index, row] of sampleCatalogue.entries()) {
    assert.deepEqual([row.company, row.role, row.candidate, row.score], mapping[index]);
    assert.ok(row.resumeFile.startsWith(row.number + "_"));
    assert.equal(getSample(row.id)!.analysis.rubricVersion, "holistic-ai-v1");
  }
  assert.equal(getSample("not-a-supplied-pair"), undefined);
  assert.equal(getSample("01-northstar+10-cobalt"), undefined);
});

test("all eleven downloads are the unchanged supplied DOCX assets and exact text sources", async () => {
  const hashes = JSON.parse(await fs.readFile("public/samples/source-manifest.json", "utf8"));
  assert.equal(Object.keys(hashes).length, 11);
  for (const [file, hash] of Object.entries(hashes)) {
    const bytes = await fs.readFile(`public/samples/${file}`);
    assert.equal(bytes.subarray(0, 2).toString(), "PK");
    assert.equal(crypto.createHash("sha256").update(bytes).digest("hex"), hash);
  }
  const book = await readDocx(sampleCatalogue[0].jobFile);
  const headings = [...book.matchAll(/^(\d{2})\. (.+)$/gm)];
  assert.equal(headings.length, 10);
  for (const [index, row] of sampleCatalogue.entries()) {
    const sample = getSample(row.id)!;
    assert.equal(sample.inputs.resume, await readDocx(row.resumeFile));
    assert.equal(
      sample.inputs.job,
      book
        .slice(headings[index].index, headings[index + 1]?.index ?? book.length)
        .replace(/\n$/, ""),
    );
    assert.ok(sample.inputs.job.startsWith(row.number + ". " + row.company));
    assert.ok(sample.inputs.job.includes("Position: " + row.role));
    assert.ok(sample.inputs.resume.startsWith(row.candidate + "\n"));
  }
});

for (const row of sampleCatalogue)
  test(`${row.id}: complete holistic result, exact citations and protected writing facts`, () => {
    const sample = getSample(row.id)!,
      result = AnalysisSchema.parse(sample.analysis);
    const resume = sourceUnits(sample.inputs.resume, "r"),
      job = sourceUnits(sample.inputs.job, "j");
    assert.equal(result.matchScore, row.score);
    assert.equal(result.breakdown.length, 5);
    assert.ok(result.breakdown.every((category) => category.assessment && category.score !== null));
    assert.equal(result.skills.length, 8);
    assert.equal(result.bulletRewrites.length, 3);
    assert.equal(result.coverLetterSources.length, 3);
    assert.ok(result.coverLetter.includes(row.company));
    assert.ok(result.coverLetter.includes(row.candidate));
    assert.ok(result.warnings[0].includes("Fictional, precomputed"));
    assert.deepEqual(result.writingWarnings, []);
    for (const criterion of result.skills) {
      assert.equal(
        criterion.jobQuote,
        criterion.jobUnitIds!.map((id) => job.find((unit) => unit.id === id)!.text).join("\n"),
      );
      assert.equal(
        criterion.resumeQuote,
        criterion.resumeUnitIds.map((id) => resume.find((unit) => unit.id === id)!.text).join("\n"),
      );
    }
    for (const bullet of result.bulletRewrites) {
      assert.equal(bullet.before, resume.find((unit) => unit.id === bullet.sourceUnitId)!.text);
      assert.equal(
        writingRisk(bullet.after, bullet.before, sample.inputs.job, { reviewed: true }),
        null,
      );
      assert.notEqual(bullet.before, bullet.after);
    }
    for (const paragraph of result.coverLetterSources) {
      assert.ok(paragraph.resumeQuotes.every((quote) => sample.inputs.resume.includes(quote)));
      assert.ok(paragraph.jobQuotes.every((quote) => sample.inputs.job.includes(quote)));
      assert.equal(
        writingRisk(paragraph.text, paragraph.resumeQuotes.join("\n"), sample.inputs.job, {
          reviewed: true,
          allowOmissions: true,
        }),
        null,
      );
    }
  });

test("sample access returns isolated copies and cannot substitute a cross-pair result", () => {
  const first = getSample(defaultSampleId)!;
  first.analysis.skills.length = 0;
  first.inputs.resume = "mutated fictional text";
  assert.equal(sampleAnalysis().skills.length, 8);
  assert.notEqual(getSample(defaultSampleId)!.inputs.resume, first.inputs.resume);
  assert.notEqual(
    getSample(sampleCatalogue[9].id)!.analysis.coverLetter,
    sampleAnalysis().coverLetter,
  );
});
