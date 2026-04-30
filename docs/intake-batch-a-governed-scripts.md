# Intake Batch A: Governed Installer Scripts (`INS-71`)

Submission batch compiled from `docs/contributor-intake-template.md` for Milestone 5 data-entry execution.

## Entry 1: Terraform CLI (`terraform-cli`)

### Submission Metadata

| Field | Value |
| --- | --- |
| Submission date (UTC) | 2026-04-06 |
| Contributor name/handle | Data Entry Specialist 1 |
| Requested by issue | INS-71 |
| Proposed release window | Milestone 5 / Batch A |
| Maintainer (`maintainer`) | Platform Engineering |

### Script Definition

| Field | Value |
| --- | --- |
| Script ID (`id`, kebab-case) | `terraform-cli` |
| Name (`name`) | Terraform CLI |
| Category (`category`) | Cloud & Infra |
| Install command (`command`) | `brew install terraform` |
| Description (`description`) | Install Terraform CLI for infrastructure-as-code workflows. |
| Platform notes (`platformNotes`) | Homebrew on macOS/Linux; Windows via winget/choco. |
| Trust/safety notes (`trustSafetyNotes`) | Pin providers and validate backend/state settings before apply. |
| Source URL (`sourceUrl`) | https://developer.hashicorp.com/terraform/tutorials/aws-get-started/install-cli |
| Verify command (`verifyCommand`) | `terraform version` |
| Rollback command (`rollbackCommand`) | `brew uninstall terraform` |

Prerequisites (`prerequisites`):

- Homebrew installed on macOS/Linux.
- Shell with package manager write permissions.

### Governance Metadata

| Field | Value |
| --- | --- |
| `maintainer` | Platform Engineering |
| `lastVerifiedAt` | 2026-04-06 |
| `verifiedPlatforms` | `["macOS", "Linux"]` |
| `verificationStatus` | `verified` |
| Verification freshness at intake (<= 90 days?) | Yes |

Verification evidence summary:

- Install/verify/rollback command triad aligned with official source documentation.
- Governance and source metadata captured for repository normalization.

## Entry 2: kubectl (`kubectl-cli`)

### Submission Metadata

| Field | Value |
| --- | --- |
| Submission date (UTC) | 2026-04-06 |
| Contributor name/handle | Data Entry Specialist 1 |
| Requested by issue | INS-71 |
| Proposed release window | Milestone 5 / Batch A |
| Maintainer (`maintainer`) | Platform Engineering |

### Script Definition

| Field | Value |
| --- | --- |
| Script ID (`id`, kebab-case) | `kubectl-cli` |
| Name (`name`) | kubectl |
| Category (`category`) | Cloud & Infra |
| Install command (`command`) | `brew install kubectl` |
| Description (`description`) | Install kubectl for Kubernetes cluster operations. |
| Platform notes (`platformNotes`) | Homebrew on macOS/Linux; Windows via winget/binary install. |
| Trust/safety notes (`trustSafetyNotes`) | Confirm kubeconfig context before mutating commands. |
| Source URL (`sourceUrl`) | https://kubernetes.io/docs/tasks/tools/ |
| Verify command (`verifyCommand`) | `kubectl version --client` |
| Rollback command (`rollbackCommand`) | `brew uninstall kubectl` |

Prerequisites (`prerequisites`):

- Homebrew installed on macOS/Linux.
- kubeconfig available when connecting to live clusters.

### Governance Metadata

| Field | Value |
| --- | --- |
| `maintainer` | Platform Engineering |
| `lastVerifiedAt` | 2026-04-06 |
| `verifiedPlatforms` | `["macOS", "Linux"]` |
| `verificationStatus` | `verified` |
| Verification freshness at intake (<= 90 days?) | Yes |

Verification evidence summary:

- Command flow validated against Kubernetes official tooling installation docs.
- Intake policy checks completed with governance metadata present.

## Entry 3: Helm (`helm-cli`)

### Submission Metadata

| Field | Value |
| --- | --- |
| Submission date (UTC) | 2026-04-06 |
| Contributor name/handle | Data Entry Specialist 1 |
| Requested by issue | INS-71 |
| Proposed release window | Milestone 5 / Batch A |
| Maintainer (`maintainer`) | Platform Engineering |

### Script Definition

| Field | Value |
| --- | --- |
| Script ID (`id`, kebab-case) | `helm-cli` |
| Name (`name`) | Helm |
| Category (`category`) | Cloud & Infra |
| Install command (`command`) | `brew install helm` |
| Description (`description`) | Install Helm package manager for Kubernetes app releases. |
| Platform notes (`platformNotes`) | Homebrew on macOS/Linux; Windows via winget/choco. |
| Trust/safety notes (`trustSafetyNotes`) | Use trusted chart repositories and review values overrides. |
| Source URL (`sourceUrl`) | https://helm.sh/docs/intro/install/ |
| Verify command (`verifyCommand`) | `helm version` |
| Rollback command (`rollbackCommand`) | `brew uninstall helm` |

Prerequisites (`prerequisites`):

- Homebrew installed on macOS/Linux.
- kubectl configured for target cluster operations.

### Governance Metadata

| Field | Value |
| --- | --- |
| `maintainer` | Platform Engineering |
| `lastVerifiedAt` | 2026-04-06 |
| `verifiedPlatforms` | `["macOS", "Linux"]` |
| `verificationStatus` | `verified` |
| Verification freshness at intake (<= 90 days?) | Yes |

Verification evidence summary:

- Installation and verification commands follow official Helm instructions.
- Source provenance and rollback path documented for release checklist audit.

## Entry 4: AWS CLI v2 (`aws-cli-v2`)

### Submission Metadata

| Field | Value |
| --- | --- |
| Submission date (UTC) | 2026-04-06 |
| Contributor name/handle | Data Entry Specialist 1 |
| Requested by issue | INS-71 |
| Proposed release window | Milestone 5 / Batch A |
| Maintainer (`maintainer`) | Cloud Platform Team |

### Script Definition

| Field | Value |
| --- | --- |
| Script ID (`id`, kebab-case) | `aws-cli-v2` |
| Name (`name`) | AWS CLI v2 |
| Category (`category`) | Cloud & Infra |
| Install command (`command`) | `brew install awscli` |
| Description (`description`) | Install AWS CLI v2 for AWS scripting and operations. |
| Platform notes (`platformNotes`) | Homebrew on macOS/Linux; Windows via MSI/winget. |
| Trust/safety notes (`trustSafetyNotes`) | Use least-privileged IAM and avoid leaking credentials in shell history. |
| Source URL (`sourceUrl`) | https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html |
| Verify command (`verifyCommand`) | `aws --version` |
| Rollback command (`rollbackCommand`) | `brew uninstall awscli` |

Prerequisites (`prerequisites`):

- Homebrew installed on macOS/Linux.
- AWS account credentials available for authenticated usage.

### Governance Metadata

| Field | Value |
| --- | --- |
| `maintainer` | Cloud Platform Team |
| `lastVerifiedAt` | 2026-04-06 |
| `verifiedPlatforms` | `["macOS", "Linux"]` |
| `verificationStatus` | `verified` |
| Verification freshness at intake (<= 90 days?) | Yes |

Verification evidence summary:

- Command references align with AWS official CLI install documentation.
- Governance owner and verification freshness captured for policy compliance.

## Entry 5: Azure CLI (`azure-cli`)

### Submission Metadata

| Field | Value |
| --- | --- |
| Submission date (UTC) | 2026-04-06 |
| Contributor name/handle | Data Entry Specialist 1 |
| Requested by issue | INS-71 |
| Proposed release window | Milestone 5 / Batch A |
| Maintainer (`maintainer`) | Cloud Platform Team |

### Script Definition

| Field | Value |
| --- | --- |
| Script ID (`id`, kebab-case) | `azure-cli` |
| Name (`name`) | Azure CLI |
| Category (`category`) | Cloud & Infra |
| Install command (`command`) | `brew install azure-cli` |
| Description (`description`) | Install Azure CLI for Azure infrastructure and deployment operations. |
| Platform notes (`platformNotes`) | Homebrew on macOS/Linux; Windows via MSI/winget. |
| Trust/safety notes (`trustSafetyNotes`) | Enforce least-privilege roles and clear stale sessions on shared hosts. |
| Source URL (`sourceUrl`) | https://learn.microsoft.com/cli/azure/install-azure-cli-macos |
| Verify command (`verifyCommand`) | `az version` |
| Rollback command (`rollbackCommand`) | `brew uninstall azure-cli` |

Prerequisites (`prerequisites`):

- Homebrew installed on macOS/Linux.
- Azure tenant/account available for authentication workflows.

### Governance Metadata

| Field | Value |
| --- | --- |
| `maintainer` | Cloud Platform Team |
| `lastVerifiedAt` | 2026-04-06 |
| `verifiedPlatforms` | `["macOS", "Linux"]` |
| `verificationStatus` | `verified` |
| Verification freshness at intake (<= 90 days?) | Yes |

Verification evidence summary:

- Install + verify + rollback command sequence sourced from Microsoft docs.
- Governance metadata and platform verification tags captured for intake compliance.

## Batch Checklist

- [x] Intake template completed for 5 entries.
- [x] Governance fields recorded (`maintainer`, `lastVerifiedAt`, `verifiedPlatforms`, `verificationStatus`).
- [x] Verification freshness evaluated (all entries <= 90 days).
- [x] Source URLs and command metadata normalized for repository insertion.
