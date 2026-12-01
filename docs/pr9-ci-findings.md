# PR #9 — CI findings and minimal dependency correction

## Scope

The scoring-calibration commit `d3c3941` remains intact on
`fix/scoring-semantic-calibration`. This follow-up changes only `package.json`,
`bun.lock` and this report. No scoring, application, test or workflow code changes.

## Security audit

Reproduced with the workflow's Bun **1.3.14** and exact command:

```text
bun audit --audit-level=high
cross-spawn >=7.0.0 <7.1.0
  eslint › cross-spawn
  critical: cross-spawn: Command injection on Windows when spawning batch files
  https://github.com/advisories/GHSA-ghv9-86vm-4v8m
1 vulnerabilities (1 critical)
```

Resolved path: project dev dependency `eslint@9.39.4` → `cross-spawn@7.0.6`.
The advisory is **CVE-2026-137199**, Windows batch-file command injection, patched
in **7.1.0** for the 7.x line (and 6.0.7 for the older line). Its impact is not
specific to this application or its Linux CI runner; the security check is retained.

This resolution already exists on current main
`f8db1ed5486af87b0850a7a69119a9d6931b3684`. Before this correction, main and PR #9 had
identical `package.json` and `bun.lock`. Both lockfiles had SHA-256
`d5d1789ea9d9e31708a83bb78b9ce35a6de11a104cb6b0860c4ab88027960373`.
Running the same Bun audit against a separate clean-main checkout reproduces the
same single critical finding. The scoring PR did not introduce the vulnerable version.

Minimal correction: add `cross-spawn: "7.1.0"` to the existing overrides and regenerate
the lockfile. Only cross-spawn's resolved version/integrity changes; its three
transitive dependencies and Node >=8 compatibility are unchanged. Version 7.1.0 fits
ESLint's declared `^7.0.6` dependency range. No major upgrade or new direct dependency.

After the correction, `bun install --frozen-lockfile` and
`bun audit --audit-level=high` both exit **0**, with no audit findings. The workflow,
audit threshold and advisory reporting are unchanged; nothing is suppressed.

## Production smoke check — pre-existing

After fresh frozen dependency installs and successful production builds, the exact
command `npm run test:production` fails on both current main `f8db1ed` and this PR:

```text
AssertionError [ERR_ASSERTION]:
  assert.ok(failure.includes(code))
  scripts/smoke-production.mjs:150:16
```

The `evidence-error` mock supplies an invented requirement keyword and expects
`AI_INVALID_EVIDENCE` to reject the whole request (lines 142–150). Current main instead
drops that invalid requirement row and preserves usable results, as explicitly
required by its `AGENTS.md` validation guidance. This behavior was introduced by main
`f8db1ed`, which also updated related unit tests but left the smoke expectation unchanged.
The PR does not alter this script or the invalid-row normalization behavior.

The same assertion fails in both clean main and the PR build; this is not a scoring
regression. It is documented, not bypassed or changed. Consequently a hosted workflow
that reaches this step can still fail after the audit is fixed.

## Local verification

- Bun 1.3.14 frozen install: **passed**.
- Bun audit at `high` threshold: **passed** after the fix; main reproduces one critical
  cross-spawn advisory before the fix.
- TypeScript: **passed**.
- Full ESLint: **passed**, six existing React Refresh warnings, no errors.
- Unit/integration tests: **77 passed, 1 opt-in live test skipped**, no failures.
- Production build: **passed** on the PR and clean current main.
- Production smoke: **same pre-existing failure on both**, as above.

All provider responses in these checks are synthetic/mocked. No live AI credits were
consumed. Local checks do not establish hosted GitHub Actions results; those must be
read from the workflow run triggered by the pushed follow-up commit.
