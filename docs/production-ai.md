# Production AI enablement

For the current free-plan portfolio release, use the [sample-first configuration](portfolio-release.md). None of the external controls below is asserted to be configured. Live production endpoints remain disabled. A managed key alone does not enable them.

AI remains off by default. This change makes the two existing server functions conditionally enableable; it does not configure a perimeter, spending limit, hosting secret or public deployment.

## Reuse the existing integration

Keep Lovable's server-side `LOVABLE_API_KEY`, the `Lovable-API-Key` authentication header, `https://ai.gateway.lovable.dev/v1`, and the existing default `google/gemini-3.6-flash`. Server-only `LOVABLE_AI_MODEL` can override both endpoints with an exact verified gateway API model ID; do not infer it from a dashboard display name. Do not move the key into browser code, a `VITE_` variable, Git, logs, URLs or chat. Codex and Lovable are separate runtimes: a binding in one does not establish a binding in the other.

Strict `response_format: json_schema` is still unverified against the live gateway. `supportsStructuredOutputs: true` is a client capability declaration, not negotiation. Do not add a silent fallback that bypasses Zod, source checks or writing review. Diagnose a rejected format with sanitized stage/status information and test a provider-supported JSON fallback in a separate change if necessary.

## Required controls before opting in

Use an existing managed gateway/perimeter where possible. It must enforce access/bot controls, durable request/concurrency quotas across replicas, and a global usage ceiling appropriate for three upstream calls per analysis. Enforce a hard provider spending cap or finite prepaid allowance without automatic replenishment. A billing alert or this application's process-local counter is insufficient.

The perimeter must protect both server-function endpoints, strip client-supplied `x-matchmyresume-perimeter`, and inject that header **only after** its access and quota checks. Its value must match the application's server-side `AI_PERIMETER_SECRET`. Direct access through the original Lovable hostname will then fail without the marker. Never place the marker in HTML, JavaScript, a browser request hook or a query parameter. Redact it from perimeter/access logs. Use TLS and rotate the secret after suspected disclosure.

No application accounts, subscriptions or new database are introduced. If existing Lovable hosting cannot supply a protected server-to-server marker, use a compatible managed proxy you control or keep AI disabled. A custom domain alone does not protect the original hostname. Native publishing visibility alone does not satisfy this code's marker requirement unless the trusted hosting layer can inject it after checking access.

## Server settings

Configure these only after verifying the external controls:

| Setting                                | Purpose                                                                                                        |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `LOVABLE_API_KEY`                      | Existing gateway credential, stored securely                                                                   |
| `AI_PRODUCTION_ENABLED=true`           | Explicit operator opt-in; omission keeps production disabled                                                   |
| `AI_PROTECTION_MODE=trusted-perimeter` | Select the supported server-to-server boundary                                                                 |
| `AI_SPENDING_LIMIT_CONFIRMED=true`     | Operator attestation that a genuine provider spending limit is active                                          |
| `AI_PERIMETER_SECRET`                  | Securely stored perimeter credential: 43–128 base64url/hex characters, generated from at least 32 random bytes |

The two flags are attestations, not automatic verification of third-party settings. Code checks configuration, secret format and a constant-time marker comparison on every production request. It cannot inspect your WAF rules or billing account. Do not set the attestations before those settings are established. No values are activated or committed by this implementation.

The same checks apply to a compiled production build even if someone changes `NODE_ENV`. Requests without the correct marker receive safe `AI_ACCESS_DENIED` responses without contacting the provider. No credential or marker is forwarded to the AI gateway except its own `Lovable-API-Key`. Existing input limits, CSRF, deadlines, output caps and per-instance budgets remain as defense in depth. Disabling `AI_PRODUCTION_ENABLED` is the immediate kill switch. Changing a build-time environment value alone may require redeployment depending on the host; verify runtime binding behavior.

## Bounded live verification

Activate the existing secure gateway binding in the testing runtime, and allow HTTPS egress to `ai.gateway.lovable.dev`. Never paste key values into chat. Then run:

```sh
npm run test:live
```

The test uses only the synthetic fixture, three sequential attempts maximum, no retries, a shared 45-second deadline, and at most 2,500 output tokens per stage. It checks extraction coverage, score arithmetic, exact source references, useful rewriting, and supported cover-letter text. Errors report only the stage and safe category. Without secure credentials it is explicitly skipped, not passed.

This is an SDK/workflow smoke test, not a hosted endpoint or OCR test. On a protected preview, also verify correct secret injection, direct-origin denial, quota exhaustion, a small synthetic upload, and a complete browser journey. Use mocked provider 402/429/timeout/malformed responses for failure checks; do not exhaust paid credit to simulate an error.

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm run test:production
npm run test:e2e
```

Built-worker tests use synthetic credentials and a mocked 429 upstream. They verify default-off behavior, direct-origin denial, successful perimeter authorization, safe failures, and body limits without paid calls. They do not prove that external controls are configured. The known `vite preview` output-path mismatch remains; the local built-worker harness is not a Cloudflare deployment.

## Lovable release procedure

1. Review the corrections branch and its checks. The original checkpoint is preserved separately.
2. Confirm the connected GitHub branch in Lovable; the original repository documentation names `main`. A review-branch push must not be assumed to update the connected editor or live site.
3. Verify secure production bindings, effective perimeter rules, hard spending limits and provider retention/training terms.
4. After explicit approval, merge/push the reviewed code to the connected branch. Confirm synchronization and test the protected Lovable preview.
5. After separate publication approval, use Lovable's publish/update workflow and verify the published revision. Confirm whether auto-publishing is enabled before changing the connected branch.
6. Monitor only aggregate request IDs, durations, statuses and costs; retain no raw resumes in application diagnostics. If checks fail, disable production AI or roll back the publication through the platform.

Git synchronization is not proof of publication. Current platform settings, model support and retention guarantees must be checked in the actual Lovable project. Uploaded resumes reach external providers; clearing application memory cannot delete their copies. No automated factual review guarantees accuracy.
