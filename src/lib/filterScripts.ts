import type { InstallerScript } from "../types";

export const ALL_FILTER_OPTION = "All";
export const UNKNOWN_FILTER_OPTION = "Unknown";
export const NAME_SORT_OPTION = "Name (A-Z)";
export const TRUST_STATE_SORT_OPTION = "Trust state";
export const LAST_VERIFIED_SORT_OPTION = "Last verified (newest)";

const SUPPORTED_VERIFICATION_STATUSES = new Set(["verified", "stale"]);
const TRUST_STATE_PRIORITY = new Map<string, number>([
  ["verified", 0],
  ["stale", 1],
  [UNKNOWN_FILTER_OPTION, 2]
]);

export type ScriptFilters = {
  searchQuery: string;
  selectedCategory: string;
  selectedPlatform: string;
  selectedVerificationStatus: string;
};

export type ScriptSortOption =
  | typeof NAME_SORT_OPTION
  | typeof TRUST_STATE_SORT_OPTION
  | typeof LAST_VERIFIED_SORT_OPTION;

const LEGACY_PLATFORM_RULES: Array<{ label: string; pattern: RegExp }> = [
  { label: "macOS", pattern: /\bmacos\b/i },
  { label: "Linux", pattern: /\blinux\b/i },
  { label: "Windows", pattern: /\bwindows?\b/i },
  { label: "WSL", pattern: /\bwsl\b/i }
];

function uniqueSorted(values: string[]): string[] {
  return Array.from(new Set(values)).sort((a, b) => a.localeCompare(b));
}

export function getScriptPlatforms(script: InstallerScript): string[] {
  if (Array.isArray(script.verifiedPlatforms) && script.verifiedPlatforms.length > 0) {
    const normalizedPlatforms = script.verifiedPlatforms
      .map((platform) => platform.trim())
      .filter((platform) => platform.length > 0);

    if (normalizedPlatforms.length > 0) {
      return uniqueSorted(normalizedPlatforms);
    }
  }

  const fallbackPlatforms = LEGACY_PLATFORM_RULES.filter((rule) =>
    rule.pattern.test(script.platformNotes)
  ).map((rule) => rule.label);

  if (fallbackPlatforms.length > 0) {
    return uniqueSorted(fallbackPlatforms);
  }

  return [UNKNOWN_FILTER_OPTION];
}

export function getScriptVerificationStatus(script: InstallerScript): string {
  const normalizedStatus = script.verificationStatus?.trim().toLowerCase();
  if (!normalizedStatus || !SUPPORTED_VERIFICATION_STATUSES.has(normalizedStatus)) {
    return UNKNOWN_FILTER_OPTION;
  }

  const lastVerifiedTimestamp = getScriptLastVerifiedTimestamp(script);
  if (lastVerifiedTimestamp === null) {
    return UNKNOWN_FILTER_OPTION;
  }

  return normalizedStatus;
}

export function getScriptLastVerifiedTimestamp(script: InstallerScript): number | null {
  const normalizedLastVerifiedAt = script.lastVerifiedAt?.trim();
  if (!normalizedLastVerifiedAt) {
    return null;
  }

  const parsedTimestamp = Date.parse(normalizedLastVerifiedAt);
  if (Number.isNaN(parsedTimestamp)) {
    return null;
  }

  return parsedTimestamp;
}

export function getPlatformFilterOptions(scripts: InstallerScript[]): string[] {
  const values = scripts.flatMap((script) => getScriptPlatforms(script));
  return [ALL_FILTER_OPTION, ...uniqueSorted(values)];
}

export function getVerificationStatusFilterOptions(
  scripts: InstallerScript[]
): string[] {
  const values = scripts.map((script) => getScriptVerificationStatus(script));
  return [ALL_FILTER_OPTION, ...uniqueSorted(values)];
}

export function filterInstallerScripts(
  scripts: InstallerScript[],
  {
    searchQuery,
    selectedCategory,
    selectedPlatform,
    selectedVerificationStatus
  }: ScriptFilters
): InstallerScript[] {
  const normalizedQuery = searchQuery.trim().toLowerCase();

  return scripts.filter((script) => {
    const matchesCategory =
      selectedCategory === ALL_FILTER_OPTION || script.category === selectedCategory;
    const matchesPlatform =
      selectedPlatform === ALL_FILTER_OPTION ||
      getScriptPlatforms(script).includes(selectedPlatform);
    const matchesVerificationStatus =
      selectedVerificationStatus === ALL_FILTER_OPTION ||
      getScriptVerificationStatus(script) === selectedVerificationStatus;

    if (!matchesCategory || !matchesPlatform || !matchesVerificationStatus) {
      return false;
    }

    if (!normalizedQuery) {
      return true;
    }

    const searchableText = [
      script.name,
      script.category,
      script.description,
      script.command,
      getScriptPlatforms(script).join(" "),
      getScriptVerificationStatus(script)
    ]
      .join(" ")
      .toLowerCase();

    return searchableText.includes(normalizedQuery);
  });
}

function compareByName(left: InstallerScript, right: InstallerScript): number {
  return left.name.localeCompare(right.name);
}

export function sortInstallerScripts(
  scripts: InstallerScript[],
  selectedSort: ScriptSortOption
): InstallerScript[] {
  return [...scripts].sort((left, right) => {
    if (selectedSort === NAME_SORT_OPTION) {
      return compareByName(left, right);
    }

    if (selectedSort === LAST_VERIFIED_SORT_OPTION) {
      const leftTimestamp = getScriptLastVerifiedTimestamp(left);
      const rightTimestamp = getScriptLastVerifiedTimestamp(right);

      if (leftTimestamp !== rightTimestamp) {
        if (leftTimestamp === null) {
          return 1;
        }
        if (rightTimestamp === null) {
          return -1;
        }
        return rightTimestamp - leftTimestamp;
      }

      return compareByName(left, right);
    }

    const leftStatus = getScriptVerificationStatus(left);
    const rightStatus = getScriptVerificationStatus(right);
    const leftPriority = TRUST_STATE_PRIORITY.get(leftStatus) ?? TRUST_STATE_PRIORITY.size;
    const rightPriority = TRUST_STATE_PRIORITY.get(rightStatus) ?? TRUST_STATE_PRIORITY.size;

    if (leftPriority !== rightPriority) {
      return leftPriority - rightPriority;
    }

    const leftTimestamp = getScriptLastVerifiedTimestamp(left);
    const rightTimestamp = getScriptLastVerifiedTimestamp(right);
    if (leftTimestamp !== rightTimestamp) {
      if (leftTimestamp === null) {
        return 1;
      }
      if (rightTimestamp === null) {
        return -1;
      }
      return rightTimestamp - leftTimestamp;
    }

    return compareByName(left, right);
  });
}
