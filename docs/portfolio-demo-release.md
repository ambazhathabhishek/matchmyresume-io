# Final portfolio-demo release

Current model/output revision: see [Final model release](model-release.md). Set the
server-only `AI_ANALYSIS_MODEL=openai/chat-latest`; uploads retain their existing
Gemini configuration. This supersedes earlier analysis-model and token-cap details below.

For current live scoring and writing, see [Holistic restoration](holistic-restoration.md). The AI supplies the overall and category scores; the earlier deterministic scoring guidance is historical. Review is optional.

This mode is for roughly five or six occasional personal demonstrations using the
existing Lovable gateway and hosting. It deliberately uses the existing in-memory
request budget. No Redis, Upstash, database, account system, new provider or external
service is required. The synthetic sample remains an independent optional experience.

## Exact server configuration

Bind these in the Lovable server runtime for the approved revision:

| Setting                 | Value                                             |
| ----------------------- | ------------------------------------------------- |
| `AI_PRODUCTION_ENABLED` | `true`                                            |
| `AI_PROTECTION_MODE`    | `portfolio-demo`                                  |
| `LOVABLE_API_KEY`       | Reuse the existing Lovable-managed server binding |
| `LOVABLE_AI_MODEL`      | Optional exact, verified gateway API model ID     |

Do not prefix these with `VITE_` or place credentials in source, browser requests,
URLs or chat. No replacement API key is needed. Leave `AI_PERIMETER_SECRET` and
`AI_SPENDING_LIMIT_CONFIRMED` unset for this mode; no perimeter or verified spending
cap is claimed. Redis settings are not used or required on this release branch.
Production remains disabled unless both explicit settings match. Unsetting
`AI_PRODUCTION_ENABLED` or setting it to `false` is the kill switch. Confirm whether
Lovable applies server settings at runtime or requires a rebuild/restart.

## Deliberately limited protection

The existing budget is shared by both AI endpoints **within each server instance**:
two concurrent upstream calls, ten attempts per rolling ten minutes and sixty per
rolling 24 hours. Each of the three analysis stages consumes an attempt; PDF/image
transcription also consumes one. Failed calls count. Retries remain disabled.

These counters reset on instance restart and multiply across replicas. They are
**not durable, not a global quota and not a hard financial spending cap**. This mode
is for occasional supervised portfolio demonstrations, not unrestricted commercial
traffic. A public URL can be shared and other visitors can consume credits. Monitor
aggregate usage and switch AI off between demonstrations if appropriate. No platform
spending setting is asserted to be configured by this code.

As an additional safeguard, check Lovable's AI billing/usage controls for an existing
finite prepaid/included allowance that actually stops gateway requests at exhaustion.
Disable automatic top-ups if that setting is available. If the workspace offers an
enforceable AI spending cap, set it to the intended demonstration budget; a warning,
usage chart or Cloud hosting cap alone is not an AI hard cap. Workspace spending-limit
controls were reported unavailable on the current plan. The availability and behavior
of a finite allowance/auto-top-up setting have not been independently verified here.
These optional platform safeguards are not a requirement or attestation for demo mode;
no paid Lovable upgrade is required by the implementation.

Input/body/upload limits, timeouts, bounded AI outputs, safe errors, evidence checks,
writing rejection rules, consent, external-processing/provider-log disclosures and
memory-only session behavior are unchanged. No automated safeguard guarantees factual
accuracy. The UI and entrance animation retain their existing presentation.

## Bounded live verification through Lovable

The implementation still sends the existing server-side `Lovable-API-Key` header to
`https://ai.gateway.lovable.dev/v1`. Analysis uses one structured completion with local validation; extraction uses the same gateway and server-selected model. No keys or model
IDs were changed. The default API model remains `google/gemini-3.8-flash`; the reported
“Gemini 3.8 Flash” dashboard label is not proof of an API ID. If necessary, set
`LOVABLE_AI_MODEL` only to the exact ID verified in Lovable's request configuration.

Analysis now uses the original plain-chat gateway transport with an explicit JSON output
shape in the system instruction, followed by mandatory local Zod validation. It does
not depend on gateway support for strict `response_format: json_schema`. All evidence
and writing checks still run. No automatic repair or paid fallback retry is performed.
Sanitized failure logs contain only operation, random request ID, duration, stage,
allowlisted code and optional numeric HTTP status. They never contain provider error
messages, response bodies, generated content, source documents, credentials or headers.

Codex has no secure Lovable key binding or authenticated hosted-preview access.
The live test therefore skips explicitly. Earlier successful requests on the original
published app do not establish compatibility of this revised workflow. Real gateway,
model and PDF/image compatibility must not be reported as tested until verified.

1. After approval to merge (or in a preview explicitly connected to this review branch),
   confirm the revision in Lovable. Check auto-publication settings before merging;
   Git synchronization alone is not a Publish/Update instruction.
2. Set the two demo flags in the server settings and confirm the managed key binding.
   Prefer a private preview if the project supports one; do not publish just to test.
3. Paste only this synthetic resume:

   ```text
   Helped with testing the API.
   Used Java in software development.
   ```

   And this synthetic job description:

   ```text
   Java software experience is required.
   API testing experience is preferred.
   ```

4. Acknowledge the processing disclosure and click Analyse alignment once. This is at
   most one gateway call, no retries, with the existing 45-second deadline and at most 8,192
   output tokens. Do not repeatedly retry a failure. Review all source units,
   optionally review coverage, inspect the provisional score, original/suggested bullets, supported
   cover-letter paragraphs and their evidence. Safe suggestions can be withheld;
   this must not be silently bypassed to make the demo look successful.
5. Confirm Edit inputs preserves text, Clear session removes it, and the labelled
   sample remains available separately. Real PDF/image transcription is a separate,
   optional paid test; use a tiny synthetic file if verifying it. DOCX extracts locally.
6. If a terminal is available in a trusted runtime with the secure managed key binding,
   `npm run test:live` performs a stricter bounded check on the same fixture: at most
   one call, no retries, 45 seconds and 8,192 output tokens. It checks
   coverage, scoring arithmetic, evidence and useful grounded writing. Missing key
   means SKIP, never PASS. Do not copy the key into chat or a committed environment file.
7. Check provider activity and actual aggregate cost without adding raw-document logs.
   If the test fails, leave publication pending and use the safe error/stage reported;
   do not disable validation or change model IDs by guessing.

## Merge, synchronize and publish — only after approval

1. Review the PR from `review/portfolio-demo-release` into `main` and its checks.
   Do not merge `fix/live-analysis-shared-budget` for this release.
2. After explicit merge approval, merge normally. Confirm the new main SHA is present
   in Lovable's editor/preview and the two server flags are applied to that runtime.
3. Complete the bounded preview test above and confirm desktop/mobile rendering.
4. Obtain publication approval separately, then use Lovable's Publish/Update workflow.
   Verify the published revision, live analysis and optional sample. A GitHub push does
   not itself prove the published site was updated.
5. Monitor demonstrations; use the server kill switch if needed. If the revision is
   broken, restore the last approved Lovable publication rather than rewriting history.

The Upstash implementation is preserved separately on `fix/live-analysis-shared-budget`
at `dae455c27745cf6b1470a72ba56c83fdeeadd139` for potential future use. This release
branch is based on main and does not include its code, dependencies or quota service.
