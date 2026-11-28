# Final model and compact-output release

Based on synchronized main `b51e5c9`. This revision changes analysis transport only;
the approved interface, sample, alignment-v3 arithmetic, coverage threshold, memory-only
sessions, disclosures, input/upload/request limits and portfolio-demo gate remain.

## Verified model choice — 28 November 2026

Sources actually retrieved over HTTPS:

- [Lovable's public model catalog](https://ai.gateway.lovable.dev/v1/models): HTTP 200,
  no credential required. Exact API IDs, availability, token limits and prices below
  come from that catalog, not dashboard labels or guessed identifiers.
- [Supported chat models](https://docs.lovable.dev/features/ai-chat): explicitly says
  ChatGPT Latest does not reason before answering, while its underlying model and price
  can change. It describes Flash Lite as a lightweight, high-volume option but does
  not establish a non-reasoning configuration for it.
- [Deprecated models](https://docs.lovable.dev/features/ai-deprecated-models): Gemini
  2.5 Flash Lite retired on 20 October 2026 and routes to Gemini 3.1 Flash Lite.

| Gateway ID                     | Catalog output maximum | Credits / million input / output text tokens | Choice                                                                |
| ------------------------------ | ---------------------: | -------------------------------------------: | --------------------------------------------------------------------- |
| `openai/chat-latest`           |                 16,384 |                                     20 / 120 | Selected: explicitly non-reasoning, text/image input                  |
| `google/gemini-3.1-flash-lite` |                 65,000 |                                        1 / 6 | Lower-cost lightweight option; non-reasoning behavior not verified    |
| `openai/gpt-6-luna`            |                128,000 |                0.4 / 2 at normal input sizes | Lowest-cost listed OpenAI option; non-reasoning behavior not verified |

All three were active/non-deprecated and listed `chat-completions`. This is registry
and documentation verification, **not a successful inference or workspace access test**.
No new provider account, billing integration or credential is introduced: OpenAI is
accessed through the existing Lovable gateway and `LOVABLE_API_KEY`. The selection
prioritizes the explicit non-reasoning requirement over the lowest token price.
It is not a fixed model version or a latency guarantee. No priority tier is requested.

## Minimal correction

Analysis defaults to `openai/chat-latest`. Its **8,192-output-token** ceiling is below
the catalog's 16,384 limit. One request, provider-default temperature (parameter omitted), no retries, unchanged
45-second deadline. No hidden review/reasoning stage is requested. Truncated outputs
are still rejected safely; increasing capacity is not permission to accept partial JSON.

The shorter prompt requests 3–5 meaningful source-grounded rewrites where supported,
and two brief cover-letter body paragraphs. The compact JSON uses typed positional
rows for requirements, matches, rewrites and paragraphs. It returns source IDs rather
than quotations, original text, verbose explanations or review fields. Local expansion
restores the existing internal result format; scoring, skills gaps, keyword suggestions,
source quotations and factual checks remain local. Unlisted job units remain uncertain,
not silently excluded. Broken references, conflicting context, excessive counts and
unsupported writing remain rejected or omitted. Safeguards cannot guarantee accuracy.

PDF/image transcription explicitly retains its existing Gemini default and request
format, 8,000-token cap and 30-second deadline; DOCX stays local. Changing the analysis
model must not route PDFs to a text/image-only model. `LOVABLE_AI_MODEL` remains the
legacy shared override; the analysis-specific `AI_ANALYSIS_MODEL` takes precedence
only for analysis, preserving any existing transcription configuration. The custom
setting uses the `AI_` prefix because Lovable reserves `LOVABLE_` for internal secrets.

## Exact review and release steps

1. Review and merge this branch's pull request into `main` **only with owner approval**.
   Check any auto-publication setting first. Git synchronization is not a publication
   instruction. Wait for Lovable to show the merged revision; do not rebuild the UI.
2. In Lovable's **server** secrets/settings, set
   `AI_ANALYSIS_MODEL=openai/chat-latest`. This is a model name, not a credential;
   it ensures an older `LOVABLE_AI_MODEL` setting cannot silently keep analysis on Gemini.
   Reuse `LOVABLE_API_KEY`, `AI_PRODUCTION_ENABLED=true` and
   `AI_PROTECTION_MODE=portfolio-demo`. Keep the legacy `LOVABLE_AI_MODEL`, if present,
   unchanged for uploads. Never put any credential in chat, source or `VITE_` variables.
3. Open the unpublished preview. Use the synthetic resume/job pair in
   `portfolio-demo-release.md`, acknowledge the disclosure, and click Analyse alignment
   **once**. Confirm a numerical score, applicable category bars, gaps/keyword guidance,
   supported original/suggested bullets and a concise letter. A small resume cannot
   support a promise of 3–5 rewrites; use a synthetic resume with five detailed factual
   bullets for that check. Test the optional sample and Edit inputs.
4. In **More → AI**, verify the analysis request actually used `openai/chat-latest`,
   completed once without retries, and inspect elapsed time, output use and credits.
   Review only synthetic activity. If a secure runtime has the managed key, run
   `npm run test:live` once instead; it is bounded to one call and skips without a key.
5. Test one small synthetic PDF/image if needed to verify the unchanged transcription
   route; it consumes a separate request. Never upload a real personal resume for testing.
6. Publish/Update in Lovable **only after separate approval and successful preview
   verification**. Check the published page, sample and one deliberately bounded live
   interaction. If the live check fails, do not claim release verification or keep retrying.

## Limits that remain

No secure live credential was available in Codex, so inference, workspace model access,
hosted elapsed time and provider-side PDF processing remain unverified. Automated tests
use synthetic data and mocked upstream responses. Realistic-length inputs and 60 compact
criteria are covered locally; their JSON size is not a measurement of provider tokens.
The managed-host wall-time cutoff is still unavailable here; it was not guessed or
increased. ChatGPT Latest is a floating alias and costs more than Flash Lite.
In-memory usage budgets remain per-instance, not durable/global spending caps.
External processing/provider activity logs and retention uncertainty remain disclosed.
No new external service or separate paid-provider integration is required.

## Checks executed for this revision

- `npm run typecheck`: passed.
- `npm run lint`: no errors; six existing React Refresh warnings.
- `npm test`: 63 passed, one opt-in live test skipped.
- `npm run build`: passed.
- `npm run test:production`: built-worker checks passed with mocked gateway responses.
- `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium npm run test:e2e`:
  20 passed, including uploads, memory-only sessions, sample, dark layouts and animation.
- `npm run test:live`: explicitly skipped without a secure credential; no paid inference run.
