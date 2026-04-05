import type { InstallerScript } from "../types";

export const installerScripts: InstallerScript[] = [
  {
    id: "paperclip-onboard",
    name: "Paperclip",
    category: "Developer Tools",
    command: "npx paperclipai onboard --yes",
    description: "Bootstrap and onboard a local Paperclip workspace with defaults.",
    platformNotes: "Works on macOS, Linux, and Windows with Node.js 18+.",
    trustSafetyNotes: "Review package source and lock Node version before production rollout."
  },
  {
    id: "python-pipx",
    name: "Python via pipx",
    category: "Python",
    command: "python3 -m pip install --user pipx && pipx ensurepath",
    description: "Install pipx to run isolated Python CLI tools without polluting global env.",
    platformNotes: "macOS/Linux native; on Windows run in PowerShell with python launcher.",
    trustSafetyNotes: "Use trusted package indexes and verify package publishers before install."
  },
  {
    id: "bun-installer",
    name: "Bun",
    category: "JavaScript Runtime",
    command: "curl -fsSL https://bun.sh/install | bash",
    description: "Install Bun runtime and package manager for fast JS tooling workflows.",
    platformNotes: "Supports macOS/Linux; Windows support available via WSL.",
    trustSafetyNotes: "Pipe-to-shell scripts should be reviewed or pinned to trusted release checksums."
  },
  {
    id: "uv-python",
    name: "uv",
    category: "Python",
    command: "curl -LsSf https://astral.sh/uv/install.sh | sh",
    description: "Install uv for ultra-fast Python project and environment management.",
    platformNotes: "macOS/Linux supported directly; Windows uses PowerShell installer.",
    trustSafetyNotes: "Validate installer URL and run in a non-privileged shell session."
  }
];
