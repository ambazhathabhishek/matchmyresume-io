# MatchMyResume

A focused resume/job comparison tool using React 19, TanStack Start and Lovable's AI gateway. It provides source-linked job matching, a reviewable alignment estimate, meaningful bullet suggestions and a tailored cover-letter draft. AI output is fallible: no automated safeguard guarantees factual accuracy.

## Portfolio release

Use the existing Lovable gateway in explicitly enabled **portfolio-demo** mode, with the existing per-instance request protections. The labelled synthetic sample at `/results?sample=true` remains optional and makes no AI calls. No Redis, new database or external service is required. Production AI is disabled by default. See [Final portfolio-demo release](docs/portfolio-demo-release.md) for the exact server settings, limitations, bounded preview test and merge/publication steps.

## Development and checks

Use Node 24 and Bun 1.3.14. In Codex Cloud use the existing isolated checkout; do not create a worktree unless explicitly requested.

```sh
bun install --frozen-lockfile
npm run dev -- --host 0.0.0.0 --port 5173
npm run typecheck
npm run lint
npm test
npm run build
npm run test:production
npx playwright install chromium
npm run test:e2e
```

For installed system Chromium, use `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium npm run test:e2e`. Browser tests start a separate server on port 5174 with its key empty. Mocked successful RPC responses are explicitly synthetic. CI runs install, High/Critical dependency auditing, types, lint, unit/integration tests, build, built-worker smoke checks and browser tests. Six existing React Refresh warnings remain in shared UI components.

Configure `LOVABLE_API_KEY` securely in environment settings for local development or the deliberately enabled server-side portfolio demo. Never paste a key into chat, put it in source or browser storage, prefix it `VITE_`, or include its value in diagnostics. It is sent in the server-side `Lovable-API-Key` header only to `https://ai.gateway.lovable.dev`. No real credential is required for ordinary tests.

## Requirement coverage and score

The default request model remains `google/gemini-3.8-flash`; server-only `LOVABLE_AI_MODEL` can select a verified gateway API model ID for both analysis and extraction. A dashboard label is not proof of an API ID or revised-workflow compatibility. Analysis now has three bounded structured stages:

1. Extract requirements using only the job document. Every stable source-unit ID must be accounted for as requirement, context or uncertain. Category/priority and verbatim keywords are validated; full original source-unit quotations are assembled in code, never accepted as arbitrary model substrings.
2. Match the fixed requirements to resume source-unit IDs and propose writing. Full units plus adjacent employer/role and qualification context are provided.
3. Independently review job coverage, positive matches and each writing suggestion. This is an additional AI check, not an independent truth source.

Omitted/uncertain units, duplicate requirement keywords, empty extraction or a coverage objection withhold the numeric score. Requirement-like text cannot be silently classified as context using common exclusion patterns. The result page lists **all** source units, including excluded context. Users must confirm that requirements, priorities, exclusions and evidence are appropriate before an eligible score is displayed. If extraction is wrong, Edit inputs allows clarification and reanalysis; users cannot override incomplete-coverage withholding.

Rubric `alignment-v2` preserves category weights: skills 40%, relevant experience 25%, tools 15%, domain 10%, communication/education 10%. Within each category required criteria weigh 1, preferred 0.25; strong = 1, partial = 0.5, missing/uncertain = 0. Category averages use unrounded values; the final weighted result is rounded once. Categories with no extracted applicable requirements are excluded **only after complete source accounting and user coverage review**. All identified unmatched requirements remain in the denominator.

The arithmetic is reproducible for the same validated criteria. AI selection, relevance and priority judgments may vary, and full source accounting does not prove semantic completeness. A single matched subset must not be presented as comprehensive suitability. The UI calls this document alignment, not an ATS result or hiring probability.

Negations, limited exposure, aspirations and ambiguous context receive no positive credit. Evidence uses full source units with nearby context; heuristic checks are deliberately conservative and may under-score legitimate experience. C and R are accepted as one-character skills with technical-context checks. Boundaries distinguish C/C++/C#, R/R&D, Java/JavaScript and SQL/NoSQL. The pipeline rejects excessive source complexity (120 job units, 160 resume units, 2,000 characters per unit, 60 criteria); it does not silently truncate sources.

## Useful writing with conservative rejection

The model can improve grammar, clarity, concision and professional wording. Each bullet cites one original resume source unit; each cover-letter body paragraph cites exactly one resume unit and relevant job units. Original/suggested wording and cover-letter evidence are shown separately. Suggestions never overwrite the resume, and users copy individual suggestions after review.

Deterministic checks reject changed/removed metrics, stronger ownership, dropped negations/qualifications, and novel factual words not present in the cited source. A narrow neutral-word list and conservative verb equivalents allow useful edits, such as “Helped with testing the API” → “Supported API testing.” New employers, job titles, skills, certifications and achievements must not be imported from the job description or other resume roles. Independent model review must also explicitly approve support, polarity, ownership and qualifications for each item; missing or duplicate verdicts fail closed. Ambiguous suggestions are withheld with a visible message. One rejected cover-letter body paragraph withholds the whole letter rather than presenting an incoherent partial draft.

The cover letter has generated job-relevant prose, a fixed greeting/opening and a name placeholder. Supported experience is emphasized for the target requirements rather than merely pasted as quotations. Strict lexical checks can reject valid synonyms or safe drafts; this is preferable to silently introducing unsupported claims. Recombination of existing words, ambiguous source claims and model-review errors remain possible. Users must check every factual statement before use. There is no perfect semantic guarantee, and a second AI pass alone cannot establish truth.

## Privacy and uploads

Inputs, results, coverage confirmation and drafts live only in a React provider for the mounted application. They survive route changes for editing but are **never written to sessionStorage, localStorage, cookies, URLs or a database** by this workflow. Reload/close resets the active session; thirty idle minutes or Clear session clears application state. Legacy `mmr:session:v1` and `mmr:analysis` browser-storage keys are deleted on mounting without reading their contents. Browser storage denial does not block the workflow. Clearing state is not cryptographic memory erasure; browser history, extensions and operating-system memory are outside this guarantee.

Users acknowledge processing before uploading or analysis. Both texts are sent to the gateway for analysis. PDF, PNG, JPEG and WEBP uploads are sent for AI transcription. DOCX is extracted locally in a worker with a ten-second deadline; `.doc` is unsupported. Check names, numbers, negations and unreadable sections after transcription. Remove unnecessary contact/sensitive details before submission. Submitted content may appear in provider activity logs. **Provider and hosting retention, training use and deletion terms have not been verified.** Do not submit confidential data until those terms are established. Clear session cannot delete provider copies.

Existing protections remain: 3 MiB upload limit, extension/MIME/kind/base64/signature validation, 20–30,000 trimmed characters per input, streamed 4.5 MiB request-body limit and ten-second body-read deadline. Signatures are superficial validation, not a malware guarantee. DOCX worker termination is a time limit, not an explicit decompressed-memory budget. There is no intentional application server document persistence. Application diagnostics omit raw errors, messages, stacks, prompts, outputs and credentials; analysis failures log only a random request ID, operation, elapsed time and allowlisted error code. Infrastructure logs require a separate review.

## Production access and costs: off by default

Production AI remains off unless `AI_PRODUCTION_ENABLED=true` and `AI_PROTECTION_MODE=portfolio-demo` are deliberately configured on the server with the existing managed `LOVABLE_API_KEY`. Demo mode requires neither Redis nor a perimeter marker or spending-limit attestation. The optional older [trusted-perimeter mode](docs/production-ai.md) retains its original requirements.

The existing in-memory budget permits two concurrent upstream operations, ten attempts per ten minutes and sixty per day **per instance**; each analysis stage consumes an attempt. Restarts reset counters and replicas multiply them. This is a limited personal demonstration mode, not durable/global usage protection or a financial spending cap. Monitor usage, consider any genuinely enforced finite Lovable AI allowance with auto-top-up disabled if available, and use the server kill switch as needed. No such platform setting is claimed to be active.

Retries are disabled; three stages share a 45-second deadline and output cap of 6,000 tokens per stage. Extraction has a 30-second deadline. Follow [Final portfolio-demo release](docs/portfolio-demo-release.md) for the exact settings and live-test steps. The stronger Redis implementation remains on its separate fallback branch and is not part of this release.

## Verification and live testing

Unit/integration fixtures cover missing coverage, negation, C/R, reproducible scores, positive paraphrasing, invented facts, ownership, source attribution, rejection paths, request/upload limits, quotas and storage deletion. Browser tests cover a complete mocked result journey, score confirmation/withholding, editing across routes, refresh/idle/clear behavior, storage denial, legacy deletion, DOCX extraction and oversized requests. All resumes and provider responses in ordinary tests are synthetic or mocked.

Live tests are separate and opt-in:

```sh
npm run test:live
```

This requires a securely injected server credential. If absent, the test is explicitly skipped/unrun. The synthetic smoke test makes at most three upstream attempts, has no retries, a shared 45-second deadline and a 2,500-output-token cap per stage. Errors are sanitized before the test runner can inspect them. It checks structured analysis, coverage and supported writing for a small synthetic pair. It is not a hallucination benchmark, provider-retention verification or remote-upload compatibility test. Do not claim live compatibility until it executes successfully. The built-worker smoke check renders the home page, verifies both production AI endpoints default off, reject untrusted requests, and allow trusted-perimeter requests to a mocked upstream, and checks oversized-body rejection. It invokes the built fetch handler under Node; it is not a deployment. `vite preview` currently expects a nonexistent `dist/server/server.js` for this Nitro/Cloudflare output; use the smoke check for internal validation. A supported Cloudflare emulator preview and real PDF/image extraction remain separate release checks.

## Dependencies and repository preservation

The security improvements from the checkpoint are retained: public npm resolution with integrity verification, Zod 4.6.7, Vite 8.3.8, Playwright and patched transitive dependencies/overrides. Zod's major upgrade, Vite/Rolldown platform bindings, Mammoth's source browser mappings and XML-parser override need compatibility checks when parents change. Nitro remains an existing beta dependency. The last audit reported one Moderate minimatch and one Low Babel finding in tooling; CI gates High/Critical advisories. Local build/browser tests do not prove Cloudflare deployment compatibility.

Checkpoint `906453e` on `review/matchmyresume-audit-checkpoint` preserves the previous 32-file implementation. Its self-contained bundle is `/workspace/checkpoints/matchmagic-io-audit-checkpoint.bundle`; a separate bare-repository restore and identical-tree/integrity checks verified recovery before corrections began. The bundle contains the checkpoint, not subsequent uncommitted corrections. Copy it outside the cloud environment if an off-machine backup is required.

This project is connected to [Lovable](https://lovable.dev/projects/8b21896e-06d5-4104-af18-93a81922b2e0). Follow `AGENTS.md`; do not rewrite published history. Release preparation may push the review branch and open a PR. Merge and publication require separate explicit approval.
