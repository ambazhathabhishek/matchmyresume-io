# Requirement extraction and evidence refinement

Based on synchronized main `b70799c`. This is a local extraction/classification
refinement, not a new AI workflow. One existing Lovable request, model, credentials,
8,192-token allowance, request limits, uploads, UI, session/privacy behavior and writing
generation logic are unchanged. Category weights and credit percentages are unchanged.

## Verified findings and limits of the reported 31/100 case

The live server calls `runAnalysis`, then response normalization, `prepareRequirements`
and `buildAnalysis`. The previous calibration is present and exercised there. However:

- Deduplication used the literal keyword, except for CRM optimization scope. Different
  labels for the same duty could become separate denominators and repeated keyword
  suggestions. Identical labels could also accidentally collapse genuinely different
  ownership/channel/complexity requirements.
- Existing semantic rules covered the previous benchmark competencies, but not common
  client inquiries, account-record maintenance and performance-reporting phrases.
  Credible partial labels outside that map were not upgraded merely by source support.
- The prompt defaulted to required criteria and did not explain how to avoid phrase-level
  fragmentation or how a citation can legitimately support more than one competency.
  Explicit desirable attributes could remain incorrectly marked required.
- Strong equivalent matches generated one wording suggestion per overlapping criterion;
  the UI was displaying the supplied repetitive data, not causing the duplication.

The aggregate 31/100 and 0/35/10/5/6 counts do **not** establish whether that run's AI
already returned zero strong labels, whether local guards downgraded them, or which
clauses were duplicated. The original documents and provider payload were not supplied.
That exact case is not claimed reproduced, and 31 is not a threshold or target.

## Focused changes

1. Extraction guidance asks for competencies rather than quality-adjective fragments,
   retains essential qualifications/named tools, distinguishes desirable attributes,
   and accounts for repeated duties in each original source unit. It does not mark
   real duties as context just to avoid repetitions. The wire schema stays unchanged.
2. Local grouping combines only known equivalent duties with compatible category,
   priority, channel and scope. First-contact work, resolving issues, assisting with
   referred cases, named platforms, complex/advanced work and credentials stay separate.
   Company-values prose without a candidate requirement is context. Explicit priority
   markers are interpreted in the criterion's own clause.
3. Source rows are validated individually before consolidation. A group uses its best
   **validated** evidence, not an average of duplicate AI labels. All original job
   excerpts remain in the group's quotation; optional `jobUnitIds` retains explicit
   provenance. Older results remain valid. Raw citation rows still feed the unchanged
   writing safeguards; they are not discarded before the existing writing logic runs.
4. Positive contextual aliases cover client support, customer account records, report
   preparation and project coordination. Inquiries do not prove issue-resolution
   ownership, CRM use alone does not prove record maintenance, service reports do not
   prove financial reporting, and coordination alone does not prove completion.
   Missing contextual scope remains partial/transferable, not automatically strong.
5. Scores and recommendations use consolidated criteria. Missing/evidence/wording
   suggestion kinds remain distinct. No warning-count cap or hidden-result filter was
   added. Repeated duties cannot dilute an unknown-content coverage penalty. Existing
   minimum-information checks and the previous single-count penalty correction remain.

## Before/after controlled benchmarks

The same documents, mocked extraction rows and mocked provider classifications are used
before and after. The initial snapshots were collected from main before modifying the
implementation. These evaluate the real local pipeline, not live model quality or
actual extraction performance. The prior six benchmarks remain in the suite unchanged.

| Case             | Extracted rows | Scored before → after | Score before → after | Final classifications          | Keywords before → after |
| ---------------- | -------------: | --------------------: | -------------------: | ------------------------------ | ----------------------: |
| identical        |              8 |                 8 → 8 |            100 → 100 | 8 strong                       |                   0 → 0 |
| semantic         |              8 |                 8 → 8 |            100 → 100 | 8 strong                       |                   5 → 5 |
| transferable     |              8 |                 8 → 8 |              94 → 94 | 7 strong, 1 transferable       |                   5 → 5 |
| moderate         |              8 |                 8 → 8 |              42 → 42 | 4 strong, 4 missing            |                   6 → 6 |
| weak             |              8 |                 8 → 8 |                0 → 0 | 8 missing                      |                   8 → 8 |
| essential-gaps   |              6 |                 6 → 6 |              65 → 65 | 2 strong, 4 missing            |                   6 → 6 |
| service-strong   |             16 |               16 → 11 |             59 → 100 | 11 strong                      |                  13 → 7 |
| service-moderate |             16 |               16 → 11 |              34 → 45 | 5 strong, 5 missing, 1 partial |                  15 → 9 |
| service-weak     |             16 |               16 → 11 |                0 → 0 | 11 missing                     |                 16 → 11 |
| software         |              5 |                 5 → 5 |                0 → 0 | 5 missing                      |                   5 → 5 |
| finance          |              5 |                 5 → 5 |              35 → 35 | 1 partial, 3 missing, 1 strong |                   4 → 4 |

The service input contains 16 candidate rows from the mock. The refined result has
11 competencies: one company-values row is context, three inquiry aliases form one
group, two account-record duties form one group, and two service-performance reporting
duties form one group. Every other responsibility/qualification remains independent.
A separate regression proves that repeating supported duties cannot improve the score
when another requirement is missing or unassessed. Scores may fall after fair consolidation.

## Same resume, different jobs

The service-strong, finance and software cases use a byte-identical resume. Their job
requirements differ: customer service/records/reporting versus financial reporting and
CPA/banking qualifications versus Kubernetes/Java/AWS/software architecture. Scores
are respectively 100, 35 and 0. Service-performance reporting is only partial financial
evidence; it is not a CPA qualification. Python use does not establish Java or AWS.
These values are observations for these inputs, never universal targets or eligibility
decisions. The complete input pairs are in the linked fixture files below.

## Per-case evidence and presentation records

IDs refer to exact source units in the synthetic fixtures. Grouped job quotations are
the original member excerpts joined with newlines, not newly generated job claims.
The following records include every final criterion, its source references and label;
extracted labels and category breakdowns are recorded independently of the final score.

<details>
<summary>identical</summary>

Extracted: j1: Team management (required); j2: Customer acquisition (required); j3: Financial reporting (required); j4: Stakeholder management (required); j5: Project delivery (required); j6: Excel (required); j7: Business communication (preferred); j8: Retail operations (preferred).

| Consolidated requirement | Job references | Resume references / quotation                                                     | Classification | Category / priority   |
| ------------------------ | -------------- | --------------------------------------------------------------------------------- | -------------- | --------------------- |
| Team management          | j1             | r1: Delivered team management across customer operations.                         | strong         | experience / required |
| Customer acquisition     | j2             | r2: Delivered customer acquisition through targeted outreach.                     | strong         | skills / required     |
| Financial reporting      | j3             | r3: Prepared financial reporting covering budgets and variances.                  | strong         | skills / required     |
| Stakeholder management   | j4             | r4: Led stakeholder management with senior business stakeholders.                 | strong         | experience / required |
| Project delivery         | j5             | r5: Managed project delivery through completion.                                  | strong         | experience / required |
| Excel                    | j6             | r6: Used Excel to reconcile operating budgets.                                    | strong         | tools / required      |
| Business communication   | j7             | r7: Delivered business communication through written briefings and presentations. | strong         | education / preferred |
| Retail operations        | j8             | r8: Managed retail operations across branch locations.                            | strong         | domain / preferred    |

Category scores before → after: Skills: 100 → 100; Relevant experience: 100 → 100; Tools & technologies: 100 → 100; Domain knowledge: 100 → 100; Communication & education: 100 → 100.

Missing: none. Uncertain: none.

Keywords to review: none.

Explanation: The original direct/equivalent competencies remain supported; no arbitrary score adjustment is applied.

</details>

<details>
<summary>semantic</summary>

Extracted: j1: Team management (required); j2: Customer acquisition (required); j3: Financial reporting (required); j4: Stakeholder management (required); j5: Project delivery (required); j6: Excel (required); j7: Business communication (preferred); j8: Retail operations (preferred).

| Consolidated requirement | Job references | Resume references / quotation                                                     | Classification | Category / priority   |
| ------------------------ | -------------- | --------------------------------------------------------------------------------- | -------------- | --------------------- |
| Team management          | j1             | r1: Led a cross-functional team across sales and operations.                      | strong         | experience / required |
| Customer acquisition     | j2             | r2: Delivered new client growth by winning new accounts.                          | strong         | skills / required     |
| Financial reporting      | j3             | r3: Prepared management reporting covering budgets and cost variances.            | strong         | skills / required     |
| Stakeholder management   | j4             | r4: Worked with senior business stakeholders to resolve delivery priorities.      | strong         | experience / required |
| Project delivery         | j5             | r5: Coordinated projects through completion.                                      | strong         | experience / required |
| Excel                    | j6             | r6: Used Excel to reconcile operating budgets.                                    | strong         | tools / required      |
| Business communication   | j7             | r7: Delivered business communication through written briefings and presentations. | strong         | education / preferred |
| Retail operations        | j8             | r8: Managed retail operations across branch locations.                            | strong         | domain / preferred    |

Category scores before → after: Skills: 100 → 100; Relevant experience: 100 → 100; Tools & technologies: 100 → 100; Domain knowledge: 100 → 100; Communication & education: 100 → 100.

Missing: none. Uncertain: none.

Keywords to review: Team management [wording]; Customer acquisition [wording]; Financial reporting [wording]; Stakeholder management [wording]; Project delivery [wording].

Explanation: The original direct/equivalent competencies remain supported; no arbitrary score adjustment is applied.

</details>

<details>
<summary>transferable</summary>

Extracted: j1: Team management (required); j2: Customer acquisition (required); j3: Financial reporting (required); j4: Stakeholder management (required); j5: Project delivery (required); j6: Excel (required); j7: Business communication (preferred); j8: Retail operations (preferred).

| Consolidated requirement | Job references | Resume references / quotation                                                     | Classification | Category / priority   |
| ------------------------ | -------------- | --------------------------------------------------------------------------------- | -------------- | --------------------- |
| Team management          | j1             | r1: Led a cross-functional team across sales and operations.                      | strong         | experience / required |
| Customer acquisition     | j2             | r2: Delivered new client growth by winning new accounts.                          | strong         | skills / required     |
| Financial reporting      | j3             | r3: Prepared management reporting covering budgets and cost variances.            | strong         | skills / required     |
| Stakeholder management   | j4             | r4: Worked with senior business stakeholders to resolve delivery priorities.      | strong         | experience / required |
| Project delivery         | j5             | r5: Supported project coordinators by tracking milestones and scheduling tasks.   | transferable   | experience / required |
| Excel                    | j6             | r6: Used Excel to reconcile operating budgets.                                    | strong         | tools / required      |
| Business communication   | j7             | r7: Delivered business communication through written briefings and presentations. | strong         | education / preferred |
| Retail operations        | j8             | r8: Managed retail operations across branch locations.                            | strong         | domain / preferred    |

Category scores before → after: Skills: 100 → 100; Relevant experience: 75 → 75; Tools & technologies: 100 → 100; Domain knowledge: 100 → 100; Communication & education: 100 → 100.

Missing: none. Uncertain: none.

Keywords to review: Team management [wording]; Customer acquisition [wording]; Financial reporting [wording]; Stakeholder management [wording]; Project delivery [evidence].

Explanation: Equivalent competencies receive full credit; project-support work receives only transferable credit.

</details>

<details>
<summary>moderate</summary>

Extracted: j1: Team management (required); j2: Customer acquisition (required); j3: Financial reporting (required); j4: Stakeholder management (required); j5: Project delivery (required); j6: Excel (required); j7: Business communication (preferred); j8: Retail operations (preferred).

| Consolidated requirement | Job references | Resume references / quotation                                                     | Classification | Category / priority   |
| ------------------------ | -------------- | --------------------------------------------------------------------------------- | -------------- | --------------------- |
| Team management          | j1             | r1: Led a cross-functional team across sales and operations.                      | strong         | experience / required |
| Customer acquisition     | j2             | none                                                                              | missing        | skills / required     |
| Financial reporting      | j3             | none                                                                              | missing        | skills / required     |
| Stakeholder management   | j4             | r4: Worked with senior business stakeholders to resolve delivery priorities.      | strong         | experience / required |
| Project delivery         | j5             | none                                                                              | missing        | experience / required |
| Excel                    | j6             | r6: Used Excel to reconcile operating budgets.                                    | strong         | tools / required      |
| Business communication   | j7             | r7: Delivered business communication through written briefings and presentations. | strong         | education / preferred |
| Retail operations        | j8             | none                                                                              | missing        | domain / preferred    |

Category scores before → after: Skills: 0 → 0; Relevant experience: 66.7 → 66.7; Tools & technologies: 100 → 100; Domain knowledge: 0 → 0; Communication & education: 100 → 100.

Missing: Customer acquisition; Financial reporting; Project delivery; Retail operations. Uncertain: none.

Keywords to review: Team management [wording]; Customer acquisition [missing]; Financial reporting [missing]; Stakeholder management [wording]; Project delivery [missing]; Retail operations [missing].

Explanation: Four documented strengths receive credit and four genuine gaps remain in the denominator.

</details>

<details>
<summary>weak</summary>

Extracted: j1: Team management (required); j2: Customer acquisition (required); j3: Financial reporting (required); j4: Stakeholder management (required); j5: Project delivery (required); j6: Excel (required); j7: Business communication (preferred); j8: Retail operations (preferred).

| Consolidated requirement | Job references | Resume references / quotation | Classification | Category / priority   |
| ------------------------ | -------------- | ----------------------------- | -------------- | --------------------- |
| Team management          | j1             | none                          | missing        | experience / required |
| Customer acquisition     | j2             | none                          | missing        | skills / required     |
| Financial reporting      | j3             | none                          | missing        | skills / required     |
| Stakeholder management   | j4             | none                          | missing        | experience / required |
| Project delivery         | j5             | none                          | missing        | experience / required |
| Excel                    | j6             | none                          | missing        | tools / required      |
| Business communication   | j7             | none                          | missing        | education / preferred |
| Retail operations        | j8             | none                          | missing        | domain / preferred    |

Category scores before → after: Skills: 0 → 0; Relevant experience: 0 → 0; Tools & technologies: 0 → 0; Domain knowledge: 0 → 0; Communication & education: 0 → 0.

Missing: Team management; Customer acquisition; Financial reporting; Stakeholder management; Project delivery; Excel; Business communication; Retail operations. Uncertain: none.

Keywords to review: Team management [missing]; Customer acquisition [missing]; Financial reporting [missing]; Stakeholder management [missing]; Project delivery [missing]; Excel [missing]; Business communication [missing]; Retail operations [missing].

Explanation: No relevant cited experience establishes these job criteria; no positive credit is awarded.

</details>

<details>
<summary>essential-gaps</summary>

Extracted: j1: Team management (required); j2: Financial reporting (required); j3: Python (required); j4: Banking regulation (required); j5: CPA license (required); j6: Master's degree in accounting (required).

| Consolidated requirement      | Job references | Resume references / quotation                                          | Classification | Category / priority   |
| ----------------------------- | -------------- | ---------------------------------------------------------------------- | -------------- | --------------------- |
| Team management               | j1             | r1: Led a cross-functional team across sales and operations.           | strong         | experience / required |
| Financial reporting           | j2             | r3: Prepared management reporting covering budgets and cost variances. | strong         | skills / required     |
| Python                        | j3             | none                                                                   | missing        | tools / required      |
| Banking regulation            | j4             | none                                                                   | missing        | domain / required     |
| CPA license                   | j5             | none                                                                   | missing        | education / required  |
| Master's degree in accounting | j6             | none                                                                   | missing        | education / required  |

Category scores before → after: Skills: 100 → 100; Relevant experience: 100 → 100; Tools & technologies: 0 → 0; Domain knowledge: 0 → 0; Communication & education: 0 → 0.

Missing: Python; Banking regulation; CPA license; Master's degree in accounting. Uncertain: none.

Keywords to review: Team management [wording]; Financial reporting [wording]; Python [missing]; Banking regulation [missing]; CPA license [missing]; Master's degree in accounting [missing].

Explanation: The candidate has two genuine strengths, but four essential qualifications remain missing; the weighted alignment estimate is not eligibility.

</details>

<details>
<summary>service-strong</summary>

Extracted: j1: welcoming culture (required); j2: customer inquiries (required); j3: first point of contact (required); j4: client enquiries (required); j5: customer questions (required); j6: customer issues (required); j7: referred customer issues (required); j8: CRM records (required); j9: customer account information (required); j10: management reports (required); j11: performance reporting (required); j12: Coordinate projects (required); j13: stakeholder management (required); j14: Python (required); j15: safeguarding certification (required); j16: Excel (required).

| Consolidated requirement   | Job references | Resume references / quotation                                                         | Classification | Category / priority   |
| -------------------------- | -------------- | ------------------------------------------------------------------------------------- | -------------- | --------------------- |
| customer inquiries         | j2, j4, j5     | r1: Handled client support enquiries and served as the initial contact for customers. | strong         | skills / required     |
| first point of contact     | j3             | r1: Handled client support enquiries and served as the initial contact for customers. | strong         | skills / required     |
| customer issues            | j6             | r2: Resolved customer problems and assisted with referred customer cases.             | strong         | skills / required     |
| referred customer issues   | j7             | r2: Resolved customer problems and assisted with referred customer cases.             | strong         | skills / required     |
| CRM records                | j8, j9         | r3: Maintained customer account records in Salesforce.                                | strong         | tools / required      |
| management reports         | j10, j11       | r4: Prepared management reports on service performance using Excel.                   | strong         | experience / required |
| Coordinate projects        | j12            | r5: Coordinated projects through completion and managed client relationships.         | strong         | experience / required |
| stakeholder management     | j13            | r5: Coordinated projects through completion and managed client relationships.         | strong         | experience / required |
| Python                     | j14            | r6: Used Python to process administrative records.                                    | strong         | tools / required      |
| safeguarding certification | j15            | r7: Hold safeguarding certification.                                                  | strong         | education / required  |
| Excel                      | j16            | r4: Prepared management reports on service performance using Excel.                   | strong         | tools / preferred     |

Category scores before → after: Skills: 42.9 → 100; Relevant experience: 50 → 100; Tools & technologies: 87.5 → 100; Domain knowledge: N/A → N/A; Communication & education: 100 → 100.

Missing: none. Uncertain: none.

Keywords to review: customer inquiries [wording]; first point of contact [wording]; customer issues [wording]; referred customer issues [wording]; CRM records [wording]; Coordinate projects [wording]; stakeholder management [wording].

Explanation: All actual service-role duties and qualifications are supported; repeated duties contribute once.

</details>

<details>
<summary>service-moderate</summary>

Extracted: j1: welcoming culture (required); j2: customer inquiries (required); j3: first point of contact (required); j4: client enquiries (required); j5: customer questions (required); j6: customer issues (required); j7: referred customer issues (required); j8: CRM records (required); j9: customer account information (required); j10: management reports (required); j11: performance reporting (required); j12: Coordinate projects (required); j13: stakeholder management (required); j14: Python (required); j15: safeguarding certification (required); j16: Excel (required).

| Consolidated requirement   | Job references | Resume references / quotation                                                         | Classification | Category / priority   |
| -------------------------- | -------------- | ------------------------------------------------------------------------------------- | -------------- | --------------------- |
| customer inquiries         | j2, j4, j5     | r1: Handled client support enquiries and served as the initial contact for customers. | strong         | skills / required     |
| first point of contact     | j3             | r1: Handled client support enquiries and served as the initial contact for customers. | strong         | skills / required     |
| customer issues            | j6             | none                                                                                  | missing        | skills / required     |
| referred customer issues   | j7             | none                                                                                  | missing        | skills / required     |
| CRM records                | j8, j9         | r3: Maintained customer account records in Salesforce.                                | strong         | tools / required      |
| management reports         | j10, j11       | r4: Prepared management reports on service performance using Excel.                   | strong         | experience / required |
| Coordinate projects        | j12            | r5: Tracked project milestones and prepared routine task lists.                       | partial        | experience / required |
| stakeholder management     | j13            | none                                                                                  | missing        | experience / required |
| Python                     | j14            | none                                                                                  | missing        | tools / required      |
| safeguarding certification | j15            | none                                                                                  | missing        | education / required  |
| Excel                      | j16            | r4: Prepared management reports on service performance using Excel.                   | strong         | tools / preferred     |

Category scores before → after: Skills: 28.6 → 50; Relevant experience: 37.5 → 50; Tools & technologies: 62.5 → 55.6; Domain knowledge: N/A → N/A; Communication & education: 0 → 0.

Missing: customer issues; referred customer issues; stakeholder management; Python; safeguarding certification. Uncertain: none.

Keywords to review: customer inquiries [wording]; first point of contact [wording]; customer issues [missing]; referred customer issues [missing]; CRM records [wording]; Coordinate projects [evidence]; stakeholder management [missing]; Python [missing]; safeguarding certification [missing].

Explanation: Existing client-support, record and reporting work is credited; issue ownership, relationships, Python and the certificate remain unsupported, and project coordination needs stronger evidence.

</details>

<details>
<summary>service-weak</summary>

Extracted: j1: welcoming culture (required); j2: customer inquiries (required); j3: first point of contact (required); j4: client enquiries (required); j5: customer questions (required); j6: customer issues (required); j7: referred customer issues (required); j8: CRM records (required); j9: customer account information (required); j10: management reports (required); j11: performance reporting (required); j12: Coordinate projects (required); j13: stakeholder management (required); j14: Python (required); j15: safeguarding certification (required); j16: Excel (required).

| Consolidated requirement   | Job references | Resume references / quotation | Classification | Category / priority   |
| -------------------------- | -------------- | ----------------------------- | -------------- | --------------------- |
| customer inquiries         | j2, j4, j5     | none                          | missing        | skills / required     |
| first point of contact     | j3             | none                          | missing        | skills / required     |
| customer issues            | j6             | none                          | missing        | skills / required     |
| referred customer issues   | j7             | none                          | missing        | skills / required     |
| CRM records                | j8, j9         | none                          | missing        | tools / required      |
| management reports         | j10, j11       | none                          | missing        | experience / required |
| Coordinate projects        | j12            | none                          | missing        | experience / required |
| stakeholder management     | j13            | none                          | missing        | experience / required |
| Python                     | j14            | none                          | missing        | tools / required      |
| safeguarding certification | j15            | none                          | missing        | education / required  |
| Excel                      | j16            | none                          | missing        | tools / preferred     |

Category scores before → after: Skills: 0 → 0; Relevant experience: 0 → 0; Tools & technologies: 0 → 0; Domain knowledge: N/A → N/A; Communication & education: 0 → 0.

Missing: customer inquiries; first point of contact; customer issues; referred customer issues; CRM records; management reports; Coordinate projects; stakeholder management; Python; safeguarding certification; Excel. Uncertain: none.

Keywords to review: customer inquiries [missing]; first point of contact [missing]; customer issues [missing]; referred customer issues [missing]; CRM records [missing]; management reports [missing]; Coordinate projects [missing]; stakeholder management [missing]; Python [missing]; safeguarding certification [missing]; Excel [missing].

Explanation: No relevant cited experience establishes these job criteria; no positive credit is awarded.

</details>

<details>
<summary>software</summary>

Extracted: j1: Kubernetes (required); j2: Java (required); j3: AWS (required); j4: Software architecture (required); j5: Security certification (required).

| Consolidated requirement | Job references | Resume references / quotation | Classification | Category / priority   |
| ------------------------ | -------------- | ----------------------------- | -------------- | --------------------- |
| Kubernetes               | j1             | none                          | missing        | tools / required      |
| Java                     | j2             | none                          | missing        | tools / required      |
| AWS                      | j3             | none                          | missing        | tools / required      |
| Software architecture    | j4             | none                          | missing        | experience / required |
| Security certification   | j5             | none                          | missing        | education / required  |

Category scores before → after: Skills: N/A → N/A; Relevant experience: 0 → 0; Tools & technologies: 0 → 0; Domain knowledge: N/A → N/A; Communication & education: 0 → 0.

Missing: Kubernetes; Java; AWS; Software architecture; Security certification. Uncertain: none.

Keywords to review: Kubernetes [missing]; Java [missing]; AWS [missing]; Software architecture [missing]; Security certification [missing].

Explanation: No relevant cited experience establishes these job criteria; no positive credit is awarded.

</details>

<details>
<summary>finance</summary>

Extracted: j1: Financial reporting (required); j2: Team management (required); j3: Excel (required); j4: CPA license (required); j5: Banking regulation (required).

| Consolidated requirement | Job references | Resume references / quotation                                       | Classification | Category / priority   |
| ------------------------ | -------------- | ------------------------------------------------------------------- | -------------- | --------------------- |
| Financial reporting      | j1             | r4: Prepared management reports on service performance using Excel. | partial        | skills / required     |
| Team management          | j2             | none                                                                | missing        | experience / required |
| Excel                    | j3             | r4: Prepared management reports on service performance using Excel. | strong         | tools / required      |
| CPA license              | j4             | none                                                                | missing        | education / required  |
| Banking regulation       | j5             | none                                                                | missing        | domain / required     |

Category scores before → after: Skills: 50 → 50; Relevant experience: 0 → 0; Tools & technologies: 100 → 100; Domain knowledge: 0 → 0; Communication & education: 0 → 0.

Missing: Team management; CPA license; Banking regulation. Uncertain: none.

Keywords to review: Financial reporting [evidence]; Team management [missing]; CPA license [missing]; Banking regulation [missing].

Explanation: Excel is directly supported; service reporting is only partial financial evidence; team management, CPA licensing and banking regulation remain absent.

</details>

## Files and verification

- [ai-workflow.ts](../src/lib/ai-workflow.ts): extraction/matching guidance and preservation of alias citations in the existing one-request path.
- [analysis.ts](../src/lib/analysis.ts): source-preserving grouping, priority, scoring and recommendation data.
- [evidence.ts](../src/lib/evidence.ts): contextual alias integration and company-values context.
- [requirement-groups.ts](../src/lib/requirement-groups.ts): bounded scope, consolidation and service-competency rules.
- [analysis-schema.ts](../src/lib/analysis-schema.ts): optional grouped job-source IDs; no compact request-schema change.
- [requirement-refinement-fixtures.ts](../tests/requirement-refinement-fixtures.ts): new service and same-resume/different-job pairs.
- [requirement-refinement.test.ts](../tests/requirement-refinement.test.ts): extraction/grouping, scope/priority, reuse, genuine gaps, deterministic benchmarks and source safeguards.
- This report. Prior six pairs: [scoring-calibration-fixtures.ts](../tests/scoring-calibration-fixtures.ts).

Executed checks:

- Unit/integration suite: **93 passed, 1 opt-in live test skipped**, no failures.
- TypeScript: passed. Full lint: no errors, six existing React Refresh warnings.
- Production build: passed. Browser regression suite: **20 passed**.
- Production smoke: home-page/gating checks pass, then the existing assertion at
  `scripts/smoke-production.mjs:150` fails because it expects invalid rows to reject
  the whole response. The same failure was reproduced on a fresh build of current
  main `b70799c`. No smoke assertion, lint rule or CI check was suppressed or altered.

No live AI call or paid-credit use occurred. Live inference remains unverified in this
environment. Fixed mocks cannot prove that the provider will extract or classify every
real document correctly. Rules cover bounded, well-defined competency families; unusual
paraphrases can still depend on AI judgments. Similar responsibilities with extra
scope are intentionally kept separate. The original 31/100 case requires its actual
documents and response to diagnose specifically. Essential gaps remain visible even
when a weighted alignment estimate is high; it is never proof of eligibility.
