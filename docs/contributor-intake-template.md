# Contributor Intake Template

Use this template for every new installer script submission.

## Submission Metadata

| Field | Value |
| --- | --- |
| Submission date (UTC) | |
| Contributor name/handle | |
| Requested by issue | |
| Proposed release window | |
| Maintainer (`maintainer`) | |

## Script Definition

| Field | Value |
| --- | --- |
| Script ID (`id`, kebab-case) | |
| Name (`name`) | |
| Category (`category`) | |
| Install command (`command`) | |
| Description (`description`) | |
| Platform notes (`platformNotes`) | |
| Trust/safety notes (`trustSafetyNotes`) | |
| Source URL (`sourceUrl`) | |
| Verify command (`verifyCommand`) | |
| Rollback command (`rollbackCommand`) | |

### Prerequisites (`prerequisites`)

- 
- 
- 

## Governance Metadata

| Field | Required | Value |
| --- | --- | --- |
| `maintainer` | Yes | |
| `lastVerifiedAt` (ISO date) | Yes | |
| `verifiedPlatforms` (array) | Yes | |
| `verificationStatus` | Yes | |
| Verification freshness at intake (<= 90 days?) | Yes | |

Allowed status guidance:

- `verified`: tested recently with evidence attached.
- `needs_review`: not yet validated by specialist.
- `stale`: last verification is older than 90 days.

## Verification Evidence

| Environment | Install result | Verify output summary | Rollback result |
| --- | --- | --- | --- |
| | | | |
| | | | |

Evidence links/log excerpts:

- 
- 

## Policy Checks

- [ ] Source URL is authoritative and reachable.
- [ ] Install command is explicit and safe for stated platforms.
- [ ] Verification command confirms expected install behavior.
- [ ] Rollback path is present and tested or clearly caveated.
- [ ] Governance metadata is complete and internally consistent.
- [ ] Verification freshness is within 90 days or marked `stale`.
- [ ] Repository guardrail command `npm run guardrail:installer` passes for the proposed change.

## Handoff Notes for Data Entry

- Any field assumptions made:
- Known limitations/risk:
- Follow-up owner:
- Ready for repo entry: `yes/no`
