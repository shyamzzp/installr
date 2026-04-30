# Data-Entry Handoff Guide for Seed Submissions

This guide is for specialists executing initial catalog growth under the governed intake process.

## Objective

- Convert approved intake submissions into valid Installr entries.
- Preserve governance metadata and verification evidence.
- Keep throughput high without bypassing quality gates.

## Intake-to-Entry Procedure

1. Pull submission
- Start from a completed `docs/contributor-intake-template.md` record.
- Confirm all required fields are present before touching repo data.

2. Validate governance first
- Confirm `maintainer`, `lastVerifiedAt`, `verifiedPlatforms`, and `verificationStatus` are filled.
- Apply stale rule: if `lastVerifiedAt` is older than 90 days, enforce `verificationStatus: stale`.

3. Build the catalog object
- Map intake fields into the script object in `src/data/installerScripts.ts`.
- Keep `id` kebab-case and unique.
- Preserve contributor wording only when it is user-safe and concise.

4. Run validation gates
- Run `npm run test`.
- Run `npm run build`.
- Run `npm run release:checklist`.
- If any gate fails, stop and log exact failure in the issue comment.

5. Publish handoff
- Post a comment with changed script IDs, evidence highlights, and any unresolved risk.
- If blocked by missing policy evidence, set issue to blocked with owner + unblock action.
- For CI gate failures, attach findings from artifact `release-checklist-gate-artifacts` at `.ci-artifacts/release-checklist/` (`release-checklist.log`, `verification-artifact.json`, `performance-benchmark-artifact.json` or `.missing.txt` markers).
- For taxonomy/governed metadata drift failures, copy the mismatch lines, fix `src/data/installerScripts.ts`, regenerate artifact with `npm run verify:catalog -- --artifact artifacts/verification/latest.json`, then rerun `npm run release:checklist`.

## Minimum Comment Payload per Batch

- Script IDs added/updated.
- Verification age outcome (fresh or stale).
- Platforms validated.
- Source links checked.
- Test/build gate results.
- Explicit blocker owner if not release-ready.

## Reject Conditions

Reject or bounce back intake when any of the following is true:

- Missing required metadata or governance fields.
- Non-authoritative or broken source URL.
- No verification command or unusable output evidence.
- Rollback guidance missing for risky install behavior.
- Ambiguous maintainer ownership.

## Escalation Path

- Policy interpretation conflict: escalate to Delivery Coordinator.
- Schema/test failure after normalization: escalate to assigned engineer.
- Safety concern (privileged commands, destructive behavior): escalate to CTO before merge.
