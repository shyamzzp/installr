import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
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

  return {
    ok: true,
    output:
      `Verification artifact is fresh (${formatAgeHours(artifactAgeMs)}h old) ` +
      `with ${normalizedEntries.length} passing entries from ${artifactPath}.`,
    exitCode: 0
  };
}

export function getChecklistChecks() {
  return [
    {
      id: "metadata",
      title: "Governance metadata validation",
      run: () => runCommand("npm", ["run", "validate:metadata"])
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
