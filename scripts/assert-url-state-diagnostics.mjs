import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT_DIR = import.meta.url.startsWith("file:")
  ? path.dirname(fileURLToPath(import.meta.url))
  : path.resolve(process.cwd(), "scripts");
const REPO_ROOT = path.resolve(SCRIPT_DIR, "..");

const DEFAULT_URL_STATE_ARTIFACT_DIR = ".ci-artifacts/url-state";
const DEFAULT_URL_STATE_LOG_PATH = `${DEFAULT_URL_STATE_ARTIFACT_DIR}/url-state-vitest.log`;
const DEFAULT_URL_STATE_JSON_PATH = `${DEFAULT_URL_STATE_ARTIFACT_DIR}/url-state-vitest.json`;

export const REQUIRED_URL_STATE_PERMUTATION_ASSERTIONS = [
  "covers deterministic deep-link and refresh permutations with table-driven assertions",
  "replays repeated back-forward navigation without URL-state divergence"
];

function resolvePath(value) {
  if (path.isAbsolute(value)) {
    return value;
  }

  return path.resolve(REPO_ROOT, value);
}

function collectAssertionNames(report) {
  const suites = Array.isArray(report.testResults) ? report.testResults : [];

  return suites.flatMap((suite) => {
    const assertions = Array.isArray(suite?.assertionResults) ? suite.assertionResults : [];

    return assertions
      .map((assertion) => {
        const fullName = typeof assertion?.fullName === "string" ? assertion.fullName.trim() : "";
        if (fullName.length > 0) {
          return fullName;
        }

        const title = typeof assertion?.title === "string" ? assertion.title.trim() : "";
        return title;
      })
      .filter((name) => name.length > 0);
  });
}

export function checkUrlStateDiagnosticsSummary(options = {}) {
  const logPath = options.logPath ?? process.env.URL_STATE_LOG_PATH ?? DEFAULT_URL_STATE_LOG_PATH;
  const jsonPath = options.jsonPath ?? process.env.URL_STATE_JSON_PATH ?? DEFAULT_URL_STATE_JSON_PATH;
  const absoluteLogPath = resolvePath(logPath);
  const absoluteJsonPath = resolvePath(jsonPath);

  if (!existsSync(absoluteLogPath)) {
    return {
      ok: false,
      exitCode: 1,
      output: `URL-state diagnostics log missing at ${logPath}. Re-run npm run test:url-state:determinism.`
    };
  }

  if (!existsSync(absoluteJsonPath)) {
    return {
      ok: false,
      exitCode: 1,
      output:
        `URL-state diagnostics JSON missing at ${jsonPath}. ` +
        "Re-run npm run test:url-state:determinism to regenerate report artifacts."
    };
  }

  let report;

  try {
    report = JSON.parse(readFileSync(absoluteJsonPath, "utf8"));
  } catch (error) {
    return {
      ok: false,
      exitCode: 1,
      output: `URL-state diagnostics JSON at ${jsonPath} is invalid: ${String(error)}`
    };
  }

  const numTotalTests = Number(report.numTotalTests);
  const numPassedTests = Number(report.numPassedTests);
  const numFailedTests = Number(report.numFailedTests);

  if (!Number.isFinite(numTotalTests) || !Number.isFinite(numPassedTests) || !Number.isFinite(numFailedTests)) {
    return {
      ok: false,
      exitCode: 1,
      output:
        "URL-state diagnostics JSON is missing numeric totals " +
        `(passed=${String(report.numPassedTests)}, failed=${String(report.numFailedTests)}, total=${String(report.numTotalTests)}). ` +
        `Inspect ${jsonPath}.`
    };
  }

  if (numTotalTests <= 0) {
    return {
      ok: false,
      exitCode: 1,
      output:
        `URL-state diagnostics report has no executed tests (passed=${numPassedTests}, failed=${numFailedTests}, total=${numTotalTests}). ` +
        `Inspect ${jsonPath} and ${logPath}.`
    };
  }

  if (report.success !== true || numFailedTests > 0) {
    return {
      ok: false,
      exitCode: 1,
      output:
        `URL-state diagnostics indicate regression (success=${String(report.success)}, ` +
        `passed=${numPassedTests}, failed=${numFailedTests}, total=${numTotalTests}). ` +
        `Inspect ${jsonPath} and ${logPath}.`
    };
  }

  const assertionNames = collectAssertionNames(report);
  const missingAssertions = REQUIRED_URL_STATE_PERMUTATION_ASSERTIONS.filter(
    (requiredAssertion) =>
      !assertionNames.some((assertionName) => assertionName.includes(requiredAssertion))
  );

  if (missingAssertions.length > 0) {
    return {
      ok: false,
      exitCode: 1,
      output:
        [
          "URL-state diagnostics are missing required reload/navigation permutation assertions.",
          `Missing: ${missingAssertions.join(" | ")}`,
          `Totals: passed=${numPassedTests}, failed=${numFailedTests}, total=${numTotalTests}.`,
          `Inspect ${jsonPath} and ${logPath}.`
        ].join("\n")
    };
  }

  return {
    ok: true,
    exitCode: 0,
    output:
      `URL-state reload/navigation permutation assertions passed ` +
      `(${REQUIRED_URL_STATE_PERMUTATION_ASSERTIONS.length}/${REQUIRED_URL_STATE_PERMUTATION_ASSERTIONS.length} present; ` +
      `passed=${numPassedTests}, failed=${numFailedTests}, total=${numTotalTests}). ` +
      `Reports: ${jsonPath}, ${logPath}.`
  };
}

export function main() {
  const result = checkUrlStateDiagnosticsSummary();

  if (result.output) {
    console.log(result.output);
  }

  if (!result.ok) {
    process.exit(result.exitCode ?? 1);
  }
}

const isMainModule =
  process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMainModule) {
  main();
}
