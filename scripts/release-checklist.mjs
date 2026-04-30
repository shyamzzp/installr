import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT_DIR = import.meta.url.startsWith("file:")
  ? path.dirname(fileURLToPath(import.meta.url))
  : path.resolve(process.cwd(), "scripts");
const REPO_ROOT = path.resolve(SCRIPT_DIR, "..");
const README_PATH = path.resolve(REPO_ROOT, "README.md");

export const DEFAULT_VERIFICATION_ARTIFACT_PATH = "artifacts/verification/latest.json";
export const DEFAULT_VERIFICATION_FRESHNESS_HOURS = 24;

const PASS_STATUSES = new Set(["verified", "pass", "passed", "ok", "success"]);
const STALE_STATUSES = new Set(["stale"]);
const FAIL_STATUSES = new Set(["failed", "fail", "error", "unverified", "invalid"]);
const GOVERNED_METADATA_FIELDS = [
  "command",
  "sourceUrl",
  "verifyCommand",
  "rollbackCommand",
  "maintainer",
  "lastVerifiedAt",
  "verifiedPlatforms",
  "verificationStatus"
];

function runCommand(command, args) {
  const result = spawnSync(command, args, {
    encoding: "utf8",
    stdio: "pipe"
  });

  const output = [result.stdout ?? "", result.stderr ?? ""].join("").trim();

  return {
    ok: result.status === 0,
    output,
    exitCode: result.status ?? 1
  };
}

function checkReadme() {
  const readme = readFileSync(README_PATH, "utf8");

  const requiredSnippets = [
    "## Release Readiness",
    "npm run release:checklist",
    "Verification artifact policy"
  ];

  const missing = requiredSnippets.filter((snippet) => !readme.includes(snippet));

  if (missing.length > 0) {
    return {
      ok: false,
      output: `Missing README content: ${missing.join(", ")}`,
      exitCode: 1
    };
  }

  return {
    ok: true,
    output: "README includes release-readiness documentation.",
    exitCode: 0
  };
}

function formatAgeHours(ageMs) {
  const ageHours = ageMs / (60 * 60 * 1000);
  return ageHours.toFixed(2);
}

function resolveArtifactPath(artifactPath) {
  if (path.isAbsolute(artifactPath)) {
    return artifactPath;
  }

  return path.resolve(REPO_ROOT, artifactPath);
}

function normalizeStatus(rawStatus) {
  return typeof rawStatus === "string" ? rawStatus.trim().toLowerCase() : "";
}

function formatEntry(entry, index) {
  const id = entry.id ?? entry.scriptId ?? entry.identifier;
  const status = entry.status ?? entry.verificationStatus ?? entry.result;
  const reason = entry.reason ?? entry.error ?? entry.message;

  return {
    index,
    id: typeof id === "string" ? id.trim() : `index-${index}`,
    status,
    reason: typeof reason === "string" ? reason.trim() : ""
  };
}

function summarizeEntries(label, entries) {
  const summary = entries
    .slice(0, 5)
    .map((entry) => `${entry.id} (${normalizeStatus(entry.status) || "unknown"})${entry.reason ? `: ${entry.reason}` : ""}`)
    .join("; ");

  const hasMore = entries.length > 5 ? ` (+${entries.length - 5} more)` : "";

  return `${label}: ${summary}${hasMore}`;
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function normalizeStringArray(value) {
  if (!Array.isArray(value) || value.some((entry) => typeof entry !== "string")) {
    return null;
  }

  return value.map((entry) => entry.trim());
}

function normalizeCategoryMembership(value) {
  if (!Array.isArray(value)) {
    return null;
  }

  const normalized = [];

  for (const entry of value) {
    if (!isRecord(entry) || typeof entry.category !== "string") {
      return null;
    }

    const ids = normalizeStringArray(entry.ids);
    if (ids === null) {
      return null;
    }

    normalized.push({
      category: entry.category.trim(),
      ids
    });
  }

  return normalized;
}

function stringifyValue(value) {
  const encoded = JSON.stringify(value);
  return encoded ?? String(value);
}

function compareGovernedMetadataField(actualMetadata, expectedMetadata, field) {
  if (field === "verifiedPlatforms") {
    const actualPlatforms = normalizeStringArray(actualMetadata[field]);
    const expectedPlatforms = normalizeStringArray(expectedMetadata[field]);
    if (actualPlatforms === null || expectedPlatforms === null) {
      return `field ${field} expected ${stringifyValue(expectedMetadata[field])} but received ${stringifyValue(actualMetadata[field])}.`;
    }

    if (actualPlatforms.length !== expectedPlatforms.length) {
      return `field ${field} expected ${stringifyValue(expectedPlatforms)} but received ${stringifyValue(actualPlatforms)}.`;
    }

    for (let index = 0; index < expectedPlatforms.length; index += 1) {
      if (actualPlatforms[index] !== expectedPlatforms[index]) {
        return `field ${field} expected ${stringifyValue(expectedPlatforms)} but received ${stringifyValue(actualPlatforms)}.`;
      }
    }

    return null;
  }

  const actualValue = typeof actualMetadata[field] === "string" ? actualMetadata[field] : null;
  const expectedValue = typeof expectedMetadata[field] === "string" ? expectedMetadata[field] : null;

  if (actualValue !== expectedValue) {
    return `field ${field} expected ${stringifyValue(expectedMetadata[field])} but received ${stringifyValue(actualMetadata[field])}.`;
  }

  return null;
}

function computeCatalogParityMismatches(actualArtifact, expectedArtifact) {
  const mismatches = [];

  const actualEntries = Array.isArray(actualArtifact.entries) ? actualArtifact.entries : [];
  const expectedEntries = Array.isArray(expectedArtifact.entries) ? expectedArtifact.entries : [];

  const actualEntryMap = new Map(
    actualEntries
      .filter((entry) => isRecord(entry) && typeof entry.id === "string")
      .map((entry) => [entry.id, entry])
  );
  const expectedEntryMap = new Map(
    expectedEntries
      .filter((entry) => isRecord(entry) && typeof entry.id === "string")
      .map((entry) => [entry.id, entry])
  );

  const missingIds = [...expectedEntryMap.keys()].filter((id) => !actualEntryMap.has(id));
  const unexpectedIds = [...actualEntryMap.keys()].filter((id) => !expectedEntryMap.has(id));

  if (missingIds.length > 0) {
    mismatches.push(`missing catalog ids: ${missingIds.slice(0, 10).join(", ")}`);
  }

  if (unexpectedIds.length > 0) {
    mismatches.push(`unexpected catalog ids: ${unexpectedIds.slice(0, 10).join(", ")}`);
  }

  const sharedIds = [...expectedEntryMap.keys()].filter((id) => actualEntryMap.has(id)).sort();
  for (const id of sharedIds) {
    const actualEntry = actualEntryMap.get(id);
    const expectedEntry = expectedEntryMap.get(id);

    if (!actualEntry || !expectedEntry) {
      continue;
    }

    if (actualEntry.status !== expectedEntry.status) {
      mismatches.push(
        `${id}: status expected ${stringifyValue(expectedEntry.status)} but received ${stringifyValue(actualEntry.status)}.`
      );
    }

    const actualCategory = typeof actualEntry.category === "string" ? actualEntry.category : null;
    const expectedCategory = typeof expectedEntry.category === "string" ? expectedEntry.category : null;
    if (actualCategory !== expectedCategory) {
      mismatches.push(
        `${id}: category expected ${stringifyValue(expectedEntry.category)} but received ${stringifyValue(actualEntry.category)}.`
      );
    }

    if (!isRecord(actualEntry.governedMetadata) || !isRecord(expectedEntry.governedMetadata)) {
      mismatches.push(`${id}: governedMetadata snapshot is missing or invalid.`);
      continue;
    }

    for (const field of GOVERNED_METADATA_FIELDS) {
      const mismatch = compareGovernedMetadataField(
        actualEntry.governedMetadata,
        expectedEntry.governedMetadata,
        field
      );
      if (mismatch !== null) {
        mismatches.push(`${id}: ${mismatch}`);
      }
    }
  }

  if (!isRecord(actualArtifact.metadataParity) || !isRecord(expectedArtifact.metadataParity)) {
    mismatches.push("metadataParity snapshot is missing or invalid.");
    return mismatches;
  }

  const actualCatalogIds = normalizeStringArray(actualArtifact.metadataParity.catalogIds);
  const expectedCatalogIds = normalizeStringArray(expectedArtifact.metadataParity.catalogIds);
  const actualCategoryLabels = normalizeStringArray(actualArtifact.metadataParity.categoryLabels);
  const expectedCategoryLabels = normalizeStringArray(expectedArtifact.metadataParity.categoryLabels);
  const actualCategoryMembership = normalizeCategoryMembership(actualArtifact.metadataParity.categoryMembership);
  const expectedCategoryMembership = normalizeCategoryMembership(expectedArtifact.metadataParity.categoryMembership);
  const actualFields = normalizeStringArray(actualArtifact.metadataParity.governedMetadataFields);
  const expectedFields = normalizeStringArray(expectedArtifact.metadataParity.governedMetadataFields);

  if (
    actualCatalogIds === null ||
    expectedCatalogIds === null ||
    actualCatalogIds.length !== expectedCatalogIds.length ||
    actualCatalogIds.some((id, index) => id !== expectedCatalogIds[index])
  ) {
    mismatches.push(
      `metadataParity.catalogIds expected ${stringifyValue(expectedCatalogIds)} but received ${stringifyValue(actualCatalogIds)}.`
    );
  }

  if (actualCategoryLabels !== null && expectedCategoryLabels !== null) {
    const expectedCategorySet = new Set(expectedCategoryLabels);
    const actualCategorySet = new Set(actualCategoryLabels);

    const missingCategories = expectedCategoryLabels.filter((category) => !actualCategorySet.has(category));
    const unexpectedCategories = actualCategoryLabels.filter(
      (category) => !expectedCategorySet.has(category)
    );

    if (missingCategories.length > 0) {
      mismatches.push(`missing categories: ${missingCategories.slice(0, 10).join(", ")}`);
    }

    if (unexpectedCategories.length > 0) {
      mismatches.push(`unexpected categories: ${unexpectedCategories.slice(0, 10).join(", ")}`);
    }
  }

  if (
    actualCategoryLabels === null ||
    expectedCategoryLabels === null ||
    actualCategoryLabels.length !== expectedCategoryLabels.length ||
    actualCategoryLabels.some((category, index) => category !== expectedCategoryLabels[index])
  ) {
    mismatches.push(
      `metadataParity.categoryLabels expected ${stringifyValue(expectedCategoryLabels)} but received ${stringifyValue(actualCategoryLabels)}.`
    );
  }

  if (actualCategoryMembership === null || expectedCategoryMembership === null) {
    mismatches.push(
      `metadataParity.categoryMembership expected ${stringifyValue(expectedCategoryMembership)} but received ${stringifyValue(actualCategoryMembership)}.`
    );
  } else {
    const actualMembershipByCategory = new Map(
      actualCategoryMembership.map((entry) => [entry.category, entry.ids])
    );
    const expectedMembershipByCategory = new Map(
      expectedCategoryMembership.map((entry) => [entry.category, entry.ids])
    );

    const allCategories = [...new Set([...expectedMembershipByCategory.keys(), ...actualMembershipByCategory.keys()])].sort();

    for (const category of allCategories) {
      const expectedIds = expectedMembershipByCategory.get(category) ?? null;
      const actualIds = actualMembershipByCategory.get(category) ?? null;

      if (
        expectedIds === null ||
        actualIds === null ||
        expectedIds.length !== actualIds.length ||
        expectedIds.some((id, index) => id !== actualIds[index])
      ) {
        mismatches.push(
          `categoryMembership.${category} expected ${stringifyValue(expectedIds)} but received ${stringifyValue(actualIds)}.`
        );
      }
    }
  }

  if (
    actualFields === null ||
    expectedFields === null ||
    actualFields.length !== expectedFields.length ||
    actualFields.some((field, index) => field !== expectedFields[index])
  ) {
    mismatches.push(
      `metadataParity.governedMetadataFields expected ${stringifyValue(expectedFields)} but received ${stringifyValue(actualFields)}.`
    );
  }

  const actualTotalEntries = Number(actualArtifact.metadataParity.totalEntries);
  const expectedTotalEntries = Number(expectedArtifact.metadataParity.totalEntries);
  if (
    !Number.isFinite(actualTotalEntries) ||
    !Number.isFinite(expectedTotalEntries) ||
    actualTotalEntries !== expectedTotalEntries
  ) {
    mismatches.push(
      `metadataParity.totalEntries expected ${stringifyValue(expectedArtifact.metadataParity.totalEntries)} but received ${stringifyValue(actualArtifact.metadataParity.totalEntries)}.`
    );
  }

  return mismatches;
}

function checkGovernedMetadataParity(artifactPath, parsedArtifact) {
  const tempDir = mkdtempSync(path.join(tmpdir(), "release-checklist-parity-"));
  const expectedArtifactPath = path.join(tempDir, "expected-verification.json");

  try {
    const commandArgs = ["run", "verify:catalog", "--", "--artifact", expectedArtifactPath];

    if (typeof parsedArtifact.referenceNow === "string") {
      commandArgs.push("--reference-now", parsedArtifact.referenceNow);
    }

    if (typeof parsedArtifact.generatedAt === "string") {
      commandArgs.push("--generated-at", parsedArtifact.generatedAt);
    }

    if (
      Number.isFinite(Number(parsedArtifact.staleThresholdDays)) &&
      Number(parsedArtifact.staleThresholdDays) > 0
    ) {
      commandArgs.push("--stale-threshold-days", String(Number(parsedArtifact.staleThresholdDays)));
    }

    const verificationResult = runCommand("npm", commandArgs);
    if (!verificationResult.ok) {
      return {
        ok: false,
        output:
          `Governed-script metadata parity check could not build an expected catalog artifact. ` +
          `Command output: ${verificationResult.output || "no output captured"}`,
        exitCode: 1
      };
    }

    if (!existsSync(expectedArtifactPath)) {
      return {
        ok: false,
        output:
          "Governed-script metadata parity check failed to produce expected verification artifact.",
        exitCode: 1
      };
    }

    const expectedArtifact = JSON.parse(readFileSync(expectedArtifactPath, "utf8"));
    const mismatches = computeCatalogParityMismatches(parsedArtifact, expectedArtifact);

    if (mismatches.length > 0) {
      const preview = mismatches.slice(0, 8).join("; ");
      const suffix = mismatches.length > 8 ? ` (+${mismatches.length - 8} more)` : "";
      return {
        ok: false,
        output:
          `Catalog taxonomy/governed metadata parity mismatch between ${artifactPath} and live catalog data: ${preview}${suffix}`,
        exitCode: 1
      };
    }

    return {
      ok: true,
      output:
        `Catalog taxonomy/governed metadata parity confirmed (${expectedArtifact.entries.length}/${expectedArtifact.entries.length} entries).`,
      exitCode: 0
    };
  } catch (error) {
    return {
      ok: false,
      output: `Governed-script metadata parity check failed: ${String(error)}`,
      exitCode: 1
    };
  } finally {
    rmSync(tempDir, { recursive: true, force: true });
  }
}

export function checkVerificationArtifact(options = {}) {
  const artifactPath =
    options.artifactPath ?? process.env.RELEASE_VERIFICATION_ARTIFACT_PATH ?? DEFAULT_VERIFICATION_ARTIFACT_PATH;
  const freshnessHours = Number(
    options.freshnessHours ??
      process.env.RELEASE_VERIFICATION_FRESHNESS_HOURS ??
      DEFAULT_VERIFICATION_FRESHNESS_HOURS
  );
  const now = options.now ?? Date.now();

  if (!Number.isFinite(freshnessHours) || freshnessHours <= 0) {
    return {
      ok: false,
      output:
        "Invalid RELEASE_VERIFICATION_FRESHNESS_HOURS. Set a positive number of hours (e.g. 24).",
      exitCode: 1
    };
  }

  const absoluteArtifactPath = resolveArtifactPath(artifactPath);

  if (!existsSync(absoluteArtifactPath)) {
    return {
      ok: false,
      output:
        `Verification artifact is missing at ${artifactPath}. ` +
        "Generate it before release checks or set RELEASE_VERIFICATION_ARTIFACT_PATH.",
      exitCode: 1
    };
  }

  let parsedArtifact;

  try {
    parsedArtifact = JSON.parse(readFileSync(absoluteArtifactPath, "utf8"));
  } catch (error) {
    return {
      ok: false,
      output: `Verification artifact at ${artifactPath} is invalid JSON: ${String(error)}`,
      exitCode: 1
    };
  }

  const generatedAtRaw =
    parsedArtifact.generatedAt ?? parsedArtifact.generated_at ?? parsedArtifact.createdAt ?? parsedArtifact.created_at;

  if (typeof generatedAtRaw !== "string") {
    return {
      ok: false,
      output:
        `Verification artifact at ${artifactPath} is missing generated timestamp ` +
        '(expected "generatedAt" or "createdAt").',
      exitCode: 1
    };
  }

  const generatedAtMs = Date.parse(generatedAtRaw);

  if (Number.isNaN(generatedAtMs)) {
    return {
      ok: false,
      output: `Verification artifact timestamp is invalid: ${generatedAtRaw}`,
      exitCode: 1
    };
  }

  const artifactAgeMs = now - generatedAtMs;

  if (artifactAgeMs < 0) {
    return {
      ok: false,
      output:
        `Verification artifact timestamp ${generatedAtRaw} is in the future. ` +
        "Regenerate artifact with a valid clock.",
      exitCode: 1
    };
  }

  const freshnessMs = freshnessHours * 60 * 60 * 1000;

  if (artifactAgeMs > freshnessMs) {
    return {
      ok: false,
      output:
        `Verification artifact is stale (${formatAgeHours(artifactAgeMs)}h old; limit ${freshnessHours}h). ` +
        "Re-run verification and commit the new artifact.",
      exitCode: 1
    };
  }

  const entries = parsedArtifact.entries ?? parsedArtifact.results ?? parsedArtifact.scripts;

  if (!Array.isArray(entries) || entries.length === 0) {
    return {
      ok: false,
      output:
        `Verification artifact at ${artifactPath} has no entries ` +
        '(expected non-empty "entries"/"results"/"scripts" array).',
      exitCode: 1
    };
  }

  const normalizedEntries = entries.map((entry, index) => formatEntry(entry, index));
  const staleEntries = [];
  const failedEntries = [];
  const unknownEntries = [];

  for (const entry of normalizedEntries) {
    const status = normalizeStatus(entry.status);

    if (PASS_STATUSES.has(status)) {
      continue;
    }

    if (STALE_STATUSES.has(status)) {
      staleEntries.push(entry);
      continue;
    }

    if (FAIL_STATUSES.has(status)) {
      failedEntries.push(entry);
      continue;
    }

    unknownEntries.push(entry);
  }

  const failureMessages = [];

  if (staleEntries.length > 0) {
    failureMessages.push(summarizeEntries("Stale verification entries detected", staleEntries));
  }

  if (failedEntries.length > 0) {
    failureMessages.push(summarizeEntries("Failed verification entries detected", failedEntries));
  }

  if (unknownEntries.length > 0) {
    failureMessages.push(summarizeEntries("Unknown verification statuses detected", unknownEntries));
  }

  if (failureMessages.length > 0) {
    return {
      ok: false,
      output: failureMessages.join("\n"),
      exitCode: 1
    };
  }

  const parityResult = checkGovernedMetadataParity(artifactPath, parsedArtifact);
  if (!parityResult.ok) {
    return parityResult;
  }

  return {
    ok: true,
    output:
      `Verification artifact is fresh (${formatAgeHours(artifactAgeMs)}h old) ` +
      `with ${normalizedEntries.length} passing entries from ${artifactPath}. ` +
      parityResult.output,
    exitCode: 0
  };
}

export function getChecklistChecks() {
  return [
    {
      id: "installer-command-guardrail",
      title: "Installer command safety/provenance guardrail",
      run: () => runCommand("npm", ["run", "guardrail:installer"])
    },
    {
      id: "verification-runner",
      title: "Catalog verification artifact generation",
      run: () => runCommand("npm", ["run", "verify:catalog"])
    },
    {
      id: "verification-artifact",
      title: "Verification artifact freshness and status gate",
      run: () => checkVerificationArtifact()
    },
    {
      id: "catalog-performance",
      title: "Catalog performance budget gate",
      run: () => runCommand("npm", ["run", "benchmark:catalog"])
    },
    {
      id: "tests",
      title: "Unit and integration tests",
      run: () => runCommand("npm", ["run", "test"])
    },
    {
      id: "build",
      title: "Production build",
      run: () => runCommand("npm", ["run", "build"])
    },
    {
      id: "docs",
      title: "Release documentation present",
      run: checkReadme
    }
  ];
}

export function runReleaseChecklist(options = {}) {
  const checks = options.checks ?? getChecklistChecks();
  const startedAt = options.startedAt ?? new Date().toISOString();
  const results = [];

  for (const check of checks) {
    const result = check.run();
    results.push({
      ...check,
      ...result
    });
  }

  const hasFailure = results.some((result) => !result.ok);
  const statusWord = hasFailure ? "FAIL" : "PASS";

  return {
    startedAt,
    results,
    hasFailure,
    statusWord
  };
}

function printChecklistSummary(summary) {
  console.log(`Release checklist run: ${summary.startedAt}`);

  for (const result of summary.results) {
    const state = result.ok ? "PASS" : "FAIL";
    console.log(`- [${state}] ${result.title}`);

    if (result.output) {
      console.log(`  ${result.output.split("\n").join("\n  ")}`);
    }
  }

  console.log(`Overall release readiness: ${summary.statusWord}`);
}

export function main() {
  const summary = runReleaseChecklist();
  printChecklistSummary(summary);

  if (summary.hasFailure) {
    process.exit(1);
  }
}

const isMainModule =
  process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMainModule) {
  main();
}
