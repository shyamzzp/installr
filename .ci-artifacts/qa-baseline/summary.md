# QA Baseline Summary

- Started at: 2026-04-08T19:15:19.516Z
- Finished at: 2026-04-08T19:15:50.298Z
- Execution mode: fail-fast
- Steps: 5 executed, 0 skipped, 5 configured
- Aborted early: no
- Overall status: PASS
- Totals: 5 passed, 0 failed, 5 total

## URL-state determinism baseline (url-state-determinism)

- Status: PASS
- Command: `npm run test:url-state:determinism`
- Exit code: 0
- Started at: 2026-04-08T19:15:19.517Z
- Finished at: 2026-04-08T19:15:24.430Z
- Duration (ms): 4913
- Log: `.ci-artifacts/qa-baseline/url-state-determinism.log`

## URL-state reload/navigation diagnostics summary assertions (url-state-diagnostics-summary)

- Status: PASS
- Command: `node scripts/assert-url-state-diagnostics.mjs`
- Exit code: 0
- Started at: 2026-04-08T19:15:24.430Z
- Finished at: 2026-04-08T19:15:24.482Z
- Duration (ms): 52
- Log: `.ci-artifacts/qa-baseline/url-state-diagnostics-summary.log`

## Installer guardrail baseline (installer-guardrail)

- Status: PASS
- Command: `npm run guardrail:installer`
- Exit code: 0
- Started at: 2026-04-08T19:15:24.482Z
- Finished at: 2026-04-08T19:15:32.569Z
- Duration (ms): 8087
- Log: `.ci-artifacts/qa-baseline/installer-guardrail.log`

## Catalog verification artifact baseline (catalog-verification-artifact)

- Status: PASS
- Command: `npm run verify:catalog -- --artifact artifacts/verification/latest.json`
- Exit code: 0
- Started at: 2026-04-08T19:15:32.569Z
- Finished at: 2026-04-08T19:15:32.950Z
- Duration (ms): 381
- Log: `.ci-artifacts/qa-baseline/catalog-verification-artifact.log`

## Release checklist baseline (release-checklist)

- Status: PASS
- Command: `npm run release:checklist`
- Exit code: 0
- Started at: 2026-04-08T19:15:32.950Z
- Finished at: 2026-04-08T19:15:50.297Z
- Duration (ms): 17347
- Log: `.ci-artifacts/qa-baseline/release-checklist.log`
