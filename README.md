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

## Provisional requirement alignment and useful writing

[Rubric alignment-v3 and functional verification](docs/functional-results.md) documents the current behavior. Scores appear immediately when there are at least two distinct usable candidate criteria, at least 50% usable relevant job excerpts and a resume of at least six words, in addition to existing API input limits. Review is optional. Company/process/benefits context is excluded; unresolved candidate content reduces the overall estimate rather than cancelling every result.

Category weights remain 40/25/15/10/10. Required/preferred weights are 1/0.25; strong/partial/transferable/missing/uncertain credit is 1/0.5/0.25/0/0. Missing and uncertain criteria remain in the denominator. Applicable category averages are combined without intermediate rounding, multiplied by usable coverage and rounded once. Empty categories show Not applicable. The arithmetic is reproducible for the same validated criteria, but AI judgments can vary. This is not an ATS result or hiring probability.

One bounded AI request extracts requirements from job content, compares resume evidence and proposes writing. Deterministic local checks replace the sequential AI review; they are not independent AI verification. The working plain-chat gateway and mandatory local response validation are preserved. Source quotations and source IDs are checked; scope-aware negation and single-character technical skills remain protected. Semantic equivalents can receive full credit; related transferable experience receives limited credit. Known unrelated claims, credentials and specific technologies need actual support.

Locally checked bullet suggestions may use legitimate synonyms and sentence changes while preserving facts, metrics and ownership. Unsupported AI wording is rejected; clearly labelled conservative alternatives may be generated independently from the original. Cover-letter factual sentences receive local checks individually. Supported content is retained when another statement fails. Neutral opening/closing language is supplied separately; factual body text retains source references. There is no perfect automated factual guarantee, and all writing remains a user-reviewable draft.

## Privacy and uploads

Inputs, results, coverage confirmation and drafts live only in a React provider for the mounted application. They survive route changes for editing but are **never written to sessionStorage, localStorage, cookies, URLs or a database** by this workflow. Reload/close resets the active session; thirty idle minutes or Clear session clears application state. Legacy `mmr:session:v1` and `mmr:analysis` browser-storage keys are deleted on mounting without reading their contents. Browser storage denial does not block the workflow. Clearing state is not cryptographic memory erasure; browser history, extensions and operating-system memory are outside this guarantee.

Users acknowledge processing before uploading or analysis. Both texts are sent to the gateway for analysis. PDF, PNG, JPEG and WEBP uploads are sent for AI transcription. DOCX is extracted locally in a worker with a ten-second deadline; `.doc` is unsupported. Check names, numbers, negations and unreadable sections after transcription. Remove unnecessary contact/sensitive details before submission. Submitted content may appear in provider activity logs. **Provider and hosting retention, training use and deletion terms have not been verified.** Do not submit confidential data until those terms are established. Clear session cannot delete provider copies.

Existing protections remain: 3 MiB upload limit, extension/MIME/kind/base64/signature validation, 20–30,000 trimmed characters per input, streamed 4.5 MiB request-body limit and ten-second body-read deadline. Signatures are superficial validation, not a malware guarantee. DOCX worker termination is a time limit, not an explicit decompressed-memory budget. There is no intentional application server document persistence. Application diagnostics omit raw errors, messages, stacks, prompts, outputs and credentials; analysis failures log only a random request ID, operation, elapsed time and allowlisted error code. Infrastructure logs require a separate review.

## Production access and costs: off by default

Production AI remains off unless `AI_PRODUCTION_ENABLED=true` and `AI_PROTECTION_MODE=portfolio-demo` are deliberately configured on the server with the existing managed `LOVABLE_API_KEY`. Demo mode requires neither Redis nor a perimeter marker or spending-limit attestation. The optional older [trusted-perimeter mode](docs/production-ai.md) retains its original requirements.

The existing in-memory budget permits two concurrent upstream operations, ten attempts per ten minutes and sixty per day **per instance**; each analysis stage consumes an attempt. Restarts reset counters and replicas multiply them. This is a limited personal demonstration mode, not durable/global usage protection or a financial spending cap. Monitor usage, consider any genuinely enforced finite Lovable AI allowance with auto-top-up disabled if available, and use the server kill switch as needed. No such platform setting is claimed to be active.

Retries are disabled; one analysis call has the existing 45-second deadline and an 8,192-token output cap. Extraction has a 30-second deadline. Follow [Final portfolio-demo release](docs/portfolio-demo-release.md) for the exact settings and live-test steps. The stronger Redis implementation remains on its separate fallback branch and is not part of this release.

See [final model release](docs/model-release.md) for the verified model selection, compact output and exact server settings. The previous [single-request correction](docs/single-request-analysis.md) documents the removal of sequential reviews.

## Verification and live testing

Unit/integration fixtures cover missing coverage, negation, C/R, reproducible scores, positive paraphrasing, invented facts, ownership, source attribution, rejection paths, request/upload limits, quotas and storage deletion. Browser tests cover a complete mocked result journey, score confirmation/withholding, editing across routes, refresh/idle/clear behavior, storage denial, legacy deletion, DOCX extraction and oversized requests. All resumes and provider responses in ordinary tests are synthetic or mocked.

Live tests are separate and opt-in:

```sh
npm run test:live
```

This requires a securely injected server credential. If absent, the test is explicitly skipped/unrun. The synthetic smoke test makes at most one upstream attempt, has no retries, a shared 45-second deadline and an 8,192-output-token cap. Errors are sanitized before the test runner can inspect them. It checks structured analysis, coverage and supported writing for a small synthetic pair. It is not a hallucination benchmark, provider-retention verification or remote-upload compatibility test. Do not claim live compatibility until it executes successfully. The built-worker smoke check renders the home page, verifies both production AI endpoints default off, reject untrusted requests, and allow trusted-perimeter requests to a mocked upstream, and checks oversized-body rejection. It invokes the built fetch handler under Node; it is not a deployment. `vite preview` currently expects a nonexistent `dist/server/server.js` for this Nitro/Cloudflare output; use the smoke check for internal validation. A supported Cloudflare emulator preview and real PDF/image extraction remain separate release checks.

## Dependencies and repository preservation

The security improvements from the checkpoint are retained: public npm resolution with integrity verification, Zod 4.6.7, Vite 8.3.8, Playwright and patched transitive dependencies/overrides. Zod's major upgrade, Vite/Rolldown platform bindings, Mammoth's source browser mappings and XML-parser override need compatibility checks when parents change. Nitro remains an existing beta dependency. The last audit reported one Moderate minimatch and one Low Babel finding in tooling; CI gates High/Critical advisories. Local build/browser tests do not prove Cloudflare deployment compatibility.

Checkpoint `906453e` on `review/matchmyresume-audit-checkpoint` preserves the previous 32-file implementation. Its self-contained bundle is `/workspace/checkpoints/matchmagic-io-audit-checkpoint.bundle`; a separate bare-repository restore and identical-tree/integrity checks verified recovery before corrections began. The bundle contains the checkpoint, not subsequent uncommitted corrections. Copy it outside the cloud environment if an off-machine backup is required.

This project is connected to [Lovable](https://lovable.dev/projects/8b21896e-06d5-4104-af18-93a81922b2e0). Follow `AGENTS.md`; do not rewrite published history. Release preparation may push the review branch and open a PR. Merge and publication require separate explicit approval.
