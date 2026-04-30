import type { InstallerScript } from "../types";
import {
  DEFAULT_STALE_VERIFICATION_THRESHOLD_DAYS,
  validateInstallerScriptMetadata
} from "./validateInstallerScriptMetadata";

export type CatalogVerificationFailure = {
  field: string;
  rule: string;
  suggestion: string;
  received: unknown;
};

export type CatalogVerificationStatus = "verified" | "stale" | "failed";

export type GovernedScriptMetadataSnapshot = {
  command: string;
  sourceUrl: string;
  verifyCommand: string;
  rollbackCommand: string;
  maintainer: string;
  lastVerifiedAt: string;
  verifiedPlatforms: string[];
  verificationStatus: string;
};

export type CatalogVerificationEntry = {
  catalogIndex: number;
  id: string;
  name: string;
  category: string;
  status: CatalogVerificationStatus;
  reason: string;
  failures: CatalogVerificationFailure[];
  governedMetadata: GovernedScriptMetadataSnapshot;
};

export type CatalogVerificationSummary = {
  totalEntries: number;
  verifiedEntries: number;
  staleEntries: number;
  failedEntries: number;
  totalFailures: number;
  status: "pass" | "fail";
};

export type CatalogMetadataParitySnapshot = {
  totalEntries: number;
  catalogIds: string[];
  categoryLabels: string[];
  categoryMembership: Array<{
    category: string;
    ids: string[];
  }>;
  governedMetadataFields: Array<keyof GovernedScriptMetadataSnapshot>;
};

export type CatalogVerificationReport = {
  schemaVersion: "1.1";
  generatedAt: string;
  referenceNow: string;
  staleThresholdDays: number;
  summary: CatalogVerificationSummary;
  metadataParity: CatalogMetadataParitySnapshot;
  entries: CatalogVerificationEntry[];
};

export type CatalogVerificationOptions = {
  referenceNow: Date;
  generatedAt?: Date;
  staleThresholdDays?: number;
};

function stringifyReceived(value: unknown): string {
  if (value === undefined) {
    return "undefined";
  }

  const encoded = JSON.stringify(value);
  return encoded ?? String(value);
}

function compareFailures(a: CatalogVerificationFailure, b: CatalogVerificationFailure): number {
  return (
    a.field.localeCompare(b.field) ||
    a.rule.localeCompare(b.rule) ||
    stringifyReceived(a.received).localeCompare(stringifyReceived(b.received))
  );
}

function buildGovernedMetadataSnapshot(script: InstallerScript): GovernedScriptMetadataSnapshot {
  return {
    command: script.command,
    sourceUrl: script.sourceUrl,
    verifyCommand: script.verifyCommand,
    rollbackCommand: script.rollbackCommand,
    maintainer: script.maintainer,
    lastVerifiedAt: script.lastVerifiedAt,
    verifiedPlatforms: [...script.verifiedPlatforms],
    verificationStatus: script.verificationStatus
  };
}

export function verifyInstallerCatalog(
  scripts: InstallerScript[],
  options: CatalogVerificationOptions
): CatalogVerificationReport {
  const referenceNowMs = options.referenceNow.getTime();
  if (Number.isNaN(referenceNowMs)) {
    throw new Error("Invalid referenceNow date supplied to verifyInstallerCatalog.");
  }

  const generatedAt = options.generatedAt ?? new Date();
  const generatedAtMs = generatedAt.getTime();
  if (Number.isNaN(generatedAtMs)) {
    throw new Error("Invalid generatedAt date supplied to verifyInstallerCatalog.");
  }

  const staleThresholdDays =
    options.staleThresholdDays ?? DEFAULT_STALE_VERIFICATION_THRESHOLD_DAYS;

  const issues = validateInstallerScriptMetadata(scripts, {
    now: options.referenceNow,
    staleThresholdDays
  });

  const issuesByIndex = new Map<number, CatalogVerificationFailure[]>();
  for (const issue of issues) {
    const failures = issuesByIndex.get(issue.index) ?? [];
    failures.push({
      field: issue.field,
      rule: issue.rule,
      suggestion: issue.suggestion,
      received: issue.received
    });
    issuesByIndex.set(issue.index, failures);
  }

  const entries = scripts
    .map((script, index): CatalogVerificationEntry => {
      const failures = [...(issuesByIndex.get(index) ?? [])].sort(compareFailures);

      if (failures.length > 0) {
        return {
          catalogIndex: index,
          id: script.id,
          name: script.name,
          category: script.category,
          status: "failed",
          reason: `Metadata validation failed (${failures.length} issue${failures.length === 1 ? "" : "s"}).`,
          failures,
          governedMetadata: buildGovernedMetadataSnapshot(script)
        };
      }

      if (script.verificationStatus === "stale") {
        return {
          catalogIndex: index,
          id: script.id,
          name: script.name,
          category: script.category,
          status: "stale",
          reason: `Verification age exceeds ${staleThresholdDays}-day freshness threshold.`,
          failures: [],
          governedMetadata: buildGovernedMetadataSnapshot(script)
        };
      }

      return {
        catalogIndex: index,
        id: script.id,
        name: script.name,
        category: script.category,
        status: "verified",
        reason: "All catalog checks passed.",
        failures: [],
        governedMetadata: buildGovernedMetadataSnapshot(script)
      };
    })
    .sort((a, b) => a.id.localeCompare(b.id) || a.catalogIndex - b.catalogIndex);

  const summary = entries.reduce<CatalogVerificationSummary>(
    (accumulator, entry) => {
      accumulator.totalEntries += 1;
      accumulator.totalFailures += entry.failures.length;

      if (entry.status === "verified") {
        accumulator.verifiedEntries += 1;
      } else if (entry.status === "stale") {
        accumulator.staleEntries += 1;
      } else {
        accumulator.failedEntries += 1;
      }

      return accumulator;
    },
    {
      totalEntries: 0,
      verifiedEntries: 0,
      staleEntries: 0,
      failedEntries: 0,
      totalFailures: 0,
      status: "pass"
    }
  );

  summary.status = summary.staleEntries > 0 || summary.failedEntries > 0 ? "fail" : "pass";

  const categoryMembershipMap = new Map<string, string[]>();
  for (const entry of entries) {
    const ids = categoryMembershipMap.get(entry.category) ?? [];
    ids.push(entry.id);
    categoryMembershipMap.set(entry.category, ids);
  }

  const categoryMembership = [...categoryMembershipMap.entries()]
    .map(([category, ids]) => ({
      category,
      ids: [...ids].sort((left, right) => left.localeCompare(right))
    }))
    .sort((left, right) => left.category.localeCompare(right.category));

  return {
    schemaVersion: "1.1",
    generatedAt: generatedAt.toISOString(),
    referenceNow: options.referenceNow.toISOString(),
    staleThresholdDays,
    summary,
    metadataParity: {
      totalEntries: entries.length,
      catalogIds: entries.map((entry) => entry.id),
      categoryLabels: categoryMembership.map((entry) => entry.category),
      categoryMembership,
      governedMetadataFields: [
        "command",
        "sourceUrl",
        "verifyCommand",
        "rollbackCommand",
        "maintainer",
        "lastVerifiedAt",
        "verifiedPlatforms",
        "verificationStatus"
      ]
    },
    entries
  };
}
