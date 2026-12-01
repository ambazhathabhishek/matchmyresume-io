# Ten fictional sample assessments

The library at `/samples` pairs the exact ten supplied fictional resumes with their
numbered job descriptions. It is separate from the live input form. Every employer,
candidate, document and result in this library is fictional portfolio material.
The scores below are **authored illustrative assessments, not live model outputs,
ATS results, hiring predictions or a calibration target for live analysis**.
The handoff specifies a general strong-alignment band, not ten exact numeric scores;
these values were curated against the supplied evidence.

| Pair | Fictional company          | Role                           | Fictional candidate   | Illustrative score |
| ---- | -------------------------- | ------------------------------ | --------------------- | -----------------: |
| 01   | Northstar Digital Works    | Customer Success Associate     | Hannah Okafor-Lisle   |                 92 |
| 02   | Avenridge Consulting       | Business Analyst               | Daniel Whitcombe      |                 94 |
| 03   | Brightvale Creative Studio | Marketing Executive            | Sofia Marchetti-Hale  |                 91 |
| 04   | Meridian Ledger Services   | Financial Operations Analyst   | Marcus Adebayo-Reid   |                 93 |
| 05   | Fieldstone Project Group   | Project Coordinator            | Aisling Brennan       |                 92 |
| 06   | Alderwick People Partners  | Talent Acquisition Coordinator | Jordan Ellery-Nkemelu |                 89 |
| 07   | Kestrel Client Systems     | Account Manager                | Rebecca Thornbury     |                 95 |
| 08   | Bluehaven Insights Lab     | Data Analyst                   | Nadia Kowalczyk       |                 94 |
| 09   | Evertrail Logistics Group  | Supply Chain Planner           | Callum Pryce          |                 93 |
| 10   | Cobalt Grove Technologies  | Junior Software Engineer       | Ethan Varga-Moss      |                 90 |

## Exact supplied documents

`public/samples` contains the ten original resume DOCX files and the **one original
DOCX collection containing all ten job descriptions**. The ZIP does not supply ten
individual job-description DOCX files. We do not regenerate, split, rewrite or
replace its documents. Every scenario links to its own resume and to the unchanged
collection, labelled “Download supplied job descriptions (all 10)”. The correct
individual job description is shown as readable text in that scenario's sources.
`source-manifest.json` records SHA-256 checksums of the eleven original downloads.
All eleven files were checked byte-for-byte against the ZIP during implementation.

The embedded supporting brief was treated as reference material, not permission to
change production scoring or fabricate cross-pair scores. Its obsolete score
example distribution is not used. Only the matching numbered pairs have assessments.
There is no arbitrary resume/job selection that silently substitutes a saved match.
Invalid scenario IDs show “Sample not found”. Testing another combination requires
explicitly supplying documents to live analysis and an available AI allowance.

## Static holistic results and isolation

`src/lib/samples/scenarios.ts` contains ten complete precomputed `holistic-ai-v1`
results: independent overall/category assessments, eight source-linked conclusions,
three original-versus-suggested bullets, a source-grounded cover-letter draft and
appropriate evidence recommendations. No genuine gap is invented just to populate
an empty section. Limitations include supporting Google Ads work, forecasting
contributions rather than ownership, in-house rather than consultancy experience,
and junior engineering depth. Pending qualifications remain pending in original text.

`scripts/sample-assessments.mjs` holds the editorial assessments and source selectors.
The **offline-only** generation utility reads the unchanged DOCX files using the
existing Mammoth dependency, segments exact source text, applies the existing holistic
schema and factual/writing checks, then writes static data. It fails on factual score
conflicts, invalid source selectors or dropped writing suggestions. It never uses
`buildAnalysis()`, fixed match-credit arithmetic or a coverage multiplier. Category
scores are authored independently, not averaged to calculate an overall score.
No model call was used to author or load these examples.

Regenerate with Node 24:

```sh
node --experimental-strip-types scripts/generate-sample-library.mjs
npm test
```

The browser imports only static data and sample-access helpers. It never imports
this generation utility or calls live AI, extraction, scoring, or server functions
for sample browsing. There are no runtime credits or credentials needed. The legacy
`/results?sample=true` URL opens pair 01; `scenario=<id>` selects a specific saved pair.
Catalogue, previous/next navigation, source inspection and downloads do not write to
personal session state. Returning to the real form leaves originally empty fields
empty and preserves existing input text and active results. Consent remains page-local
and resets on form remount, exactly as before. Sample requirement-review notes are
local to the selected example and do not affect a live result.

The provider, model, prompts, upload/extraction logic, privacy/session implementation,
rate limits, timeouts, secrets and production scoring implementation are unchanged.
The homepage sample link now opens the catalogue. Existing dark styles, typography,
result components and animations are reused; no global CSS changed. The previous
single-sample fixture remains test-only for existing visual/live-flow regression tests.

## Verification

- Unit/integration suite: 123 passed; one credential-dependent live test skipped.
- Ten explicit pair mappings and schema-valid, complete holistic results tested.
- All eleven DOCX checksums, exact resume text and exact matching job excerpts checked.
- All source citations, protected bullet facts and cover-letter body sources checked.
- Browser suite: 24 passed. Tests cover all ten results at 1440px and 390px, actual DOCX downloads checked
  against original hashes, previous/next/catalogue navigation, invalid IDs, refresh,
  blank input isolation, preserved active text and live results, and zero AI/server
  calls during browsing. Existing live/upload/animation/privacy tests remain in the suite.
- TypeScript, lint, production build and built-worker smoke checks are run. The latter
  verifies that the catalogue renders without AI and all original DOCX files survive
  production bundling unchanged. Six pre-existing React Refresh warnings remain.
- No live provider inference is claimed. These demonstrations intentionally do not
  exercise the gateway. Existing factual checks are imperfect; illustrative results
  should not be treated as an independent assessment of real candidates.

## Desktop and mobile screenshots

The browser tests capture the catalogue and all ten results at both widths. These
four representative captures are included in the PR; the complete 22-image gallery
is supplied with delivery artifacts.

[Desktop catalogue](screenshots/sample-library/desktop-catalogue.png) ·
[Mobile catalogue](screenshots/sample-library/mobile-catalogue.png) ·
[Desktop assessment](screenshots/sample-library/desktop-assessment.png) ·
[Mobile assessment](screenshots/sample-library/mobile-assessment.png)

![Desktop sample catalogue](screenshots/sample-library/desktop-catalogue.png)

![Mobile sample assessment](screenshots/sample-library/mobile-assessment.png)

Review and merge require approval; nothing is deployed automatically by this work.
