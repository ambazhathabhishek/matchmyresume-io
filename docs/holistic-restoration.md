# Holistic recruiter evaluation restoration

## Recovered implementation

The reference is the actual last pre-PR-#1 application, commit
[`a00d60c97194ba8a1d3ce03951f6c6e8ecb43a12`](https://github.com/ambazhathabhishek/matchmagic-io/commit/a00d60c97194ba8a1d3ce03951f6c6e8ecb43a12),
specifically `src/lib/analyse.functions.ts`. It is the parent immediately preceding
the PR-#1 implementation. The earlier
[`950303d5f9582906a7812671c8613ebdc08b9b3c`](https://github.com/ambazhathabhishek/matchmagic-io/commit/950303d5f9582906a7812671c8613ebdc08b9b3c)
contains the original, unweighted recruiter prompt.

Both used one model call and began: "You are a senior technical recruiter and resume
editor. Compare a candidate resume against a job description." The earlier version
added "Be honest, specific and concrete." The model returned `matchScore`, `verdict`,
`summary`, `skills` (skill, requiredLevel, resumeEvidence, status), `missingKeywords`,
`bulletRewrites` (before, after, why) and a complete `coverLetter`. There was no
JavaScript score calculator. Contextual relevance was delegated to the recruiter
prompt, not a synonym dictionary or literal match gate.

Important historical distinction: the last pre-PR-#1 prompt already instructed the
model to use category weights 40/25/15/10/10. The earlier version did not. This
restoration uses the original AI-led judgement, without those fixed instructions.
It does not pretend the last historical prompt was entirely unweighted. The unsafe
early instruction to add metrics to rewrites is deliberately not restored.

Synchronized main `a0cfa86` instead asked for requirements and evidence statuses,
then calculated scores in `analysis.ts`: strong/partial/transferable/missing/uncertain
credits 1/0.5/0.25/0/0, required/preferred weights 1/0.25, normalized category
weights, and a usable-coverage multiplier. Requirement fragmentation and local
semantic downgrades could lower the result independently of the model's overall
judgement. Writing validation had also accumulated literal-word restrictions.
This establishes the architectural difference; the unavailable original real
documents prevent attributing the specific reported 31–35 result to a particular rule.

## Restored live path

`ai-workflow.ts` now sends the full source-unit documents in one existing gateway
request. A senior recruiter prompt asks for an independent overall assessment,
category scores, 5–9 important conclusions where supported, genuine gaps, 3–5
fact-preserving bullet improvements where supported and concise letter body paragraphs.
There are no target score ranges. Adjacent experience and semantic equivalents
are assessed by the model; different technologies or credentials are not equivalents.

`holistic-analysis.ts` normalizes and validates each optional row independently,
resolves exact source quotations locally and adapts the output to the existing
dashboard. It returns the supplied 0–100 score unchanged. It does not average
categories, assign status credits, apply coverage penalties or require two criteria,
50% excerpt coverage, a word-count threshold or user confirmation. At least one
traceable conclusion is required. The model can return null for inadequate documents.
Missing or uncertain evidence remains visible, including essential qualifications;
alignment does not establish eligibility. Category scores are independent model
assessments and can be null when inapplicable.

`analysis.ts`, its fixed `MATCH_CREDIT` arithmetic and `requirement-groups.ts` are
removed from the live scoring path. They remain for the unchanged static synthetic
sample and historical regression tests. `tests/legacy-workflow.ts` freezes the
previous orchestration for those tests; no application code imports it. `evidence.ts`
retains source segmentation, exact term boundaries and explicit qualification-context
utilities, rather than determining semantic match credit. A literal check in keyword
recommendations only controls whether a suggested keyword actually occurs in the job;
it does not alter the score or a legitimate semantic classification.

## Safeguards and preserved behavior

- Source IDs must resolve to original excerpts. Duplicate, unknown and excess
  references are normalized before row validation; at most three remain.
- Positive conclusions need usable resume references. Explicit negative experience,
  unsupported named qualifications and important fabricated numerical/employer claims
  can withhold the AI score, without inventing a replacement or discarding safe writing.
  Transferable evidence can stand without implying a missing credential is held.
- Rewrites use exact originals and retain checks on metrics, dates, employers, titles,
  qualifications, ownership and negations. Normal sentence-start professional language
  no longer looks like a newly invented proper name. Unsafe optional suggestions are
  omitted independently. Unsupported letter sentences are removed individually.
- Drafts remain reviewable and fallible. These are bounded local checks, not a perfect
  semantic verifier or independent AI review. Non-explicit hallucinations may escape;
  valid paraphrases may still be rejected conservatively.
- Existing gateway transport, `AI_ANALYSIS_MODEL` / `openai/chat-latest` default,
  `LOVABLE_API_KEY`, omitted temperature, 8192 output tokens, request timeout,
  portfolio-demo controls, privacy/session behavior and upload/extraction are unchanged.
  No dependencies, infrastructure, secrets or personal documents were added.
- UI changes only replace obsolete formula/coverage descriptions with accurate live
  methodology and source labels, and display the AI category explanation. Existing
  styling, layout, score circle, bars, animation, uploads and sample are preserved.

## Verification and benchmark limits

Executed: TypeScript; lint (zero errors, six existing React Refresh warnings);
unit/integration suite (111 pass, one live test skipped); production build; built-worker
production smoke checks; 21 Chromium browser tests. Production smoke calls and
browser responses are mocked. Tests exercise the real request serializer, absent
temperature, 8192-token setting, single call, schema normalization, score passthrough,
source integrity, semantic/transferable classifications, missing qualifications,
explicit negations, fabricated metrics/employers/qualifications/ownership, partial
writing preservation, natural paraphrasing and safe null scores.

The same synthetic documents were run through the frozen main scorer and the new
adapter with explicitly mocked model assessments:

| Synthetic case               | Previous local calculation | Mock model score | New accepted score |
| ---------------------------- | -------------------------: | ---------------: | -----------------: |
| Strong alignment             |                        100 |               87 |                 87 |
| Transferable alignment       |                         94 |               79 |                 79 |
| Moderate alignment           |                         42 |               54 |                 54 |
| Weak alignment               |                          0 |               11 |                 11 |
| Essential qualification gaps |                         65 |               61 |                 61 |
| Same resume: service role    |                        100 |               88 |                 88 |
| Same resume: finance role    |                         35 |               39 |                 39 |
| Same resume: software role   |                          0 |                8 |                  8 |

**These scores are test doubles, not live benchmarks, model-quality evidence or
desired score targets.** They verify the architectural contract: the new path does
not locally replace a model score, including lower scores. The same resume is
submitted unchanged against the three role descriptions. The real historical
31–35 resume/job pair and saved original AI responses were unavailable. Neither
historical live score reproduction nor improved live assessment quality is claimed.

No secure live AI credential was available. No paid AI inference was performed.
The opt-in live test now verifies model-score passthrough rather than the removed
weighted formula. Provider compatibility and writing yield for the revised prompt
remain pending a bounded live preview test; mocks cannot establish them.

## Bounded Lovable preview verification

1. Review the single PR and load its revision in a protected Lovable preview, or
   merge only after approval. Do not publish automatically.
2. Reuse the existing server-managed `LOVABLE_API_KEY`,
   `AI_ANALYSIS_MODEL=openai/chat-latest`, `AI_PRODUCTION_ENABLED=true` and
   `AI_PROTECTION_MODE=portfolio-demo`. No new secret or browser credential is needed.
3. Use the synthetic documents in `tests/fixtures.ts` for one bounded analysis.
   Acknowledge processing and click Analyse alignment once. Confirm a numerical score,
   category assessments, original excerpts, useful supported rewrite and grounded letter.
   Expand methodology: no deterministic weighting claim should appear for live results.
4. Confirm one provider request, acceptable latency, finish reason and credit use in
   Lovable activity. Diagnostics must contain allowlisted field paths/codes only, never
   documents or credentials. Do not repeatedly retry a failing paid request.
5. If securely testing locally instead, bind the existing key server-side and run
   `npm run test:live` once. Do not paste the key into chat or commit it.

This does not configure durable quotas or a spending cap. Existing in-memory limits
reset across instances/restarts; provider retention remains uncertain as disclosed.
Live AI scores are variable and not ATS results, hiring probabilities or proof of
qualification. Merge and publication require explicit approval.

## Changed files

Live implementation: `src/lib/ai-workflow.ts`, new `src/lib/holistic-analysis.ts`,
`src/lib/analysis-schema.ts`, `src/lib/validation-diagnostics.ts`, `src/lib/writing.ts`.
Accurate methodology copy: `src/routes/results.tsx`.

Verification: `scripts/smoke-production.mjs`, `tests/live-ai.test.ts`, new
`tests/holistic-analysis.test.ts`, `tests/holistic-fixtures.ts`,
`tests/browser/holistic.spec.ts`, and frozen `tests/legacy-workflow.ts`.
Historical test import redirects only: `tests/analysis-generation.test.ts`,
`tests/analysis.test.ts`, `tests/compact-completion.test.ts`,
`tests/functional-results.test.ts`, `tests/requirement-refinement-fixtures.ts`,
`tests/requirement-refinement.test.ts`, `tests/scoring-calibration-fixtures.ts`,
`tests/scoring-calibration.test.ts`. Their assertions remain intact.

Documentation: `README.md`, `docs/portfolio-demo-release.md`,
`docs/functional-results.md`, and this report. No files were deleted.
