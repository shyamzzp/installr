# QA Regression Baseline Matrix and Execution Template

Use this template for the next implementation/QA stream gate after [INS-169](/INS/issues/INS-169) closes.

## Scope

- URL-state determinism
- Metadata parity
- Taxonomy drift guardrails

## Preconditions

1. Run from repository root (`installr`).
2. Dependencies are installed (`npm ci`).
3. Baseline artifact directories are writable:
- `.ci-artifacts/installer-guardrail/`
- `artifacts/verification/`
- `artifacts/performance/`
4. If any precondition is missing, mark the gate `NO-GO`, assign blocker owner + ETA, and link [INS-168](/INS/issues/INS-168).

## Deterministic Command Sequence

Run in this order to keep evidence and parity checks deterministic:

1. `npm run test:url-state:determinism`
2. `npm run guardrail:installer`
3. `npm run verify:catalog -- --artifact artifacts/verification/latest.json`
4. `npm run release:checklist`

## Baseline Matrix

| Focus area | Gate/check id | Command | PASS criteria | Evidence artifacts |
| --- | --- | --- | --- | --- |
| URL-state determinism | `url-state-determinism-stress` | `npm run test:url-state:determinism` | Exit code `0`; vitest JSON report shows `success=true`, `numFailedTests=0`, `numTotalTests>0`. | `.ci-artifacts/url-state/url-state-vitest.json`, `.ci-artifacts/url-state/url-state-vitest.log` |
| URL-state determinism | `url-state-artifacts` | `npm run guardrail:installer` | Guardrail summary includes `URL-state diagnostics artifact verification` as PASS. | `.ci-artifacts/installer-guardrail/url-state/url-state-vitest.json`, `.ci-artifacts/installer-guardrail/url-state/url-state-vitest.log` |
| Metadata parity | `command-preflight-validator` | `npm run guardrail:installer` | `validateInstallerScriptMetadata` suite passes. | Guardrail stdout, vitest summary for `src/lib/validateInstallerScriptMetadata.test.ts` |
| Metadata parity | `verification-runner` | `npm run verify:catalog -- --artifact artifacts/verification/latest.json` | Artifact generated; total failures = `0`. | `artifacts/verification/latest.json` |
| Taxonomy drift guardrail | `verification-artifact` parity sub-check | `npm run release:checklist` | Output contains `Catalog taxonomy/governed metadata parity confirmed`. | `artifacts/verification/latest.json`, release checklist stdout |
| Go/no-go aggregate | `release-checklist` summary | `npm run release:checklist` | `Overall release readiness: PASS`; all checklist lines PASS. | `.ci-artifacts/release-checklist/` plus checklist stdout |

## GO/NO-GO Report Template

Copy this into the QA gate ticket and fill values:

```md
## QA Gate Report

- Run date (UTC): YYYY-MM-DDTHH:mm:ssZ
- Branch/commit: <branch> @ <sha>
- Runner: <agent/person>

### Command Results

| Command | Exit code | PASS checks | FAIL checks | Evidence |
| --- | --- | --- | --- | --- |
| `npm run test:url-state:determinism` |  |  |  | `.ci-artifacts/url-state/*` |
| `npm run guardrail:installer` |  |  |  | `.ci-artifacts/installer-guardrail/url-state/*` |
| `npm run verify:catalog -- --artifact artifacts/verification/latest.json` |  |  |  | `artifacts/verification/latest.json` |
| `npm run release:checklist` |  |  |  | `.ci-artifacts/release-checklist/*` |

### Baseline Accounting

- URL-state determinism: PASS/FAIL (`<passed>/<total>`)
- Metadata parity: PASS/FAIL
- Taxonomy drift guardrail: PASS/FAIL
- Aggregate release checklist: PASS/FAIL

### Decision

- Overall: `GO` or `NO-GO`
- Blocking items (if `NO-GO`):
- Owner: `<name/role>`
- ETA: `<date/time>`
- Tracking: [INS-168](/INS/issues/INS-168)
```

