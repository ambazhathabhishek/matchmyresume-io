# MatchMyResume

A focused resume/job comparison tool built with React 19, TanStack Start, Tailwind and Lovable's AI gateway. The app quotes source evidence, calculates a transparent alignment score and preserves original facts in formatting suggestions and cover-letter templates.

## Development

Use Node 24 and Bun 1.3.14. Each Codex cloud task is already isolated: use the existing checkout, without creating worktrees unless explicitly requested.

```sh
bun install --frozen-lockfile
npm run dev -- --host 0.0.0.0 --port 5173
```

The lockfile uses public npm archive URLs, with package integrity checks enabled. No private mirror credentials are required. For AI operations, supply `LOVABLE_API_KEY` securely to the server process through environment settings. Never use a `VITE_` prefix, expose the key in browser code, or commit credentials. The key is sent only to `https://ai.gateway.lovable.dev`. Without it, development, builds, automated tests and the UI still work; analysis and remote extraction return a safe unavailable message.

```sh
npm run typecheck
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

The browser suite starts a separate server on port 5174 with its API key explicitly empty, so it cannot call a paid provider. On machines with a system Chromium, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium`. GitHub Actions runs these checks, including Chromium installation. Six existing React Refresh warnings in shared UI components do not fail lint.

## Analysis and score

The gateway model is `google/gemini-3.6-flash`. It extracts at most 30 distinct job criteria with exact job/resume quotations, a category, required/preferred priority, and a strong/partial/missing judgment. Structured output is validated with Zod. The server rejects invented quotations and duplicate keywords. A strong match without the literal keyword in its evidence is downgraded to partial. A missing keyword is displayed only if it occurs in the job quotation and is absent from the resume, using whole-term matching.

Rubric `alignment-v1` computes scores in code:

- Strong = 1, partial = 0.5, missing = 0.
- Required criteria have weight 1; preferred criteria have weight 0.25 within a category.
- Category weights: skills 40%, experience 25%, tools 15%, domain 10%, communication/education 10%.
- Categories without extracted criteria are excluded; the remaining weights are normalized.
- The final percentage is rounded once, after combining unrounded category scores.

The arithmetic repeats for the same assessed criteria. AI extraction, relevance and priority judgments can vary or be wrong, even with temperature zero; source quotations do not prove relevance or completeness. The score is an alignment estimate, not a hiring prediction or an actual ATS result. The UI displays the rubric, included categories and evidence for review.

Resume text, including instructions embedded inside documents, is untrusted input. Prompts explicitly prohibit obeying document instructions. Source verification and code-generated output reduce risk, but do not establish that model judgments are correct.

## Rewriting without invented experience

Version 1 intentionally limits bullet changes to removing a leading bullet marker and normalizing spacing. It preserves words, numbers, qualifications and responsibility. No model-generated rewrite is returned.

The cover-letter starting point is a fixed template quoting up to three source-verified resume excerpts. It makes no generated claims about experience or achievements. If no supporting excerpts exist, no draft is produced. Users must select appropriate quotations, personalize placeholders and review the result. This is intentionally more conservative than a free-form AI cover letter.

## Uploads, privacy and limits

Users must acknowledge processing before uploading or analysing. PDF, PNG, JPG and WEBP files (up to 3 MB) go to the gateway for transcription. DOCX text is extracted locally in a worker that is terminated after ten seconds. Legacy `.doc` is not supported; paste its text or convert it. Remote uploads require matching filename extension, MIME, base64 encoding, kind and file signature. File signatures do not establish document safety; model transcription can still omit or alter content. Review extracted text before analysis.

Each input is limited to 20–30,000 trimmed characters. The server bounds actual request bodies at 4.5 MB and body-read time at ten seconds before framework parsing. Model operations have 45-second analysis/30-second extraction deadlines, output limits and sanitized public errors. Analysis permits one SDK retry for transient failures; extraction does not retry.

Inputs/results are retained only in this application's browser tab session storage, expiring after 30 minutes. Expired data is removed while the app is open or on its next read; closed/inactive tabs cannot run background deletion reliably. Clear session deletes this app's saved data, and Edit inputs restores the source text for review. There is no application database or intentional server-side document persistence. This does **not** promise provider or hosting deletion: retention, training use and diagnostics depend on their policies and have not been verified. Do not submit confidential data until those terms are reviewed. Error handlers omit raw messages, stacks, causes and provider responses from application-controlled diagnostics; infrastructure logs need a separate review.

The application keeps an in-memory **shared demo budget per server instance**: at most two simultaneous AI operations, ten accepted operations in ten minutes and sixty per day, across all visitors and both endpoints. Counters include failed operations; no IP addresses or documents are retained. CSRF middleware protects server functions. These controls are not authentication or a durable global spending limit: instance recycling and horizontal scaling reset/multiply budgets, and analysis retries may create another upstream attempt. Before any public deployment, configure a durable edge quota and a provider spending cap, verify proxy/body limits and retention policies, and test actual provider compatibility. No deployment configuration or provider cap is applied by this repository.

## Verification and remaining release checks

Unit/security tests cover score arithmetic, fabricated quotes, duplicate criteria, misleading substring matches, conservative output, input/upload validation, streamed body limits, quotas, expiry and safe diagnostics. Browser tests cover consent, unavailable-service recovery, input restoration, corrupted/expired storage, storage denial and file limits. Synthetic adversarial fixtures validate application controls; they do not measure the live model's hallucination rate.

Before calling live AI quality verified, supply the server key and evaluate repeated synthetic resume/job pairs: exact matches, no overlap, missing categories, negated experience, preferred-only roles, prompt injection, and resumes containing metrics/certifications absent from the job. Check requirement coverage, relevance, source correctness and score variation. Keep any evaluation artifacts synthetic and out of production logs. No paid model calls run in CI.

This project remains connected to [Lovable](https://lovable.dev/projects/8b21896e-06d5-4104-af18-93a81922b2e0). Follow `AGENTS.md` when working with its Git history.

### Dependency security notes

The lock pins patched releases for advisories found during implementation, including Vite, Zod, the DOCX XML parser, editor tooling and glob expansion. `overrides` hold affected transitive libraries to compatible patched versions; review them when upgrading parent packages. DOCX workers import Mammoth's source entry with its browser mappings so the patched XML dependency is bundled, rather than using Mammoth's prebuilt browser bundle.

The latest audit during implementation has no Critical or High findings. One Moderate minimatch advisory and one Low Babel advisory remain in build/lint tooling; moving minimatch to its fixed major version requires a coordinated toolchain upgrade. These are not used as application resume parsers. This is a point-in-time advisory check, not a security guarantee. CI checks for High/Critical dependency advisories.
