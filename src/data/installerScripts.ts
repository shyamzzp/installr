import type { InstallerScript } from "../types";
import { assertValidInstallerScriptMetadata } from "../lib/validateInstallerScriptMetadata";

const governanceDefaults = {
  maintainer: "Installr Catalog Team",
  lastVerifiedAt: "2026-04-05T00:00:00.000Z",
  verificationStatus: "verified" as const
};

export const installerScripts: InstallerScript[] = [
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
    verifiedPlatforms: ["macOS", "Linux", "Windows"],
    ...governanceDefaults
  },
  {
    id: "github-cli",
    name: "GitHub CLI",
    category: "Developer Tools",
    command: "brew install gh",
    description: "Install GitHub CLI for pull requests, issues, and release automation.",
    platformNotes: "Homebrew command for macOS/Linux; use winget/choco on Windows.",
    trustSafetyNotes: "Authenticate with least-privileged tokens and avoid storing plaintext secrets.",
    sourceUrl: "https://cli.github.com/",
    prerequisites: [
      "Homebrew installed on macOS/Linux.",
      "Git installed if you plan to use repository workflows."
    ],
    verifyCommand: "gh --version",
    rollbackCommand: "brew uninstall gh",
    verifiedPlatforms: ["macOS", "Linux", "Windows"],
    ...governanceDefaults
  },
  {
    id: "ripgrep-cli",
    name: "ripgrep",
    category: "Developer Tools",
    command: "brew install ripgrep",
    description: "Install ripgrep for fast code and text search in large repositories.",
    platformNotes: "Homebrew command for macOS/Linux; available via apt, dnf, and winget.",
    trustSafetyNotes: "Prefer package manager installs over unsigned third-party binaries.",
    sourceUrl: "https://github.com/BurntSushi/ripgrep",
    prerequisites: [
      "Homebrew installed on macOS/Linux.",
      "Terminal session with package manager permissions."
    ],
    verifyCommand: "rg --version",
    rollbackCommand: "brew uninstall ripgrep",
    verifiedPlatforms: ["macOS", "Linux", "Windows"],
    ...governanceDefaults
  },
  {
    id: "python-pipx",
    name: "Python via pipx",
    category: "Python",
    command: "python3 -m pip install --user pipx && pipx ensurepath",
    description: "Install pipx to run isolated Python CLI tools without polluting global env.",
    platformNotes: "macOS/Linux native; on Windows run in PowerShell with python launcher.",
    trustSafetyNotes: "Use trusted package indexes and verify package publishers before install.",
    sourceUrl: "https://pipx.pypa.io/stable/installation/",
    prerequisites: [
      "Python 3.9+ installed and available as python3.",
      "User shell profile can be updated for PATH changes."
    ],
    verifyCommand: "pipx --version",
    rollbackCommand: "python3 -m pip uninstall -y pipx",
    verifiedPlatforms: ["macOS", "Linux", "Windows"],
    ...governanceDefaults
  },
  {
    id: "uv-python",
    name: "uv",
    category: "Python",
    command: "curl -LsSf https://astral.sh/uv/install.sh | sh",
    description: "Install uv for ultra-fast Python project and environment management.",
    platformNotes: "macOS/Linux supported directly; Windows uses PowerShell installer.",
    trustSafetyNotes: "Validate installer URL and run in a non-privileged shell session.",
    sourceUrl: "https://docs.astral.sh/uv/getting-started/installation/",
    prerequisites: [
      "curl available in your shell environment.",
      "Shell profile permissions to add uv to PATH."
    ],
    verifyCommand: "uv --version",
    rollbackCommand: "rm -rf \"$HOME/.local/bin/uv\" \"$HOME/.local/share/uv\"",
    verifiedPlatforms: ["macOS", "Linux", "Windows"],
    ...governanceDefaults
  },
  {
    id: "poetry-python",
    name: "Poetry",
    category: "Python",
    command: "curl -sSL https://install.python-poetry.org | python3 -",
    description: "Install Poetry for Python dependency management and reproducible lockfiles.",
    platformNotes: "Cross-platform installer; ensure Python 3.9+ is available first.",
    trustSafetyNotes: "Pin Poetry version in CI and verify lockfile diffs in reviews.",
    sourceUrl: "https://python-poetry.org/docs/#installation",
    prerequisites: [
      "Python 3.9+ installed and available as python3.",
      "curl available for fetching the installer script."
    ],
    verifyCommand: "poetry --version",
    rollbackCommand: "curl -sSL https://install.python-poetry.org | python3 - --uninstall",
    verifiedPlatforms: ["macOS", "Linux", "Windows"],
    ...governanceDefaults
  },
  {
    id: "bun-installer",
    name: "Bun",
    category: "JavaScript Runtime",
    command: "curl -fsSL https://bun.sh/install | bash",
    description: "Install Bun runtime and package manager for fast JS tooling workflows.",
    platformNotes: "Supports macOS/Linux; Windows support available via WSL.",
    trustSafetyNotes: "Pipe-to-shell scripts should be reviewed or pinned to trusted release checksums.",
    sourceUrl: "https://bun.sh/docs/installation",
    prerequisites: [
      "curl installed and network access available.",
      "A shell profile that can export BUN_INSTALL and PATH updates."
    ],
    verifyCommand: "bun --version",
    rollbackCommand: "rm -rf \"$HOME/.bun\"",
    verifiedPlatforms: ["macOS", "Linux", "Windows"],
    ...governanceDefaults
  },
  {
    id: "pnpm-corepack",
    name: "pnpm (Corepack)",
    category: "JavaScript Runtime",
    command: "corepack enable && corepack prepare pnpm@latest --activate",
    description: "Enable pnpm through Corepack for deterministic Node package management.",
    platformNotes: "Works on Node.js 16.13+ across macOS/Linux/Windows.",
    trustSafetyNotes: "Commit lockfiles and avoid running arbitrary postinstall scripts from unknown packages.",
    sourceUrl: "https://pnpm.io/installation",
    prerequisites: [
      "Node.js 16.13+ with Corepack support available.",
      "Shell permissions to activate package manager shims."
    ],
    verifyCommand: "pnpm --version",
    rollbackCommand: "corepack disable pnpm",
    verifiedPlatforms: ["macOS", "Linux", "Windows"],
    ...governanceDefaults
  },
  {
    id: "deno-runtime",
    name: "Deno",
    category: "JavaScript Runtime",
    command: "curl -fsSL https://deno.land/install.sh | sh",
    description: "Install Deno runtime with secure-by-default permissions and TypeScript support.",
    platformNotes: "macOS/Linux native installer; Windows uses PowerShell script.",
    trustSafetyNotes: "Grant runtime permissions explicitly and audit scripts before execution.",
    sourceUrl: "https://docs.deno.com/runtime/getting_started/installation/",
    prerequisites: [
      "curl available in your shell environment.",
      "User profile permissions to add Deno binary directory to PATH."
    ],
    verifyCommand: "deno --version",
    rollbackCommand: "rm -rf \"$HOME/.deno\"",
    verifiedPlatforms: ["macOS", "Linux", "Windows"],
    ...governanceDefaults
  },
  {
    id: "docker-engine",
    name: "Docker Engine",
    category: "Containers",
    command: "curl -fsSL https://get.docker.com | sh",
    description: "Install Docker Engine and CLI for containerized local development workflows.",
    platformNotes: "Linux installer shown; use Docker Desktop on macOS and Windows.",
    trustSafetyNotes: "Review install script contents and avoid running containers as root when possible.",
    sourceUrl: "https://docs.docker.com/engine/install/",
    prerequisites: [
      "Linux host with sudo access for package installation.",
      "curl available for bootstrap installer download."
    ],
    verifyCommand: "docker --version",
    rollbackCommand: "sudo apt-get remove --purge -y docker-ce docker-ce-cli containerd.io",
    verifiedPlatforms: ["Linux"],
    ...governanceDefaults
  },
  {
    id: "colima-runtime",
    name: "Colima",
    category: "Containers",
    command: "brew install colima docker && colima start",
    description: "Run a lightweight local container runtime on macOS without full Docker Desktop.",
    platformNotes: "macOS-focused setup; Linux users can run Docker or Podman directly.",
    trustSafetyNotes: "Set explicit CPU/memory limits to avoid starving host resources.",
    sourceUrl: "https://github.com/abiosoft/colima",
    prerequisites: [
      "macOS host with Homebrew installed.",
      "Virtualization support enabled on the machine."
    ],
    verifyCommand: "colima status",
    rollbackCommand: "colima delete && brew uninstall colima docker",
    verifiedPlatforms: ["macOS"],
    ...governanceDefaults
  },
  {
    id: "postgresql-db",
    name: "PostgreSQL",
    category: "Databases",
    command: "brew install postgresql@16 && brew services start postgresql@16",
    description: "Install PostgreSQL with background service support for local app development.",
    platformNotes: "Homebrew command for macOS/Linux; Windows can use official installer.",
    trustSafetyNotes: "Set a strong local superuser password and restrict network bindings.",
    sourceUrl: "https://www.postgresql.org/download/",
    prerequisites: [
      "Homebrew available and brew services enabled.",
      "Disk space available for local database data directory."
    ],
    verifyCommand: "psql --version",
    rollbackCommand: "brew services stop postgresql@16 && brew uninstall postgresql@16",
    verifiedPlatforms: ["macOS", "Linux", "Windows"],
    ...governanceDefaults
  },
  {
    id: "redis-db",
    name: "Redis",
    category: "Databases",
    command: "brew install redis && brew services start redis",
    description: "Install Redis for caching, queues, and ephemeral state during development.",
    platformNotes: "Homebrew command for macOS/Linux; Windows can use WSL or Redis Stack package.",
    trustSafetyNotes: "Disable unauthenticated remote access and configure persistence intentionally.",
    sourceUrl: "https://redis.io/docs/latest/operate/oss_and_stack/install/install-redis/",
    prerequisites: [
      "Homebrew installed and brew services available.",
      "Local ports and persistence directory available for Redis."
    ],
    verifyCommand: "redis-server --version",
    rollbackCommand: "brew services stop redis && brew uninstall redis",
    verifiedPlatforms: ["macOS", "Linux", "Windows"],
    ...governanceDefaults
  },
  {
    id: "terraform-cli",
    name: "Terraform CLI",
    category: "Cloud & Infra",
    command: "brew install terraform",
    description: "Install Terraform CLI for infrastructure-as-code planning and provisioning workflows.",
    platformNotes: "Homebrew command for macOS/Linux; Windows can use winget or Chocolatey.",
    trustSafetyNotes: "Pin provider versions and review state backend configuration before apply operations.",
    sourceUrl: "https://developer.hashicorp.com/terraform/tutorials/aws-get-started/install-cli",
    prerequisites: [
      "Homebrew installed on macOS/Linux.",
      "Shell environment with write permissions for package manager operations."
    ],
    verifyCommand: "terraform version",
    rollbackCommand: "brew uninstall terraform",
    verifiedPlatforms: ["macOS", "Linux", "Windows"],
    ...governanceDefaults
  },
  {
    id: "kubectl-cli",
    name: "kubectl",
    category: "Cloud & Infra",
    command: "brew install kubectl",
    description: "Install kubectl to inspect and manage Kubernetes clusters from the terminal.",
    platformNotes: "Homebrew command for macOS/Linux; Windows can use winget or native binary install.",
    trustSafetyNotes: "Validate current kubeconfig context before running mutating cluster commands.",
    sourceUrl: "https://kubernetes.io/docs/tasks/tools/",
    prerequisites: [
      "Homebrew installed on macOS/Linux.",
      "A valid kubeconfig file if you intend to connect to remote clusters."
    ],
    verifyCommand: "kubectl version --client",
    rollbackCommand: "brew uninstall kubectl",
    verifiedPlatforms: ["macOS", "Linux", "Windows"],
    ...governanceDefaults
  },
  {
    id: "helm-cli",
    name: "Helm",
    category: "Cloud & Infra",
    command: "brew install helm",
    description: "Install Helm package manager for deploying and versioning Kubernetes applications.",
    platformNotes: "Homebrew command for macOS/Linux; Windows can use winget or Chocolatey.",
    trustSafetyNotes: "Review chart sources and values files before applying to production clusters.",
    sourceUrl: "https://helm.sh/docs/intro/install/",
    prerequisites: [
      "Homebrew installed on macOS/Linux.",
      "kubectl configured if Helm commands will target a live cluster."
    ],
    verifyCommand: "helm version",
    rollbackCommand: "brew uninstall helm",
    verifiedPlatforms: ["macOS", "Linux", "Windows"],
    ...governanceDefaults
  },
  {
    id: "aws-cli-v2",
    name: "AWS CLI v2",
    category: "Cloud & Infra",
    command: "brew install awscli",
    description: "Install AWS CLI v2 for scripting and operating AWS services from local terminals.",
    platformNotes: "Homebrew command for macOS/Linux; Windows can use MSI installer or winget.",
    trustSafetyNotes: "Use least-privileged IAM credentials and avoid persisting long-lived secrets in shell history.",
    sourceUrl: "https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html",
    prerequisites: [
      "Homebrew installed on macOS/Linux.",
      "AWS account credentials prepared if you plan to run authenticated commands."
    ],
    verifyCommand: "aws --version",
    rollbackCommand: "brew uninstall awscli",
    verifiedPlatforms: ["macOS", "Linux", "Windows"],
    ...governanceDefaults
  },
  {
    id: "azure-cli",
    name: "Azure CLI",
    category: "Cloud & Infra",
    command: "brew install azure-cli",
    description: "Install Azure CLI for provisioning, deployment, and operational scripting in Azure.",
    platformNotes: "Homebrew command for macOS/Linux; Windows can use MSI installer or winget.",
    trustSafetyNotes: "Use tenant-scoped least privilege roles and clear stale login sessions on shared machines.",
    sourceUrl: "https://learn.microsoft.com/cli/azure/install-azure-cli-macos",
    prerequisites: [
      "Homebrew installed on macOS/Linux.",
      "An Azure tenant/account available if you plan to authenticate with az login."
    ],
    verifyCommand: "az version",
    rollbackCommand: "brew uninstall azure-cli",
    verifiedPlatforms: ["macOS", "Linux", "Windows"],
    ...governanceDefaults
  },
  {
    id: "gcloud-cli",
    name: "Google Cloud CLI",
    category: "Cloud & Infra",
    command: "brew install --cask google-cloud-sdk",
    description:
      "Install Google Cloud CLI for managing GCP services, IAM, and deployment workflows.",
    platformNotes:
      "Homebrew cask shown for macOS; Linux and Windows use official package installers.",
    trustSafetyNotes:
      "Authenticate with least-privileged service accounts and rotate credentials on shared hosts.",
    sourceUrl: "https://cloud.google.com/sdk/docs/install",
    prerequisites: [
      "Homebrew installed on macOS.",
      "Google Cloud account or organization access if you plan to authenticate with gcloud auth."
    ],
    verifyCommand: "gcloud --version",
    rollbackCommand: "brew uninstall --cask google-cloud-sdk",
    verifiedPlatforms: ["macOS", "Linux", "Windows"],
    ...governanceDefaults
  },
  {
    id: "doctl-cli",
    name: "DigitalOcean CLI",
    category: "Cloud & Infra",
    command: "brew install doctl",
    description: "Install doctl for provisioning and operating DigitalOcean resources from scripts.",
    platformNotes: "Homebrew command for macOS/Linux; Windows can use Scoop or direct binary installs.",
    trustSafetyNotes:
      "Use scoped API tokens and avoid storing access tokens in shell history or committed files.",
    sourceUrl: "https://docs.digitalocean.com/reference/doctl/how-to/install/",
    prerequisites: [
      "Homebrew installed on macOS/Linux.",
      "DigitalOcean API token prepared for authenticated account operations."
    ],
    verifyCommand: "doctl version",
    rollbackCommand: "brew uninstall doctl",
    verifiedPlatforms: ["macOS", "Linux", "Windows"],
    ...governanceDefaults
  },
  {
    id: "flyctl-cli",
    name: "Fly.io CLI",
    category: "Cloud & Infra",
    command: "brew install flyctl",
    description: "Install Fly.io CLI for deploying, scaling, and managing Fly Machines and apps.",
    platformNotes: "Homebrew command for macOS/Linux; Windows can use Scoop or MSI installer.",
    trustSafetyNotes:
      "Confirm app and organization targets before deploy commands to prevent cross-environment changes.",
    sourceUrl: "https://fly.io/docs/hands-on/install-flyctl/",
    prerequisites: [
      "Homebrew installed on macOS/Linux.",
      "Fly.io account access available if you plan to run authenticated deploys."
    ],
    verifyCommand: "flyctl version",
    rollbackCommand: "brew uninstall flyctl",
    verifiedPlatforms: ["macOS", "Linux", "Windows"],
    ...governanceDefaults
  },
  {
    id: "pulumi-cli",
    name: "Pulumi CLI",
    category: "Cloud & Infra",
    command: "brew install pulumi/tap/pulumi",
    description: "Install Pulumi CLI for infrastructure-as-code stacks with reusable cloud components.",
    platformNotes: "Homebrew tap command for macOS/Linux; Windows can use winget or MSI installer.",
    trustSafetyNotes:
      "Use managed state backends with encryption and enforce review on stack config changes.",
    sourceUrl: "https://www.pulumi.com/docs/install/",
    prerequisites: [
      "Homebrew installed on macOS/Linux.",
      "Cloud credentials configured for the providers used in Pulumi stacks."
    ],
    verifyCommand: "pulumi version",
    rollbackCommand: "brew uninstall pulumi",
    verifiedPlatforms: ["macOS", "Linux", "Windows"],
    ...governanceDefaults
  },
  {
    id: "ansible-cli",
    name: "Ansible",
    category: "Cloud & Infra",
    command: "brew install ansible",
    description: "Install Ansible automation tooling for configuration management and remote orchestration.",
    platformNotes: "Homebrew command for macOS/Linux; Windows users can run Ansible from WSL.",
    trustSafetyNotes:
      "Run playbooks against audited inventories and avoid embedding plaintext secrets in repos.",
    sourceUrl: "https://docs.ansible.com/ansible/latest/installation_guide/intro_installation.html",
    prerequisites: [
      "Homebrew installed on macOS/Linux.",
      "SSH access and inventory definitions prepared before running playbooks."
    ],
    verifyCommand: "ansible --version",
    rollbackCommand: "brew uninstall ansible",
    verifiedPlatforms: ["macOS", "Linux", "Windows"],
    ...governanceDefaults
  }
];

assertValidInstallerScriptMetadata(installerScripts);
