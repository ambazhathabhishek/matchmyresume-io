# Focused scoring calibration

Based on main `f8db1ed`. Only local evidence classification and the score's coverage
factor change. No model, prompt, gateway, extraction, upload, writing-generation,
UI, session, privacy, request-budget or dependency changes.

## Verified causes and correction

- The local semantic map covered CRM, customer analysis, email, dashboards and
  collaboration. Other credible paraphrases were reduced from strong to partial.
- A transferable verdict took priority even when local evidence established the
  same competency. Missing/uncertain labels were never reconsidered despite valid
  citations proving equivalence. Classification now follows the cited evidence;
  negative/unsupported review verdicts still veto positive credit.
- Positive, directional aliases now cover team management, customer acquisition,
  financial reporting, stakeholder management and project delivery. Non-financial
  management reporting is only partial evidence for financial reporting. Strategy,
  cross-functional scope and stated years require supporting context; project
  support and lead generation remain adjacent, not full ownership/acquisition.
- A guarded named technology (such as Python or Java) absent from the source no longer earns transferable credit
  toward that specific technology. Credential, negation, limited-exposure, source-ID
  and single-character-skill guards remain in place. No uncited resume scan invents
  evidence or repairs a missing citation.
- A represented but unresolved requirement already earned zero in its category
  denominator. Multiplying by the raw usable-unit coverage then penalized it again.
  The extra factor now covers **unrepresented** unresolved job units only.

Category weights stay **40/25/15/10/10**; required/preferred weights stay **1/0.25**.
Credit stays **1 / 0.5 / 0.25 / 0 / 0** for strong / partial / transferable / missing /
uncertain. Missing and uncertain criteria stay in denominators. No bonuses, score
floors, eligibility caps or benchmark-specific rules were added.

The applicable category averages are combined without intermediate rounding. Let
`R` be distinct source units represented by validated criteria (including criteria
receiving zero), and `U` unresolved units not represented by any criterion. Multiply
by `R / (R + U)` and round once. Existing minimum information checks remain:
two usable criteria, at least 50% usable relevant job units, sufficient resume text.
Raw coverage/confidence remains disclosed separately using the existing fields.

Example: two strong and one represented uncertain criterion in one category score
67, rather than 44 from applying 2/3 twice. Adding one unrepresented unresolved unit
still reduces that score to 50. Strong evidence is not discounted twice for the same
known gap; incomplete extraction still reduces the estimate.

## Six controlled synthetic benchmarks

These use the same fixed requirement extraction and provider match labels before
and after, exercising the actual `runAnalysis` normalization/classification/scoring
path. No live AI inference, paid credits or claims about extraction accuracy.
Baseline code was read from main `f8db1ed` into a temporary directory, then run against
exactly the same fixture inputs as the corrected code. Full documents, requirement
rows and citation IDs are in [the fixtures](../tests/scoring-calibration-fixtures.ts).
Tests check classifications, exact source quotations, relative alignment, genuine
gaps, deterministic output and unchanged weights, rather than imposing target ranges.

| Pair                                               | Before | After | Final matches            | Explanation                                                                                                                  |
| -------------------------------------------------- | -----: | ----: | ------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| Identical terminology                              |    100 |   100 | 8 strong                 | All eight criteria already directly supported.                                                                               |
| Equivalent terminology                             |     68 |   100 | 8 strong                 | The same competencies receive the same credit despite wording differences.                                                   |
| Experience transferred across contexts             |     51 |    94 | 7 strong, 1 transferable | Four mislabeled equivalents receive full credit; project-support work retains only transferable credit.                      |
| Moderate, four genuine gaps                        |     33 |    42 | 4 strong, 4 missing      | Four supported criteria receive credit; four genuinely absent competencies remain missing.                                   |
| Weak / unrelated                                   |      0 |     0 | 8 missing                | No relevant evidence; no positive credit.                                                                                    |
| General strengths, essential qualifications absent |     33 |    65 | 2 strong, 4 missing      | Two genuine strengths receive credit; Python, banking regulation, CPA license and accounting master's degree remain missing. |

Category scores below are before → after, shown to one decimal where necessary;
calculations use full precision. Order and weights are unchanged.

| Pair                                               |    Skills | Relevant experience |     Tools |    Domain | Communication & education |
| -------------------------------------------------- | --------: | ------------------: | --------: | --------: | ------------------------: |
| Identical terminology                              | 100 → 100 |           100 → 100 | 100 → 100 | 100 → 100 |                 100 → 100 |
| Equivalent terminology                             |  50 → 100 |            50 → 100 | 100 → 100 | 100 → 100 |                 100 → 100 |
| Experience transferred across contexts             |  25 → 100 |             25 → 75 | 100 → 100 | 100 → 100 |                 100 → 100 |
| Moderate, four genuine gaps                        |     0 → 0 |         33.3 → 66.7 | 100 → 100 |     0 → 0 |                 100 → 100 |
| Weak / unrelated                                   |     0 → 0 |               0 → 0 |     0 → 0 |     0 → 0 |                     0 → 0 |
| General strengths, essential qualifications absent |  50 → 100 |            50 → 100 |     0 → 0 |     0 → 0 |                     0 → 0 |

Requirement/evidence review for each pair:

- **Identical:** `j1–j8` are team management, customer acquisition, financial reporting,
  stakeholder management, project delivery, Excel, business communication and retail
  operations. Each cites the corresponding `r1–r8`; all eight remain strong; no gaps.
- **Semantic:** same requirements/references. `r1` led a cross-functional team;
  `r2` delivered new client growth by winning new accounts; `r3` prepared management
  reporting covering budgets and cost variances; `r4` worked with senior business
  stakeholders; `r5` coordinated projects through completion. These five equivalent
  statements are now strong, alongside the three unchanged direct matches; no gaps.
- **Transferable:** same requirements/references; `r5` instead supported project
  coordinators by tracking milestones and scheduling tasks. That is transferable
  support, not end-to-end delivery. Seven criteria are strong, one transferable;
  none is called missing, but the delivery criterion receives only 25% credit.
- **Moderate:** same eight requirements; only `j1/r1`, `j4/r4`, `j6/r6`, `j7/r7` have
  evidence. Acquisition, financial reporting, project delivery and retail operations
  have no citations and stay missing. They remain in their category denominators.
- **Weak:** same eight requirements, office-filing background only; all eight missing,
  no positive citations, all applicable categories zero.
- **Essential gaps:** requirements are team management (`j1/r1`), financial reporting
  (`j2/r3`), Python, banking regulation, CPA license and a master's degree in accounting.
  Only the first two have evidence. The other four have no citations and zero credit.
  The resulting 65 is a weighted alignment estimate, **not eligibility**: essential
  qualifications remain absent. No arbitrary eligibility cap was introduced.

The exact four-reference CRM regression retains all citation checks; its provider's
“transferable” label now becomes strong because those citations actually demonstrate
CRM management. No original safety assertions or tests are disabled.

## Limits and verification

Aliases are bounded rules, not a general semantic model. Unrecognized paraphrases
still depend on the AI's classifications; unquoted claims cannot receive locally
inferred credit. Context checks cannot prove every nuanced scope or credential claim.
The category weights are a portfolio rubric, not a validated ATS or hiring model.
AI extraction/judgments may vary; deterministic scoring requires the same validated
criteria, citations and classifications. The benchmark scores are observations, not
promises or targets for real resumes. No live AI call was run for this correction.

## Files and executed checks

Changed files:

- [analysis.ts](../src/lib/analysis.ts): evidence-led classification precedence,
  named-technology guard and single-count coverage calculation.
- [evidence.ts](../src/lib/evidence.ts): scoped semantic/adjacent competency rules.
- [scoring-calibration-fixtures.ts](../tests/scoring-calibration-fixtures.ts): six
  synthetic resume/job pairs with fixed requirements and provider classifications.
- [scoring-calibration.test.ts](../tests/scoring-calibration.test.ts): benchmarks,
  citation/determinism checks, genuine-gap guards and double-penalty regressions.
- [analysis-generation.test.ts](../tests/analysis-generation.test.ts): retain the
  exact four-reference CRM test, updating its expected classification to strong
  because its actual citations demonstrate CRM management; formatting only otherwise.
- This report: trace, before/after results, category scores and limitations.

Executed on the correction:

- `npm test`: **77 passed, 1 opt-in live test skipped**, no failures.
- `npm run typecheck`: passed.
- `npx eslint src/lib/analysis.ts src/lib/evidence.ts tests/scoring-calibration-fixtures.ts tests/scoring-calibration.test.ts tests/analysis-generation.test.ts`:
  passed with no errors or warnings.
- `npm run build`: passed.
- Additional `npm run test:production`: **fails on the unchanged smoke assertion at
  scripts/smoke-production.mjs:150**, which expects a malformed requirement to produce
  `AI_INVALID_EVIDENCE`. Main now drops that row and preserves results instead.
  The identical failure was reproduced after building clean main `f8db1ed` in a
  separate temporary directory. This pre-existing CI risk was not bypassed or changed
  as part of the scoring-only correction.

No paid AI request was made; these benchmarks do not establish live extraction or
model accuracy. Browser tests were not rerun for this local scoring-only correction.
