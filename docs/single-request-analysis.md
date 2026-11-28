# Single-request analysis timeout correction

Based on synchronized main `b87cc17`. The previous extraction, draft and independent
AI review ran sequentially under one shared 45-second abort signal. Those three
network/model waits and repeated document/review output could exhaust that deadline.
There is now **one** plain-chat Lovable gateway completion containing requirements,
evidence matches, bullet suggestions and cover-letter body paragraphs. Local Zod,
source, negation, credential, named-technology, numeric and ownership checks remain.
The existing deterministic alignment-v3 calculations and coverage threshold are
unchanged. Ordinary paraphrasing is allowed; independent AI review is no longer
performed. Local safeguards reduce risk and cannot prove all semantic claims true.

The prompt asks for concise explanations, up to three rewrites and two body
paragraphs, without echoed quotations or review verdicts. The existing 6,000-token
output ceiling, 45-second application deadline, no retries, input/upload limits,
portfolio-demo gate and per-process usage limits are unchanged. One pasted-text
analysis consumes one request-budget attempt instead of three. PDF/image extraction
is still a separate bounded request; DOCX extraction remains local. No key, model,
transport, UI, session storage or production-enablement settings changed.

## Hosting deadline and verification limits

The checked-in Vite configuration selects Lovable's Nitro/Cloudflare default target;
neither it nor the installed Lovable build configuration specifies a hosting request
wall-time limit. The generated `.output/server/wrangler.json` also has no `limits` setting. The generated worker configuration must not be confused with a
managed front-proxy deadline. This environment has no authenticated Lovable hosting
settings or production traces; its network proxy returns HTTP 403 for Lovable's
hosting documentation. The **actual managed-host deadline remains unverified**.
No 30/60-second hosting limit is assumed and the application timeout was not increased.
The removed sequential calls are a verified latency bottleneck, not a measured claim
about the exact duration or provider cause of the reported production failure.

No secure `LOVABLE_API_KEY` is available in this environment. Mocked gateway and
built-worker tests are not live compatibility or hosting-latency verification.

## One bounded Lovable preview check

After review, connect the branch to a non-published Lovable preview (or merge only
with approval). Keep the existing managed key, `AI_PRODUCTION_ENABLED=true` and
`AI_PROTECTION_MODE=portfolio-demo`; do not copy credentials into browser code.
Use the synthetic resume/job pair in `portfolio-demo-release.md`. Paste text to
isolate analysis from file transcription, acknowledge processing disclosure and
click Analyse alignment once. Confirm a provisional numerical score, category
breakdown, gaps, original/suggested bullets and a supported letter. Confirm provider
activity shows **one analysis completion**, and record elapsed request time without
recording source text or credentials. A failure's sanitized server record includes
`durationMs`, `stage` (`analysis` or `analysis-validation`) and allowlisted `code`.
Compare that with the actual request cutoff and hosting settings in Lovable; a
proxy cutoff before the application deadline cannot be diagnosed from local tests.
Do not repeatedly retry or publish on the basis of mocks. The opt-in secure-runtime
command `npm run test:live` uses one synthetic request with the same deadline/cap;
without a securely injected credential it explicitly skips.
