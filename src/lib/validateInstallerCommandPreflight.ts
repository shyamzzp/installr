export type InstallerCommandPreflightStatus = "pass" | "fail";

export type InstallerCommandPreflightResult = {
  status: InstallerCommandPreflightStatus;
  warning: string | null;
  launcher: string | null;
  normalizedCommand: string;
};

const ALLOWED_LAUNCHERS = new Set([
  "ansible",
  "apt",
  "apt-get",
  "aws",
  "az",
  "bash",
  "brew",
  "choco",
  "colima",
  "corepack",
  "curl",
  "deno",
  "dnf",
  "docker",
  "doctl",
  "flyctl",
  "gcloud",
  "gh",
  "helm",
  "kubectl",
  "npm",
  "npx",
  "pacman",
  "pip",
  "pip3",
  "pipx",
  "pnpm",
  "powershell",
  "pulumi",
  "pwsh",
  "python",
  "python3",
  "sh",
  "terraform",
  "uv",
  "wget",
  "winget",
  "yum",
  "yarn",
  "zsh"
]);

const ENV_ASSIGNMENT_TOKEN_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*=.+$/;
const CURL_PIPE_TARGET_PATTERN = /\|\s*(sh|bash|zsh|python|python3|pwsh|powershell)(\s|$)/;

function fail(
  normalizedCommand: string,
  warning: string,
  launcher: string | null = null
): InstallerCommandPreflightResult {
  return {
    status: "fail",
    warning,
    launcher,
    normalizedCommand
  };
}

function hasBalancedQuotes(command: string): boolean {
  let singleQuoteOpen = false;
  let doubleQuoteOpen = false;
  let escapingNext = false;

  for (const character of command) {
    if (escapingNext) {
      escapingNext = false;
      continue;
    }

    if (character === "\\") {
      escapingNext = true;
      continue;
    }

    if (character === "'" && !doubleQuoteOpen) {
      singleQuoteOpen = !singleQuoteOpen;
      continue;
    }

    if (character === '"' && !singleQuoteOpen) {
      doubleQuoteOpen = !doubleQuoteOpen;
    }
  }

  return !singleQuoteOpen && !doubleQuoteOpen;
}

function parseCommandLauncher(command: string): string | null {
  const firstCommandSegment = command.split(/&&|\|/)[0]?.trim() ?? "";
  if (firstCommandSegment.length === 0) {
    return null;
  }

  const tokens = firstCommandSegment.split(/\s+/).filter((token) => token.length > 0);
  let tokenIndex = 0;

  while (
    tokenIndex < tokens.length &&
    ENV_ASSIGNMENT_TOKEN_PATTERN.test(tokens[tokenIndex])
  ) {
    tokenIndex += 1;
  }

  while (tokenIndex < tokens.length && tokens[tokenIndex] === "sudo") {
    tokenIndex += 1;
    while (tokenIndex < tokens.length && tokens[tokenIndex].startsWith("-")) {
      tokenIndex += 1;
    }
  }

  return tokenIndex < tokens.length ? tokens[tokenIndex] : null;
}

export function validateInstallerCommandPreflight(
  command: string
): InstallerCommandPreflightResult {
  const normalizedCommand = command.trim();

  if (normalizedCommand.length === 0) {
    return fail(
      normalizedCommand,
      "Command is empty. Add a non-empty install command before showing copy/run guidance."
    );
  }

  if (normalizedCommand.includes("\n") || normalizedCommand.includes("\r")) {
    return fail(
      normalizedCommand,
      "Only single-line commands are supported. Remove newlines from this installer command."
    );
  }

  if (!hasBalancedQuotes(normalizedCommand)) {
    return fail(
      normalizedCommand,
      "Detected unbalanced quotes. Ensure all single and double quotes are properly closed."
    );
  }

  if (normalizedCommand.includes("`") || normalizedCommand.includes("$(")) {
    return fail(
      normalizedCommand,
      "Command substitution is not allowed in catalog commands. Replace dynamic subshell execution with explicit arguments."
    );
  }

  if (normalizedCommand.startsWith("&&") || normalizedCommand.startsWith("|")) {
    return fail(
      normalizedCommand,
      'Command cannot start with "&&" or "|". Begin with an allowed launcher command.'
    );
  }

  if (normalizedCommand.endsWith("&&") || normalizedCommand.endsWith("|")) {
    return fail(
      normalizedCommand,
      'Command cannot end with "&&" or "|". Complete the trailing command segment.'
    );
  }

  if (
    normalizedCommand.includes(";") ||
    normalizedCommand.includes("||") ||
    /(^|[^&])&([^&]|$)/.test(normalizedCommand)
  ) {
    return fail(
      normalizedCommand,
      'Unsupported chain operator detected. Use deterministic chaining with "&&" or a pipe with "|".'
    );
  }

  if (/&&\s*&&/.test(normalizedCommand) || /\|\s*\|/.test(normalizedCommand)) {
    return fail(
      normalizedCommand,
      "Malformed chaining detected. Remove empty command segments between operators."
    );
  }

  const launcher = parseCommandLauncher(normalizedCommand);
  if (launcher === null || !ALLOWED_LAUNCHERS.has(launcher)) {
    return fail(
      normalizedCommand,
      'Launcher is not in the allowed install-command patterns. Use one of the approved launchers (for example: brew, npx, python3, corepack, curl).',
      launcher
    );
  }

  if (
    (launcher === "curl" || launcher === "wget") &&
    !CURL_PIPE_TARGET_PATTERN.test(normalizedCommand)
  ) {
    return fail(
      normalizedCommand,
      "curl/wget installer commands must pipe to an explicit interpreter (sh, bash, zsh, python3, pwsh, or powershell).",
      launcher
    );
  }

  return {
    status: "pass",
    warning: null,
    launcher,
    normalizedCommand
  };
}
