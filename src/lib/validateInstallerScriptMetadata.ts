import type {
  InstallerScript,
  VerificationStatus,
  VerifiedPlatform
} from "../types";
import { validateInstallerCommandPreflight } from "./validateInstallerCommandPreflight";

export type InstallerScriptValidationIssue = {
  index: number;
  field: string;
  rule: string;
  suggestion: string;
  received: unknown;
};

export type InstallerScriptValidationOptions = {
  staleThresholdDays?: number;
  now?: Date;
};

export const DEFAULT_STALE_VERIFICATION_THRESHOLD_DAYS = 90;

const REQUIRED_STRING_FIELDS: Array<
  Exclude<keyof InstallerScript, "prerequisites" | "verifiedPlatforms">
> = [
  "id",
  "name",
  "category",
  "command",
  "description",
  "platformNotes",
  "trustSafetyNotes",
  "sourceUrl",
  "verifyCommand",
  "rollbackCommand",
  "maintainer",
  "lastVerifiedAt",
  "verificationStatus"
];

const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ALLOWED_VERIFICATION_STATUSES = new Set<VerificationStatus>(["verified", "stale"]);
const ALLOWED_VERIFIED_PLATFORMS = new Set<VerifiedPlatform>(["macOS", "Linux", "Windows"]);
const MS_PER_DAY = 24 * 60 * 60 * 1000;

function validateRequiredStringArrayField(
  issues: InstallerScriptValidationIssue[],
  index: number,
  field: "prerequisites" | "verifiedPlatforms",
  received: unknown,
  emptySuggestion: string,
  blankEntrySuggestion: string
): void {
  if (!Array.isArray(received) || received.length === 0) {
    issues.push({
      index,
      field,
      rule: "required non-empty string array",
      suggestion: emptySuggestion,
      received
    });
    return;
  }

  received.forEach((entry, entryIndex) => {
    if (typeof entry !== "string" || entry.trim().length === 0) {
      issues.push({
        index,
        field: `${field}[${entryIndex}]`,
        rule: "required non-empty string",
        suggestion: blankEntrySuggestion,
        received: entry
      });
    }
  });
}

function parseDate(value: string): Date | null {
  const parsedDate = new Date(value);
  if (Number.isNaN(parsedDate.getTime())) {
    return null;
  }
  return parsedDate;
}

export function validateInstallerScriptMetadata(
  scripts: InstallerScript[],
  options: InstallerScriptValidationOptions = {}
): InstallerScriptValidationIssue[] {
  const issues: InstallerScriptValidationIssue[] = [];
  const idToFirstIndex = new Map<string, number>();
  const now = options.now ?? new Date();
  const staleThresholdDays =
    options.staleThresholdDays ?? DEFAULT_STALE_VERIFICATION_THRESHOLD_DAYS;

  scripts.forEach((script, index) => {
    REQUIRED_STRING_FIELDS.forEach((field) => {
      const value = script[field];
      const isNonEmptyString = typeof value === "string" && value.trim().length > 0;

      if (!isNonEmptyString) {
        issues.push({
          index,
          field,
          rule: "required non-empty string",
          suggestion: `Provide a non-empty string for "${field}".`,
          received: value
        });
      }
    });

    if (typeof script.command === "string" && script.command.trim().length > 0) {
      const commandPreflightResult = validateInstallerCommandPreflight(script.command);

      if (commandPreflightResult.status === "fail") {
        issues.push({
          index,
          field: "command",
          rule: "preflight-safe installer command shape",
          suggestion:
            commandPreflightResult.warning ??
            'Use an approved launcher command and deterministic chaining ("&&" or "|").',
          received: script.command
        });
      }
    }

    validateRequiredStringArrayField(
      issues,
      index,
      "prerequisites",
      script.prerequisites,
      'Provide at least one prerequisite entry in "prerequisites".',
      "Replace blank prerequisite entries with actionable setup requirements."
    );

    validateRequiredStringArrayField(
      issues,
      index,
      "verifiedPlatforms",
      script.verifiedPlatforms,
      'Provide at least one supported platform in "verifiedPlatforms".',
      "Replace blank platform entries with supported values (macOS, Linux, Windows)."
    );

    if (Array.isArray(script.verifiedPlatforms)) {
      script.verifiedPlatforms.forEach((platform, platformIndex) => {
        if (
          typeof platform === "string" &&
          platform.trim().length > 0 &&
          !ALLOWED_VERIFIED_PLATFORMS.has(platform as VerifiedPlatform)
        ) {
          issues.push({
            index,
            field: `verifiedPlatforms[${platformIndex}]`,
            rule: "supported platform value (macOS|Linux|Windows)",
            suggestion: 'Use one of: "macOS", "Linux", "Windows".',
            received: platform
          });
        }
      });
    }

    const hasSupportedVerificationStatus =
      typeof script.verificationStatus === "string" &&
      ALLOWED_VERIFICATION_STATUSES.has(script.verificationStatus as VerificationStatus);

    if (!hasSupportedVerificationStatus) {
      issues.push({
        index,
        field: "verificationStatus",
        rule: "supported value (verified|stale)",
        suggestion: 'Use "verified" or "stale".',
        received: script.verificationStatus
      });
    }

    const parsedLastVerifiedAt =
      typeof script.lastVerifiedAt === "string" && script.lastVerifiedAt.trim().length > 0
        ? parseDate(script.lastVerifiedAt)
        : null;

    if (
      typeof script.lastVerifiedAt === "string" &&
      script.lastVerifiedAt.trim().length > 0 &&
      parsedLastVerifiedAt === null
    ) {
      issues.push({
        index,
        field: "lastVerifiedAt",
        rule: "valid date string",
        suggestion: 'Use an ISO-8601 date/time string (for example: "2026-04-01T00:00:00.000Z").',
        received: script.lastVerifiedAt
      });
    }

    if (parsedLastVerifiedAt !== null && parsedLastVerifiedAt.getTime() > now.getTime()) {
      issues.push({
        index,
        field: "lastVerifiedAt",
        rule: "must not be in the future",
        suggestion: "Use the most recent real verification timestamp.",
        received: script.lastVerifiedAt
      });
    }

    if (parsedLastVerifiedAt !== null && hasSupportedVerificationStatus) {
      const ageInDays = (now.getTime() - parsedLastVerifiedAt.getTime()) / MS_PER_DAY;
      const expectedStatus: VerificationStatus =
        ageInDays > staleThresholdDays ? "stale" : "verified";

      if (script.verificationStatus !== expectedStatus) {
        issues.push({
          index,
          field: "verificationStatus",
          rule: `must match ${staleThresholdDays}-day freshness window`,
          suggestion: `Set "verificationStatus" to "${expectedStatus}" for this "lastVerifiedAt" value.`,
          received: script.verificationStatus
        });
      }
    }

    if (typeof script.id === "string" && script.id.trim().length > 0) {
      if (!ID_PATTERN.test(script.id)) {
        issues.push({
          index,
          field: "id",
          rule: "kebab-case pattern",
          suggestion: 'Use lowercase letters/numbers and "-" only (for example: "python-pipx").',
          received: script.id
        });
      }

      const firstIndex = idToFirstIndex.get(script.id);
      if (firstIndex !== undefined) {
        issues.push({
          index,
          field: "id (uniqueness)",
          rule: "unique id across all scripts",
          suggestion: `Change "id" to a unique value; first seen at index ${firstIndex}.`,
          received: script.id
        });
      } else {
        idToFirstIndex.set(script.id, index);
      }
    }

    if (typeof script.sourceUrl === "string" && script.sourceUrl.trim().length > 0) {
      try {
        const parsed = new URL(script.sourceUrl);
        if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
          issues.push({
            index,
            field: "sourceUrl",
            rule: "http/https URL",
            suggestion: 'Use an official documentation URL starting with "https://".',
            received: script.sourceUrl
          });
        }
      } catch {
        issues.push({
          index,
          field: "sourceUrl",
          rule: "http/https URL",
          suggestion: 'Use an official documentation URL starting with "https://".',
          received: script.sourceUrl
        });
      }
    }
  });

  return issues;
}

export function formatInstallerScriptValidationIssues(
  issues: InstallerScriptValidationIssue[]
): string {
  return issues
    .map((issue, index) => {
      const safeValue = JSON.stringify(issue.received);
      return `${index + 1}. scripts[${issue.index}].${issue.field}: ${issue.rule}. Received ${safeValue}. ${issue.suggestion}`;
    })
    .join("\n");
}

export function assertValidInstallerScriptMetadata(
  scripts: InstallerScript[],
  options: InstallerScriptValidationOptions = {}
): void {
  const issues = validateInstallerScriptMetadata(scripts, options);
  if (issues.length === 0) {
    return;
  }

  throw new Error(
    [
      "Invalid installer script metadata detected.",
      "Fix the following entries before publish/use:",
      formatInstallerScriptValidationIssues(issues)
    ].join("\n")
  );
}
