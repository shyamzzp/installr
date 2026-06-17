import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT_DIR = import.meta.url.startsWith("file:")
  ? path.dirname(fileURLToPath(import.meta.url))
  : path.resolve(process.cwd(), "scripts");
const REPO_ROOT = path.resolve(SCRIPT_DIR, "..");

export const DEFAULT_GUARDRAIL_ARTIFACT_DIR = ".ci-artifacts/installer-guardrail";
export const DEFAULT_URL_STATE_ARTIFACT_DIR = `${DEFAULT_GUARDRAIL_ARTIFACT_DIR}/url-state`;
export const DEFAULT_URL_STATE_LOG_PATH = `${DEFAULT_URL_STATE_ARTIFACT_DIR}/url-state-vitest.log`;
export const DEFAULT_URL_STATE_JSON_PATH = `${DEFAULT_URL_STATE_ARTIFACT_DIR}/url-state-vitest.json`;

function resolvePath(value) {
  if (path.isAbsolute(value)) {
    return value;
  }

  return path.resolve(REPO_ROOT, value);
}

function runCommand(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: REPO_ROOT,
    env: {
      ...process.env,
      ...options.env
    },
    encoding: "utf8",
    stdio: "pipe"
  });

  const output = [result.stdout ?? "", result.stderr ?? ""].join("").trim();

  return {
    ok: result.status === 0,
    command: [command, ...args].join(" "),
    output,
    exitCode: result.status ?? 1
  };
}

export function checkUrlStateArtifacts(options = {}) {
  const logPath = options.logPath ?? process.env.URL_STATE_LOG_PATH ?? DEFAULT_URL_STATE_LOG_PATH;
  const jsonPath = options.jsonPath ?? process.env.URL_STATE_JSON_PATH ?? DEFAULT_URL_STATE_JSON_PATH;
  const absoluteLogPath = resolvePath(logPath);
  const absoluteJsonPath = resolvePath(jsonPath);

  if (!existsSync(absoluteLogPath)) {
    return {
      ok: false,
      output: `URL-state guardrail log is missing at ${logPath}. Re-run npm run test:url-state:determinism.`,
      exitCode: 1
    };
  }

  if (!existsSync(absoluteJsonPath)) {
    return {
      ok: false,
      output:
        `URL-state guardrail JSON report is missing at ${jsonPath}. ` +
        "Re-run npm run test:url-state:determinism to regenerate diagnostics.",
      exitCode: 1
    };
  }

  let report;

  try {
    report = JSON.parse(readFileSync(absoluteJsonPath, "utf8"));
  } catch (error) {
    return {
      ok: false,
      output: `URL-state guardrail JSON report at ${jsonPath} is invalid: ${String(error)}`,
      exitCode: 1
    };
  }

  const numTotalTests = Number(report.numTotalTests ?? 0);
  const numPassedTests = Number(report.numPassedTests ?? 0);
  const numFailedTests = Number(report.numFailedTests ?? 0);

  if (report.success !== true || numFailedTests > 0 || numTotalTests === 0) {
    return {
      ok: false,
      output:
        `URL-state deterministic report indicates regression (success=${String(report.success)}, ` +
        `passed=${numPassedTests}, failed=${numFailedTests}, total=${numTotalTests}). ` +
        `Inspect ${jsonPath} and ${logPath}.`,
      exitCode: 1
    };
  }

  return {
    ok: true,
    output:
      `URL-state deterministic diagnostics present (${numPassedTests}/${numTotalTests} tests passed). ` +
      `Reports: ${jsonPath}, ${logPath}.`,
    exitCode: 0
  };
}

export function getInstallerGuardrailChecks(options = {}) {
  const urlStateArtifactDir =
    options.urlStateArtifactDir ?? process.env.URL_STATE_ARTIFACT_DIR ?? DEFAULT_URL_STATE_ARTIFACT_DIR;
  const urlStateLogPath = options.urlStateLogPath ?? process.env.URL_STATE_LOG_PATH ?? DEFAULT_URL_STATE_LOG_PATH;
  const urlStateJsonPath =
    options.urlStateJsonPath ?? process.env.URL_STATE_JSON_PATH ?? DEFAULT_URL_STATE_JSON_PATH;
  const urlStateEnv = {
    URL_STATE_ARTIFACT_DIR: urlStateArtifactDir,
    URL_STATE_LOG_PATH: urlStateLogPath,
    URL_STATE_JSON_PATH: urlStateJsonPath
  };

  return [
    {
      id: "command-preflight-validator",
      title: "Installer command preflight metadata validator",
      run: () => runCommand("npm", ["run", "validate:metadata"])
    },
    {
      id: "command-preflight-regressions",
      title: "Installer command preflight regression tests",
      run: () =>
        runCommand("npm", [
          "run",
          "test",
          "--",
          "src/lib/validateInstallerCommandPreflight.test.ts",
          "src/lib/validateInstallerScriptMetadata.test.ts"
        ])
    },
    {
      id: "provenance-trust-rendering-regressions",
      title: "Provenance/trust rendering regression tests",
      run: () =>
        runCommand("npm", [
          "run",
          "test",
          "--",
          "src/components/InstallerCard.test.tsx",
          "src/lib/trustState.test.ts"
        ])
    },
    {
      id: "url-state-determinism-stress",
      title: "URL-state deterministic stress suite",
      run: () => runCommand("npm", ["run", "test:url-state:determinism"], { env: urlStateEnv })
    },
    {
      id: "url-state-artifacts",
      title: "URL-state diagnostics artifact verification",
      run: () =>
        checkUrlStateArtifacts({
          logPath: urlStateLogPath,
          jsonPath: urlStateJsonPath
        })
    }
  ];
}

export function runInstallerGuardrail(options = {}) {
  const checks = options.checks ?? getInstallerGuardrailChecks(options);
  const startedAt = options.startedAt ?? new Date().toISOString();
  const results = [];

  for (const check of checks) {
    const result = check.run();
    results.push({
      ...check,
      ...result
    });
  }

  const failedCount = results.filter((result) => !result.ok).length;
  const passedCount = results.length - failedCount;

  return {
    startedAt,
    results,
    failedCount,
    passedCount,
    hasFailure: failedCount > 0,
    statusWord: failedCount > 0 ? "FAIL" : "PASS"
  };
}

function printGuardrailSummary(summary) {
  console.log(`Installer command guardrail run: ${summary.startedAt}`);

  for (const result of summary.results) {
    const state = result.ok ? "PASS" : "FAIL";
    console.log(`- [${state}] ${result.title} (${result.id})`);

    if (result.command) {
      console.log(`  Command: ${result.command}`);
    }

    if (result.output) {
      console.log(`  ${result.output.split("\n").join("\n  ")}`);
    }
  }

  console.log(
    `Overall installer command guardrail: ${summary.statusWord} ` +
      `(${summary.passedCount} passed, ${summary.failedCount} failed)`
  );
}

export function main() {
  const summary = runInstallerGuardrail();
  printGuardrailSummary(summary);

  if (summary.hasFailure) {
    process.exit(1);
  }
}

const isMainModule =
  process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMainModule) {
  main();
}
