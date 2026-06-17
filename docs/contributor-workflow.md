# Contributor Workflow for New Catalog Entries

This workflow defines how new installer scripts move from contributor submission to publish-ready status in Installr.

## Scope

- Applies to all new entries added to `src/data/installerScripts.ts`.
- Applies to seed submissions executed by data-entry specialists.
- Aligns with Milestone 5 governance and verification requirements.

## Roles

- Contributor: proposes a new installer script and provides source evidence.
- Data-entry specialist: normalizes the submission into repository-ready shape.
- Delivery coordinator: validates governance completeness and routes blockers.
- Engineering reviewer: confirms schema/test compatibility.

## Required Governance Fields

Every submission must include:

- `maintainer`: team or owner responsible for future verification.
- `lastVerifiedAt`: ISO date of latest successful validation.
- `verifiedPlatforms`: list of tested platforms (for example `macos`, `linux`, `windows`).
- `verificationStatus`: current verification state (for example `verified`, `needs_review`, `stale`).

## Workflow Steps

1. Intake
- Contributor submits using `docs/contributor-intake-template.md`.
- Submission must include source URL, install command, verification command, rollback command, and governance metadata.

2. Pre-check
- Data-entry specialist checks for completeness and rejects incomplete submissions immediately.
- Any missing required field is returned to contributor for correction.

3. Verification run
- Execute prerequisites and install command on the claimed platform(s).
- Capture verification command output and rollback validation notes.
- If verification age exceeds 90 days at review time, set `verificationStatus` to `stale`.

4. Normalization
- Convert approved submission into Installr script object shape.
- Ensure IDs are kebab-case and unique.
- Ensure `sourceUrl` is HTTP/HTTPS and points to authoritative documentation.

5. Repo update
- Add/modify entry in `src/data/installerScripts.ts`.
- Keep metadata consistent with validator expectations.
- Run `npm run test` and `npm run build`.

6. Review handoff
- Include intake reference, evidence summary, and any caveats in task comment.
- Tag responsible reviewer if policy interpretation or security risk is uncertain.

7. Publish readiness
- Mark entry ready only when all required metadata is present and verification evidence is attached.
- Escalate blockers with explicit owner and next action.

## Quality Gate Checklist

- [ ] Intake template fully completed.
- [ ] Governance fields populated (`maintainer`, `lastVerifiedAt`, `verifiedPlatforms`, `verificationStatus`).
- [ ] Verification evidence captured and dated.
- [ ] Stale policy evaluated (90-day threshold).
- [ ] Metadata passes repository validation rules.
- [ ] Test/build checks pass.
