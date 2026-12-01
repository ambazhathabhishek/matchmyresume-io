# Provisional alignment and useful grounded writing

Historical implementation note: the live scoring architecture below is superseded by [Holistic restoration](holistic-restoration.md). The synthetic sample retains this historical rubric.

This change starts from synchronized main `fbe43c8`, including the working plain-chat
Lovable gateway compatibility fix. It does not change hosting, model IDs, secrets,
portfolio-demo enablement, request/upload limits, deadlines or diagnostics.

## Why the old results were empty

The old scorer cancelled the entire estimate for any coverage warning, and the UI
required a confirmation checkbox before showing otherwise valid numbers. Broad
adjacent-text ambiguity checks could downgrade a good match because a different
nearby skill was being learned. Strong matches without literal keyword overlap were
always demoted. Writing used a universal novel-word rejection rule. Every letter was
removed if any body paragraph failed. Those rules produced the observed all-or-nothing
behavior even for detailed, usable documents.

## Rubric alignment-v3

A provisional score appears automatically when:

- At least **two distinct, usable candidate requirements** are extracted.
- At least **50% of non-background, non-duplicate job excerpts** are usable.
- The resume contains at least **six words**, enough for a factual statement. API
  input length limits remain in effect independently.

These are minimum information checks, not proof of complete or accurate extraction.
One criterion alone gives too little basis for an overall estimate. Below half usable
job coverage, the extraction is too incomplete; the user should clarify the input.
Empty/all-context inputs and genuinely inadequate extractions remain unscored.

Within each category: required weight 1, preferred weight 0.25. Evidence credit:
strong 1, partial 0.5, transferable 0.25, missing/uncertain 0. Missing and uncertain
criteria remain in the denominator. The existing category weights remain skills 40%,
experience 25%, tools 15%, domain 10%, communication/education 10%. Categories without
applicable extracted criteria are shown as Not applicable, not given invented values.
Applicable category weights are normalized; category calculations are unrounded.

The weighted overall value is multiplied by usable source coverage before one final
rounding to 0–100. Thus an unknown candidate excerpt reduces the estimate instead of
being silently ignored. Example: eight usable excerpts and one unresolved excerpt
apply a factor of 8/9; a raw 100 becomes 89. Clearly contextual company, benefits,
compensation, office and hiring-process text does not reduce coverage. Duplicate
literal criterion keys are counted once, independent of a model category discrepancy;
required priority prevails over a preferred duplicate. Separate CRM optimization
scope is retained rather than collapsed into routine CRM management.

Scores are deterministic for the same validated extraction and reviewed matches.
AI extraction, categories and semantic judgments can vary between runs. Neither source
accounting nor a numerical score proves real-world suitability. This is a provisional
AI-assisted document alignment estimate, never an ATS result or hiring probability.
Optional review does not unlock, change or override the score.

## Matching and writing

Extraction prompts distinguish all five categories and context; explicit software,
industry, communication/credential and experience anchors correct obvious category
misassignments without inventing criteria for empty categories. Keywords must still
be found in the original job source and source references must remain valid.

Semantic review plus scoped source checks recognize CRM workflows in Salesforce or
LeadSquared, customer analysis expressed as interaction insights, and segmented email
campaigns as email marketing. Routine CRM management does not prove optimization;
email campaigns do not prove team collaboration; conversion metrics do not prove
that dashboards were developed. Named technical requirements and credentials require
appropriate source support. Negations, learning/aspirational qualifications and C/R
technical-context checks remain. A nearby unrelated limitation no longer contaminates
an otherwise affirmative source unit; qualifying list headers still apply.

Recommendations separate missing experience, existing experience expressed differently,
and requirements needing stronger evidence. They explain truthful next steps and never
instruct a candidate to add an unearned qualification.

Reviewed rewrites can use ordinary synonyms and sentence restructuring. Numeric facts,
source names, ownership, limitations, credentials, titles and new achievements receive
additional local checks. Unsupported AI wording is rejected. A separately generated
conservative alternative may improve the original using known safe verb/concision
changes; it is labelled as such and never silently repairs an invented claim. No
minimum suggestion quota forces new content.

Cover-letter sentences are individually reviewed where verdicts are provided; otherwise
an entire paragraph needs independent approval. Unsupported statements/paragraphs are
omitted while supported ones remain. Each factual body paragraph still cites one resume
source and relevant job sources. A conservative source-based body can be constructed
from supported positive matches if no AI body survives. Fixed introductory/closing
language adds no invented candidate motivation, experience or company knowledge. An
exact role title is used only when present in the job description. If only unrelated background is available, a limited source-based draft describes it without claiming missing qualifications; it is labelled explicitly. If no safe factual body exists, the app explains the absence rather than inventing one.

Automated semantic checks and local heuristics are fallible, not a factual guarantee.
Unknown synonyms can still be under-credited and nuanced claims can be misinterpreted.
Users must review numbers, claims, source attribution and the final draft before use.

## Synthetic acceptance evidence

The realistic marketing fixture includes a role title, company introduction, eight
candidate requirements across all five categories, benefits, interview information
and office details. The source documents and mock assessments are in
`tests/functional-fixtures.ts`; expected outcomes are checked in
`tests/functional-results.test.ts` and the actual browser flow.

| Case                                 |    Score | Result                                                                                                              |
| ------------------------------------ | -------: | ------------------------------------------------------------------------------------------------------------------- |
| Strong, complete evidence            |      100 | 8 strong matches; 3 reviewed rewrites; 3 grounded letter paragraphs                                                 |
| Partial / transferable evidence      |       62 | 3 strong, 1 transferable, 4 missing; actionable gaps; 3 rewrites and 3 letter paragraphs                            |
| Weak / unrelated evidence            |        0 | 8 missing; 2 conservative source-only rewrites; 2 limited background paragraphs; no claim to missing qualifications |
| Strong plus one unresolved excerpt   |       89 | Usable results retained with explicit 8/9 coverage reduction                                                        |
| Truly insufficient extraction/resume | withheld | Explanation of the minimum additional information                                                                   |

Tests also cover valid paraphrases, fabricated facts, unrelated dashboard evidence,
CRM optimization limits, a rejected letter sentence alongside retained sentences,
C/R, Java/JavaScript, optional review, privacy, uploads, mobile layout and animations.
Old all-or-nothing test expectations were migrated to the new explicit requirements;
adversarial assertions still reject the original unsupported claims and inspect any
labelled alternatives for source-grounded content. Mocked tests are not live AI proof.

## Exact Lovable preview verification

1. Review the new branch. Do not merge/publish without owner approval. Confirm the
   preview contains this revision and the previous gateway fixes. Keep the existing
   managed `LOVABLE_API_KEY`, `AI_PRODUCTION_ENABLED=true` and
   `AI_PROTECTION_MODE=portfolio-demo`; no new settings or services are needed.
2. Use only synthetic inputs. The full strong/partial/weak pairs are exported by
   `tests/functional-fixtures.ts` (`marketingScenario(kind).resume` and `.job`). Paste
   a pair into the normal form, consent and click Analyse alignment once. The live
   model may produce different scores from the mocked assessments.
3. Verify the circular numerical score appears immediately without checking a review
   box, categories are populated only where applicable, and background/process text
   is separated from requirements. Inspect optional evidence and methodology.
4. Check CRM/customer-analysis/email semantic matches; unrelated conversion metrics
   must not establish dashboard development. Inspect missing/wording/evidence advice,
   original versus suggested bullets, exact metrics and supported letter facts.
5. Try the partial and weak pairs once each, subject to the existing demo budget.
   Scores should meaningfully differ; do not demand the exact mocked numbers. Check
   the labelled sample still works, editing retains inputs and refresh/clear removes
   the in-memory session. Do not submit personal resumes as a test fixture.
6. If a trusted server terminal with secure bindings is available, `npm run test:live`
   runs the small existing fixture with at most three AI calls, no retries, a shared
   45-second deadline and 2,500 output tokens per stage. Otherwise test in the private
   Lovable preview if supported. A missing key means SKIP, never PASS. On failure,
   inspect only the existing sanitized stage/code/status diagnostic, not raw content.

Codex has no securely bound live gateway key or authenticated hosted preview. Live
model behavior remains unverified here. Merge, Lovable synchronization and publication
are separate actions requiring owner approval; no publication is part of this change.
