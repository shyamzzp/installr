import type { InstallerScript } from "../types";
import {
  getScriptLastVerifiedTimestamp,
  getScriptVerificationStatus,
  UNKNOWN_FILTER_OPTION
} from "./filterScripts";

export type TrustStateTone = "verified" | "stale" | "unknown";

export type TrustStateViewModel = {
  badgeLabel: string;
  badgeTone: TrustStateTone;
  freshnessLabel: string;
};

function formatRelativeDays(ageInDays: number): string {
  if (ageInDays <= 0) {
    return "today";
  }

  if (ageInDays === 1) {
    return "1 day ago";
  }

  return `${ageInDays} days ago`;
}

function formatIsoDate(timestamp: number): string {
  return new Date(timestamp).toISOString().slice(0, 10);
}

export function getTrustStateViewModel(
  script: InstallerScript,
  options: { now?: Date } = {}
): TrustStateViewModel {
  const status = getScriptVerificationStatus(script);
  const now = options.now ?? new Date();
  const lastVerifiedTimestamp = getScriptLastVerifiedTimestamp(script);

  if (status === UNKNOWN_FILTER_OPTION || lastVerifiedTimestamp === null) {
    return {
      badgeLabel: "Unknown",
      badgeTone: "unknown",
      freshnessLabel: "Verification metadata unavailable. Re-validate before running."
    };
  }

  if (lastVerifiedTimestamp > now.getTime()) {
    return {
      badgeLabel: "Unknown",
      badgeTone: "unknown",
      freshnessLabel: "Verification timestamp is in the future. Re-validate before running."
    };
  }

  const ageInDays = Math.floor((now.getTime() - lastVerifiedTimestamp) / (24 * 60 * 60 * 1000));
  const dateLabel = formatIsoDate(lastVerifiedTimestamp);
  const ageLabel = formatRelativeDays(ageInDays);

  if (status === "verified") {
    return {
      badgeLabel: "Verified",
      badgeTone: "verified",
      freshnessLabel: `Last verified ${dateLabel} (${ageLabel}).`
    };
  }

  return {
    badgeLabel: "Stale",
    badgeTone: "stale",
    freshnessLabel: `Last verified ${dateLabel} (${ageLabel}). Re-verify this script before use.`
  };
}
