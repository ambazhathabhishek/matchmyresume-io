# Fictional 10 × 10 portfolio library

The existing PR #12 now offers **100 explicit saved assessments**: any of the ten
supplied resumes paired with any of the ten supplied job descriptions. The original
ten matching results remain unchanged; ninety cross-pair reviews are added.

Every result displays:

> Precomputed fictional portfolio demonstration. Illustrative assessment, not live AI analysis or a hiring prediction.

All companies, candidates, documents and results in this library are fictional.
The scores are authored editorial judgments, not live model outputs, ATS results,
hiring probabilities, eligibility decisions or targets for live scoring.

## All combinations and score distribution

The [100-entry CSV](sample-combinations.csv) identifies every resume, candidate, job,
company, role and score. The [10 × 10 matrix and distribution](sample-combinations.md)
show the same saved values. Distribution bands describe the completed results; they
do not generate scores or determine classifications.

There are 14 strong (80–100), 24 good (60–79), 33 moderate (40–59), 18 partial (20–39)
and 11 weak (0–19) illustrative assessments. No distribution was imposed by a scoring
formula. Examples of the independent judgments are:

- Rebecca → Northstar customer success: 89. Direct SaaS customer-success history,
  onboarding, records and retention; moving to an associate role needs a scope discussion.
- Daniel → Bluehaven data analysis: 86. SQL, dashboards, reporting and operational
  investigation transfer strongly; Python is not demonstrated.
- Nadia → Avenridge business analysis: 84. Stakeholder requirements and analytical
  delivery transfer strongly; consulting delivery and formal process mapping need evidence.
- Sofia → Avenridge business analysis: 64. Reporting and client coordination matter,
  while formal requirements and process mapping remain gaps.
- Marcus → Bluehaven data analysis: 76. Reconciliation investigation and spreadsheet
  automation transfer; report viewing does not establish Power BI development.
- Hannah → Cobalt Grove software engineering: 12. Documentation and escalation offer
  limited collaboration context, not programming, tests, Git, REST or technical training.

## Independent selection and saved lookup

`/samples` provides separate resume and job selectors. Candidate name/background and
employer/role/industry are shown before opening a result. The selected resume and
job remain identified on the results page. “Change resume or job” preserves both
selections, and previous/next job navigation retains the candidate. The original
matching-pair cards and `/results?sample=true` entry remain available.

`getCombination(resumeId, jobId)` checks both document IDs and returns a copy of the
exact saved assessment. It does not generate, interpolate, penalize or reuse another
pair's score. Invalid IDs show “Sample not found”. No arbitrary document outside the
ten supplied fictional resumes/jobs has an offline result.

The library uses static `holistic-ai-v1` data, with independent category judgments,
source-linked strengths/partial/transferable/missing conclusions, recommendations,
three fact-preserving bullet suggestions and a tailored letter containing only
supported background. Genuine missing essential qualifications stay missing.
Missing rows cite professional background as **context, not evidence that a
qualification is held**. Zero strong matches or zero genuine gaps are shown when
appropriate; facts are not invented to fill every status bucket. The approved ten
results are not altered to force new gaps or different scores.

Weak-fit letters are intentionally limited to existing experience and identify the
target role without implying missing qualifications are held. No unsupported
achievements, employers, credentials or metrics are added. Conventional opening and
closing language are separate from source-linked factual paragraphs.

## Offline authoring and validation

`scripts/cross-pair-assessments.mjs` contains ninety explicitly authored reviews,
overall scores, independent category scores and individual evidence decisions.
Each decision identifies an exact selected-resume source unit. It contains no
industry-distance rule, category weighting or match-credit arithmetic.

The offline compiler applies the existing holistic schema and factual/writing checks,
resolves all source IDs against the selected documents and fails on rejected scores,
changed classifications or unsupported writing. It writes the ninety saved results
to `src/lib/samples/cross-pairs.ts`. No model or gateway is called. Fixed explanatory
copy for missing rows is a negative context notice, not an asserted candidate fact
or a scoring override. Source checks remain fallible and do not guarantee semantic
agreement with a recruiter.

The original ten assessments remain in `scenarios.ts` unchanged. Fixed SHA-256 content
hashes in `tests/approved-sample-hashes.json` protect their approved result objects.
For new cross-pair BA reviews, the Excel requirement is labelled Excel, without
implying mandatory SQL; for cross-pair data reviews, SQL and preferred Python are
reviewed separately. This changes neither original results nor live extraction.

Regenerate the added results and mapping documents with Node 24:

```sh
node --experimental-strip-types scripts/generate-cross-pairs.mjs
npm test
```

The browser never imports this authoring compiler, extraction, live analysis or a
server scoring function. All results are in precomputed application data. After
initial app/route assets load, all 100 combinations can be explored offline without
AI, extraction or network-dependent result generation. This does not install a
service worker or promise a fresh website load without its assets. Original downloads
remain ordinary static files and require fetching/caching those files.

## Documents and personal inputs

All eleven original downloads remain byte-for-byte unchanged: ten resume DOCX files
and the **single supplied DOCX collection containing all ten job descriptions**.
The ZIP did not supply ten individual job-description DOCX files. We do not split,
regenerate, rewrite or replace its documents. Every selection downloads its own resume
and that explicitly labelled original collection. Readable sources show the exact
corresponding individual job description. `public/samples/source-manifest.json`
records the original file hashes.

Selecting samples never populates, clears or writes personal inputs, replaces a live
assessment, or modifies personal session data. Blank fields stay blank; active text
and live results survive sample browsing. Page-local processing consent retains its
existing reset-on-remount behavior. No localStorage/sessionStorage persistence is added.
Live provider/model/prompts, gateway, privacy handling, uploads, request limits,
timeouts, production configuration and scoring are unchanged. Existing styles and
animations are reused, with no global CSS or new dependencies.

## Verification and screenshots

Unit/integration checks cover all 100 explicit keys, schema validity, every source
quotation and offset, writing facts, selected-document identity, original-ten hashes,
unknown IDs, copy isolation and concrete semantic cases (including no Jira-to-Git or
marketing-to-financial-reconciliation equivalence). Original download integrity tests
remain in place.

Browser tests select and open **all 100 combinations at both 1440px and 390px**, offline
after the first route load, while checking zero AI/server calls. They check candidate,
role, saved score, writing, downloads, navigation and horizontal overflow. Existing
browser tests additionally check real DOCX downloads against original hashes, preserved
personal inputs/live results, uploads, privacy and entrance animations. TypeScript,
lint, unit/integration, production build and built-worker smoke are executed.

The original four matching-pair screenshots remain in `screenshots/sample-library`.
New desktop/mobile selector and cross-pair screenshots are in
`screenshots/sample-combinations`. The delivery gallery contains ten captures.
No external live AI inference is used or claimed for these saved portfolio examples.

No merge or deployment is performed; PR #12 remains the single review PR.

Final local checks: 227 unit/integration tests passed, with one credential-dependent
live test skipped. TypeScript, lint (six existing React Refresh warnings), Bun 1.3.14
High-severity audit, production build and built-worker smoke passed. The browser
suite passed all 27 tests, covering all 200 desktop/mobile selections plus original downloads and live-state
isolation. No paid inference was performed.

[Desktop selector](screenshots/sample-combinations/desktop-selector.png) ·
[Mobile selector](screenshots/sample-combinations/mobile-selector.png) ·
[Desktop transferable example](screenshots/sample-combinations/desktop-transfer.png) ·
[Mobile weak example](screenshots/sample-combinations/mobile-weak.png)

![Desktop independent selectors](screenshots/sample-combinations/desktop-selector.png)

![Mobile weak-alignment example](screenshots/sample-combinations/mobile-weak.png)
