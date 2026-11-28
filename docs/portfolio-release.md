# Sample-only deployment option

This preserves the earlier sample-only configuration. For the final release with live analysis and the optional sample, follow [portfolio-demo release](portfolio-demo-release.md). Its explicit server opt-in replaces the sample-only restriction without requiring external services.

## Selected configuration

Publish the portfolio UI with its explicit synthetic sample at `/results?sample=true`.
No AI credential, provider calls, consent or spending control is needed for that sample.
The sample uses fictional source documents and the existing deterministic scoring and
writing validation pipeline. It is an illustration, not a live model response or an
assessment of a visitor's inputs. Its provisional score appears immediately when coverage is sufficient; detailed review is optional.
The sample never replaces a failed live response and never overwrites the active session.

Keep production live AI **disabled**: leave `AI_PRODUCTION_ENABLED`, `AI_PROTECTION_MODE`,
`AI_SPENDING_LIMIT_CONFIRMED` and `AI_PERIMETER_SECRET` unset. Keep the existing
Lovable-managed `LOVABLE_API_KEY` server-side; it is not needed by the public sample.
Do not put credentials in a `VITE_` variable, browser code, Git or chat.
The form and local DOCX extraction remain available; gateway analysis and PDF/image
transcription return a safe unavailable response unless the existing live-access policy
is satisfied. The sample link remains available independently.

This is a functional sample-first portfolio release, **not unrestricted public AI**.
It does not claim a trusted perimeter, durable quota or spending limit is configured.
Lovable's paid-plan workspace spending settings are unavailable on the operator's
current plan. Process-local counters do not substitute for durable spending controls.

## Integration and model

Reuse `https://ai.gateway.lovable.dev/v1/chat/completions`, the server-side
`Lovable-API-Key` header and the existing SDK integration. Both analysis and extraction
now accept the server-only `LOVABLE_AI_MODEL` setting. If omitted, the existing request
model remains `google/gemini-3.8-flash`. Set an override only to an exact model ID
verified in Lovable's gateway configuration or actual response; a dashboard display
name is not an API ID. Invalid identifiers fail closed. Do not guess an ID for the
reported “Gemini 3.8 Flash” label or silently switch providers or models.

Analysis retains strict structured output, Zod validation, independent writing review,
source evidence checks, bounded output, no retries and the shared 45-second deadline.
No fallback bypasses those checks. Extraction retains its 30-second timeout and limits.
The per-instance budget remains two concurrent calls, ten attempts per ten minutes and
sixty attempts per day. An analysis can consume three attempts. Restarts and replicas
reset or multiply this budget; it does not bound workspace-wide cost.

## Live evidence and remaining checks

The operator reports two successful requests in the **previously published** Lovable
application, 0.10 credits total, an existing managed key and a dashboard label of
Gemini 3.8 Flash. These are operator-reported observations, not automated test results
for this revised branch. The revised three-stage workflow can have different costs.

Codex has no securely bound Lovable key or verified protected hosted-preview access.
The revised gateway/model/structured-output compatibility and real PDF/image
transcription are **unrun**, not passed. Mocked gateway and built-worker tests do not
prove live compatibility. No real resume or paid request is used by ordinary checks.

For a bounded live check, use a trusted operator-controlled runtime with the existing
managed secret binding and HTTPS access to the gateway. Do not copy the key into chat
or source. Verify the exact API model ID and bind `LOVABLE_AI_MODEL` if different, then
run `npm run test:live`. It makes at most three upstream attempts, no retries, with a
shared 45-second deadline and 2,500 output tokens per stage. Inspect only sanitized
results. A failure must not trigger automatic paid retries or a validation bypass.
The check covers extraction of job requirements, scoring arithmetic, evidence, rewriting
and cover-letter grounding; it does not cover file transcription or hosted access.

A private preview alone does not bypass the current production policy. Protected live
browser testing additionally requires an actual host/perimeter that strips client
markers, validates access/quotas and injects the existing trusted marker, plus verified
hard spending protection or a finite allowance without automatic replenishment. See
[production-ai.md](production-ai.md). If those controls cannot be established, keep
live endpoints disabled and release the sample. Do not set attestations merely to
make a test pass. The app does not provide or configure those external controls.

## Privacy

The UI discloses external AI processing, possible provider activity logs and unverified
retention/training terms before consent. Submitted content may be retained by gateway,
model and hosting services. Clear session cannot delete their copies. Remove contact
and confidential information before any live submission. Inputs/results remain in
application memory, with the existing refresh, clear and idle-expiry behavior.
The synthetic sample sends no documents to the gateway. Browser/hosting access logs
and existing external font requests are separate from this application behavior.

## Approval and publication

1. Review the pull request from `review/matchmyresume-product-corrections` into `main`
   and its CI. This preparation does not merge or publish it.
2. After explicit merge approval, merge normally. Do not rewrite published history.
   In Lovable verify its connected branch and auto-publication setting first; GitHub
   synchronization and publishing are separate operations.
3. Verify that Lovable synchronized the approved commit. In its preview, confirm
   the synthetic label, source documents, coverage checkbox, numeric score, categories,
   original/suggested bullets, cover letter, mobile layout and unchanged active inputs.
   Attempted public live analysis must fail safely, retaining inputs. A small synthetic
   DOCX should still extract locally. Do not submit real resumes for this check.
4. Obtain explicit publication approval, then use Lovable's Publish/Update workflow.
   Confirm the published revision and repeat the sample and default-denial checks.
5. If synchronization, rendering or denial fails, stop publication or restore the
   last approved Lovable revision. Leave production AI off. Monitor aggregate platform
   usage without recording raw resumes in application diagnostics.

No database, authentication, subscriptions, new provider or dependencies were added.
Public live analysis is a remaining optional capability, not a blocker for this labelled
sample-first release. Hosted build compatibility still needs the Lovable preview check.
