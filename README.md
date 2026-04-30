# Installr

Installer scripts marketplace dashboard.

## Quick Start

```bash
npm install
npm run dev
```

App route:

- `http://localhost:5173/#/dashboard`

## Scripts

```bash
npm run dev
npm run test
npm run test:coverage
npm run typecheck
npm run lint
npm run build
npm run preview
npm run check
npm run verify:catalog
npm run benchmark:catalog
npm run guardrail:installer
npm run release:checklist
```

## Quality Standards

- Type safety: strict TypeScript enforced through `npm run typecheck`.
- Linting: ESLint with TypeScript, React Hooks, and accessibility checks.
- Formatting: Prettier plus `.editorconfig` for consistent formatting.
- Test coverage: Vitest coverage thresholds set to:
  - lines/statements/functions: 80%
  - branches: 70%
- CI gate: `npm run check` runs typecheck, lint, coverage, and build.

## Release Readiness

Run installer safety guardrails before shipping:

```bash
npm run guardrail:installer
npm run release:checklist
```

CI enforcement:

- GitHub Actions runs the installer command guardrail on every pull request and on pushes to `main` via `.github/workflows/installer-command-guardrail.yml`.
- GitHub Actions runs release readiness checks on every pull request and on pushes to `main` via `.github/workflows/release-checklist.yml`.
- Any guardrail/checklist failure exits non-zero and fails the CI job, so mergeability is blocked until fixed.
- Every run uploads a diagnostics bundle named `release-checklist-gate-artifacts` for triage handoffs.

CI diagnostics artifact retrieval:

- Open the workflow run and download artifact `release-checklist-gate-artifacts`.
- Inspect `.ci-artifacts/release-checklist/release-checklist.log` for full gate output.
- Inspect `.ci-artifacts/release-checklist/verification-artifact.json` for verification gate evidence.
- Inspect `.ci-artifacts/release-checklist/performance-benchmark-artifact.json` for performance gate evidence.
- Inspect `.ci-artifacts/release-checklist/url-state-vitest.log` and `.ci-artifacts/release-checklist/url-state-vitest.json` for deterministic URL-state regression evidence.
- If a gate artifact could not be produced, the bundle includes `.missing.txt` files in the same directory with the missing source path.

Installer command guardrail gates (`npm run guardrail:installer`):

- Installer command preflight metadata validator (`npm run validate:metadata`)
- Installer command preflight regression tests (`vitest` on `src/lib/validateInstallerCommandPreflight.test.ts` + `src/lib/validateInstallerScriptMetadata.test.ts`)
- Provenance/trust rendering regression tests (`vitest` on `src/components/InstallerCard.test.tsx` + `src/lib/trustState.test.ts`)
- URL-state deterministic stress suite (`npm run test:url-state:determinism`)
- URL-state diagnostics artifact verification (fails if JSON/log diagnostics are missing or indicate failures)

Guardrail failure expectations and remediation:

- `command-preflight-validator` or `command-preflight-regressions` failed:
  fix installer command shape/safety rules or metadata in `src/data/installerScripts.ts`, then rerun `npm run guardrail:installer`.
- `provenance-trust-rendering-regressions` failed:
  fix trust/provenance UI behavior in `src/components/InstallerCard.tsx` or trust-state helpers/tests, then rerun `npm run guardrail:installer`.
- `url-state-determinism-stress` or `url-state-artifacts` failed:
  inspect `.ci-artifacts/installer-guardrail/url-state/url-state-vitest.log` and `.ci-artifacts/installer-guardrail/url-state/url-state-vitest.json`, fix URL-state regressions, then rerun `npm run guardrail:installer`.

Checklist gates:

- Unit/integration test suite passes
- Production build completes
- Installer command safety/provenance guardrail passes (`npm run guardrail:installer`)
- Catalog verification artifact generation succeeds (`npm run verify:catalog`)
- Verification artifact policy passes (fresh artifact + no stale/failed statuses)
- Catalog taxonomy/governed metadata parity matches live catalog data (category labels + category membership + command/provenance/governance fields)
- Catalog interaction performance budget passes (`npm run benchmark:catalog`)
- Required release checklist docs remain present in this README

The command prints explicit `PASS`/`FAIL` results per gate and exits non-zero on any failure.

Verification artifact policy:

- Required artifact path (default): `artifacts/verification/latest.json`
- Freshness window: 24 hours (`RELEASE_VERIFICATION_FRESHNESS_HOURS`)
- Allowed passing statuses: `verified`, `pass`, `passed`, `ok`, `success`
- Blocking statuses: `stale`, `failed`, `fail`, `error`, `unverified`, `invalid` (and unknown statuses)
- Taxonomy parity gate: artifact entries and parity snapshot must match live catalog categories (`entry.category`, `metadataParity.categoryLabels`, `metadataParity.categoryMembership`) and fail on missing/renamed categories.
- Governed metadata parity gate: artifact entries must match live catalog values for `command`, `sourceUrl`, `verifyCommand`, `rollbackCommand`, `maintainer`, `lastVerifiedAt`, `verifiedPlatforms`, and `verificationStatus`.
- Missing/invalid artifact, stale timestamps, non-passing entries, or metadata parity drift fail `npm run release:checklist` and therefore fail CI.

Integrity drift remediation flow:

1. Run `npm run release:checklist` and copy the first taxonomy/governed metadata mismatch line from output.
2. Fix catalog source data in `src/data/installerScripts.ts` (category labels/membership and governed metadata fields).
3. Regenerate the artifact with `npm run verify:catalog -- --artifact artifacts/verification/latest.json`.
4. Re-run `npm run release:checklist` and confirm all gates return `PASS`.

Configuration overrides:

- `RELEASE_VERIFICATION_ARTIFACT_PATH`: override artifact path (absolute or repo-relative)
- `RELEASE_VERIFICATION_FRESHNESS_HOURS`: override freshness threshold in hours

Catalog verification runner options:

```bash
npm run verify:catalog -- --artifact artifacts/verification/latest.json --reference-now 2026-04-06T00:00:00.000Z --generated-at 2026-04-06T00:00:00.000Z
```

- `--artifact`: output artifact path (default `artifacts/verification/latest.json`)
- `--reference-now`: timestamp used for deterministic stale-window status decisions
- `--generated-at`: timestamp persisted in the artifact (defaults to current time)
- `--stale-threshold-days`: override freshness threshold in days (default `90`)

Catalog performance benchmark gate:

- Command: `npm run benchmark:catalog`
- Artifact path (default): `artifacts/performance/catalog-benchmark.latest.json`
- Gate behavior: benchmark fails when any scenario median exceeds configured budget and exits non-zero.
- Scenarios covered: search pipeline, filter/sort pipeline, installer-card render batch.

Catalog performance runner options:

```bash
npm run benchmark:catalog -- --artifact artifacts/performance/catalog-benchmark.latest.json --generated-at 2026-04-06T00:00:00.000Z --sample-size 1200 --warmup-iterations 40 --iterations 90 --search-budget-ms 8 --filter-sort-budget-ms 10 --render-budget-ms 35
```

- `--artifact`: output artifact path
- `--generated-at`: timestamp persisted in artifact (defaults to current time)
- `--sample-size`: deterministic synthetic catalog size for benchmark workload
- `--warmup-iterations`: warmup runs per scenario before timing begins
- `--iterations`: measured runs per scenario
- `--search-budget-ms`: median budget for search + trust-state sort path
- `--filter-sort-budget-ms`: median budget for platform/status filter + date sort path
- `--render-budget-ms`: median budget for installer-card render batch path

## Data Model

Installer scripts are defined in `src/data/installerScripts.ts`.
Metadata is validated at module load via `assertValidInstallerScriptMetadata` before scripts are exposed to the UI.

Each script entry must include:

- `id`: stable key
- `name`: tool display name
- `category`: filter group label
- `command`: install command string
- `description`: short user-facing summary
- `platformNotes`: OS/runtime notes
- `trustSafetyNotes`: security/trust guidance
- `sourceUrl`: provenance link to official docs/source
- `prerequisites`: ordered checklist users should satisfy before install
- `verifyCommand`: post-install command to confirm expected setup
- `rollbackCommand`: command users can run to undo the install
- `maintainer`: owner responsible for script currency and safety follow-up
- `lastVerifiedAt`: ISO-8601 timestamp of the latest successful verification
- `verifiedPlatforms`: supported platform values (`macOS`, `Linux`, `Windows`)
- `verificationStatus`: freshness status (`verified` or `stale`)

Example shape:

```ts
{
  id: "paperclip-onboard",
  name: "Paperclip",
  category: "Developer Tools",
  command: "npx paperclipai onboard --yes",
  description: "Bootstrap and onboard a local Paperclip workspace with defaults.",
  platformNotes: "Works on macOS, Linux, and Windows with Node.js 18+.",
  trustSafetyNotes: "Review package source and lock Node version before production rollout.",
  sourceUrl: "https://www.npmjs.com/package/paperclipai",
  prerequisites: [
    "Node.js 18+ installed and available in PATH.",
    "Run the command from a writable project directory."
  ],
  verifyCommand: "paperclipai --version",
  rollbackCommand: "npm uninstall -g paperclipai",
  maintainer: "Installr Catalog Team",
  lastVerifiedAt: "2026-04-01T00:00:00.000Z",
  verifiedPlatforms: ["macOS", "Linux", "Windows"],
  verificationStatus: "verified"
}
```

### Metadata Validation Rules

Validation is explicit and deterministic. Every script must satisfy:

- all required string fields (`id`, `name`, `category`, `command`, `description`, `platformNotes`, `trustSafetyNotes`, `sourceUrl`, `verifyCommand`, `rollbackCommand`, `maintainer`, `lastVerifiedAt`, `verificationStatus`) are non-empty strings after trim
- `prerequisites` and `verifiedPlatforms` are non-empty arrays with non-empty string entries
- `id` matches kebab-case: `^[a-z0-9]+(?:-[a-z0-9]+)*$`
- `id` is unique across all script entries
- `sourceUrl` is a valid HTTP/HTTPS URL
- `verifiedPlatforms` entries must be one of `macOS`, `Linux`, `Windows`
- `verificationStatus` must be `verified` or `stale`
- `lastVerifiedAt` must parse as a valid date and cannot be in the future
- `verificationStatus` must match the freshness window: older than 90 days defaults to `stale`, otherwise `verified`

If invalid metadata is found, startup/test/build fails with actionable output that points to index, field, rule, and suggested fix. Example:

```txt
Invalid installer script metadata detected.
Fix the following entries before publish/use:
1. scripts[2].command: required non-empty string. Received "   ". Provide a non-empty string for "command".
2. scripts[5].id (uniqueness): unique id across all scripts. Received "python-pipx". Change "id" to a unique value; first seen at index 3.
3. scripts[8].prerequisites: required non-empty string array. Received []. Provide at least one prerequisite entry in "prerequisites".
```

## Adding a New Script Card

1. Add a new object in `src/data/installerScripts.ts` following the data model.
2. Ensure `id` is unique and `category` uses the desired filter label.
3. Populate `sourceUrl`, `prerequisites`, `verifyCommand`, `rollbackCommand`, and governance fields (`maintainer`, `lastVerifiedAt`, `verifiedPlatforms`, `verificationStatus`) with actionable ownership and verification data.
4. Run `npm run validate:metadata` to confirm governance and stale-verification policy checks.
5. Run `npm run test` to verify rendering, filtering, and metadata validation behavior.
6. Run `npm run build` before shipping.
