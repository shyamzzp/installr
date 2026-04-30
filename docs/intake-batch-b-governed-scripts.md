# Intake Batch B: Additional Governed Installer Scripts (`INS-75`)

Second intake batch created to close the unique-ID coverage gap after Batch A.

## Batch Summary

- Submission date (UTC): 2026-04-06
- Contributor: Data Entry Specialist 2
- Requested by issue: INS-75
- Intake source template: `docs/contributor-intake-template.md`

## Script Entries

| ID | Name | Category | Source URL | Verify Command | Rollback Command | Maintainer | lastVerifiedAt | verifiedPlatforms | verificationStatus |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `gcloud-cli` | Google Cloud CLI | Cloud & Infra | https://cloud.google.com/sdk/docs/install | `gcloud --version` | `brew uninstall --cask google-cloud-sdk` | Installr Catalog Team | 2026-04-05 | `["macOS","Linux","Windows"]` | `verified` |
| `doctl-cli` | DigitalOcean CLI | Cloud & Infra | https://docs.digitalocean.com/reference/doctl/how-to/install/ | `doctl version` | `brew uninstall doctl` | Installr Catalog Team | 2026-04-05 | `["macOS","Linux","Windows"]` | `verified` |
| `flyctl-cli` | Fly.io CLI | Cloud & Infra | https://fly.io/docs/hands-on/install-flyctl/ | `flyctl version` | `brew uninstall flyctl` | Installr Catalog Team | 2026-04-05 | `["macOS","Linux","Windows"]` | `verified` |
| `pulumi-cli` | Pulumi CLI | Cloud & Infra | https://www.pulumi.com/docs/install/ | `pulumi version` | `brew uninstall pulumi` | Installr Catalog Team | 2026-04-05 | `["macOS","Linux","Windows"]` | `verified` |
| `ansible-cli` | Ansible | Cloud & Infra | https://docs.ansible.com/ansible/latest/installation_guide/intro_installation.html | `ansible --version` | `brew uninstall ansible` | Installr Catalog Team | 2026-04-05 | `["macOS","Linux","Windows"]` | `verified` |

## Uniqueness Check vs Batch A (`INS-71`)

Batch A IDs were: `terraform-cli`, `kubectl-cli`, `helm-cli`, `aws-cli-v2`, `azure-cli`.

New non-overlapping Batch B IDs:

- `gcloud-cli`
- `doctl-cli`
- `flyctl-cli`
- `pulumi-cli`
- `ansible-cli`

## Batch Checklist

- [x] Added 5 new script IDs with no overlap against Batch A IDs.
- [x] Included governance metadata (`maintainer`, `lastVerifiedAt`, `verifiedPlatforms`, `verificationStatus`).
- [x] Source URLs and verify/rollback command paths documented for release audit.
