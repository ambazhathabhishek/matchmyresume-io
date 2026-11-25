# Live analysis with a shared usage budget

This fix supports both live user documents and the optional labelled synthetic sample.
It does not redesign the UI, change scoring/prompts, deploy services or activate secrets.
The previous sample-only release required a perimeter and spending attestation even when
neither existed. The new `shared-budget` mode replaces that requirement with actual
atomic quota reservations before each paid upstream call. The optional legacy
`trusted-perimeter` mode is unchanged.

## Smallest shared infrastructure

Use one dedicated Upstash Redis database with its HTTPS REST API and a server-side
read/write token. No application database schema, accounts, subscriptions, Redis client
library or new AI provider is required. The existing server `fetch` API calls Redis.
Cloudflare's eventual-consistency KV and a process-local counter are insufficient for
atomic cross-instance limits. A Durable Object would also work but requires host binding
and deployment support that has not been established for this Lovable project.

A paid **Lovable** workspace spending-limit feature is not required for this mode.
Upstash is a separate service; check its current free-tier availability, pricing and
limits. Do not assume it is free or has a billing cap. Verify Lua EVAL/write permissions,
Redis TIME support and persistence. Disable eviction and do not flush/delete the budget
keys. Reuse the same database for every replica, preview and original/custom hostname
that shares this application's budget. Use an independent test database only for tests
that do not contact the real AI provider.

## Required manual configuration

Create the dedicated counter and bind these in the Lovable **server** runtime:

| Setting | Value |
| --- | --- |
| `LOVABLE_API_KEY` | Reuse the existing managed gateway binding; do not copy it into chat or Git |
| `AI_PRODUCTION_ENABLED` | `true` after counter/preview verification; unset or `false` is the kill switch |
| `AI_PROTECTION_MODE` | `shared-budget` |
| `AI_BUDGET_REST_URL` | The database's exact HTTPS `*.upstash.io` origin |
| `AI_BUDGET_REST_TOKEN` | Its securely bound read/write REST token, never a `VITE_` variable |
| `LOVABLE_AI_MODEL` | Optional exact gateway API ID, verified against Lovable configuration |

Leave `AI_SPENDING_LIMIT_CONFIRMED` and `AI_PERIMETER_SECRET` unset in this mode.
Do not assert that a perimeter, provider spending cap or durable quota has already
been configured merely because this code exists. Confirm Lovable can supply custom
server settings and reach the Redis REST origin. Rebuild/restart if its bindings are
build-time. The managed key and existing `Lovable-API-Key` gateway authentication remain
server-side. No quota or perimeter credential is placed in browser code or headers.

## Enforced behavior and limits

- Global, atomic maximum: **60 accepted upstream attempts per rolling 24 hours**,
  **10 per rolling ten minutes**, **two active upstream calls** across all replicas
  using this counter. Each of the three analysis stages consumes one attempt; each
  PDF/image transcription consumes one. Twenty complete analyses/day is the maximum
  only when no attempts are spent on extraction, failures or interrupted analyses.
- Lua EVAL uses Redis's clock and reserves a call before sending content to Lovable.
  Limits are fixed server code, not client flags. Successful, failed and ambiguous
  reservations are not refunded. Short-lived concurrency leases expire after 90 seconds
  if a process dies; normal cleanup releases only the lease.
- Missing configuration, bad credentials, timeout, malformed response or an unavailable
  store denies the provider call. There is no in-memory-only fallback in production
  shared-budget mode. Existing local limits remain a secondary safeguard.
- Quota metadata contains random call IDs and timestamps, not names, resumes, jobs,
  IP addresses or browser identifiers. Attempt metadata is pruned after 24 hours; keys
  expire after inactivity. Each REST operation has a three-second deadline.
- Existing input/upload/body limits, gateway deadlines, disabled retries, output caps,
  safe error messages, evidence validation and writing guardrails remain intact.

This is a bounded public demo, not per-user fairness or a hard currency spending cap.
A visitor or bot can exhaust the shared allowance; the app then denies further paid
calls while the sample keeps working. Floods can still consume hosting and Redis
requests. Redis loss/eviction/manual reset resets historical quota; host/provider
timeouts do not prove upstream work stopped. Model pricing and input sizes determine
cost within the call cap. Monitor actual aggregate credits and counter health, and
turn off the kill switch if needed. No raw document logging is added. Existing
external-processing/possible-provider-activity-log disclosures remain visible.

## Testing and activation

1. Review this fix branch; do not merge/publish without owner approval. Configure a
   private, access-restricted hosted preview if the host supports one. The sample
   remains available independently of any key or counter.
2. Verify the counter settings in that server runtime and use only synthetic documents.
   Run `npm run test:live` in a trusted operator-controlled runtime using the existing
   secure gateway binding. With `AI_PROTECTION_MODE=shared-budget`, this bounded test
   also reserves shared quota. It makes at most three AI attempts, no retries, has a
   shared 45-second deadline and caps output at 2,500 tokens per stage. Do not copy
   secrets into chat or commit them to run it.
3. Confirm the actual API model ID. The prior published dashboard's “Gemini 3.8 Flash”
   label and two successful requests do not establish the API ID or revised structured
   output compatibility. The default request ID remains `google/gemini-3.6-flash`
   unless the verified server override is set. Never silently bypass schema validation.
4. On the private preview, check full analysis, source evidence, reviewed score,
   grounded rewriting/cover letter, a small synthetic file and retained inputs on
   failure. Verify counter growth on each stage and no gateway call when quota is
   exhausted or Redis is unavailable. Simulate failure responses without spending AI
   credits to force them. Do not reset a counter shared with real paid traffic.
5. After approval, merge and verify Lovable synchronization/preview, then obtain
   publication approval separately. Confirm auto-publication settings before merging.

Local checks: `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`,
`npm run test:production`, `npm run test:e2e`. Built-worker tests mock both remote
services and verify the compiled public request path, quota-before-provider ordering,
exhaustion, store failure, configuration failure, and legacy protection mode.

`npm run test:quota` runs the actual Lua against an isolated local Redis Unix socket
with persistence and TCP disabled. Supply installed `redis-server`/`redis-cli` binaries
on PATH or via `REDIS_SERVER_PATH`/`REDIS_CLI_PATH`. It tests concurrent reservations,
shared client state, rolling/daily caps and expiry. It is not an Upstash deployment test.

Codex currently has neither a managed Lovable key nor Redis credentials, and no verified
protected hosted-preview access. The actual Lovable/Upstash integration and real file
transcription are **unrun**, not passed. The existing live test explicitly skips without
a secure key. External bindings and a successful private live test are activation
requirements; this review branch does not claim the live site is already restored.
