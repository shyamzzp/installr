import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT_DIR = import.meta.url.startsWith("file:")
  ? path.dirname(fileURLToPath(import.meta.url))
  : path.resolve(process.cwd(), "scripts");
const REPO_ROOT = path.resolve(SCRIPT_DIR, "..");

export const DEFAULT_QA_BASELINE_ARTIFACT_DIR = ".ci-artifacts/qa-baseline";
export const DEFAULT_QA_BASELINE_URL_STATE_ARTIFACT_DIR = `${DEFAULT_QA_BASELINE_ARTIFACT_DIR}/url-state`;
export const DEFAULT_QA_BASELINE_URL_STATE_LOG_PATH =
  `${DEFAULT_QA_BASELINE_URL_STATE_ARTIFACT_DIR}/url-state-vitest.log`;
export const DEFAULT_QA_BASELINE_URL_STATE_JSON_PATH =
  `${DEFAULT_QA_BASELINE_URL_STATE_ARTIFACT_DIR}/url-state-vitest.json`;

const QA_BASELINE_URL_STATE_ENV = Object.freeze({
  URL_STATE_ARTIFACT_DIR: DEFAULT_QA_BASELINE_URL_STATE_ARTIFACT_DIR,
  URL_STATE_LOG_PATH: DEFAULT_QA_BASELINE_URL_STATE_LOG_PATH,
  URL_STATE_JSON_PATH: DEFAULT_QA_BASELINE_URL_STATE_JSON_PATH
});

export const DEFAULT_QA_BASELINE_STEPS = [
  {
    id: "url-state-determinism",
    title: "URL-state determinism baseline",
    command: "npm",
    args: ["run", "test:url-state:determinism"],
    env: QA_BASELINE_URL_STATE_ENV
  },
  {
    id: "url-state-diagnostics-summary",
    title: "URL-state reload/navigation diagnostics summary assertions",
    command: "node",
    args: ["scripts/assert-url-state-diagnostics.mjs"],
    env: QA_BASELINE_URL_STATE_ENV
  },
  {
    id: "installer-guardrail",
    title: "Installer guardrail baseline",
    command: "npm",
    args: ["run", "guardrail:installer"]
  },
  {
    id: "catalog-verification-artifact",
    title: "Catalog verification artifact baseline",
    command: "npm",
    args: ["run", "verify:catalog", "--", "--artifact", "artifacts/verification/latest.json"]
  },
  {
    id: "release-checklist",
    title: "Release checklist baseline",
    command: "npm",
    args: ["run", "release:checklist"]
  }
];

function formatCommand(command, args = []) {
  return [command, ...args].join(" ");
}

function parseQaBaselineArgs(argv = []) {
  return {
    failFast: argv.includes("--fail-fast")
  };
}

function resolvePath(value) {
  if (path.isAbsolute(value)) {
    return value;
  }

  return path.resolve(REPO_ROOT, value);
}

function runCommand(command, args = [], options = {}) {
  const result = spawnSync(command, args, {
    cwd: options.cwd ?? REPO_ROOT,
    env: {
      ...process.env,
      ...options.env
    },
    encoding: "utf8",
    stdio: "pipe"
  });

  const stdout = result.stdout ?? "";
  const stderr = result.stderr ?? "";
  const output = [stdout, stderr].join("").trim();

  return {
    ok: result.status === 0,
    exitCode: result.status ?? 1,
    output,
    stdout,
    stderr
  };
}

function writeSummaryMarkdown(summary) {
  const executionMode = summary.failFastEnabled ? "fail-fast" : "full-run";
  const abortedLine = summary.aborted
    ? `yes (${summary.skippedCount} step${summary.skippedCount === 1 ? "" : "s"} skipped)`
    : "no";
  const lines = [
    "# QA Baseline Summary",
    "",
    `- Started at: ${summary.startedAt}`,
    `- Finished at: ${summary.finishedAt}`,
    `- Execution mode: ${executionMode}`,
    `- Steps: ${summary.executedCount} executed, ${summary.skippedCount} skipped, ${summary.configuredStepCount} configured`,
    `- Aborted early: ${abortedLine}`,
    `- Overall status: ${summary.statusWord}`,
    `- Totals: ${summary.passedCount} passed, ${summary.failedCount} failed, ${summary.results.length} total`,
    ""
  ];

  for (const result of summary.results) {
    const state = result.ok ? "PASS" : "FAIL";
    lines.push(`## ${result.title} (${result.id})`);
    lines.push("");
    lines.push(`- Status: ${state}`);
    lines.push(`- Command: \`${result.command}\``);
    lines.push(`- Exit code: ${result.exitCode}`);
    lines.push(`- Started at: ${result.startedAt}`);
    lines.push(`- Finished at: ${result.finishedAt}`);
    lines.push(`- Duration (ms): ${result.durationMs}`);
    lines.push(`- Log: \`${result.logPath}\``);
    lines.push("");
  }

  return lines.join("\n");
}

export function runQaBaseline(options = {}) {
  const steps = options.steps ?? DEFAULT_QA_BASELINE_STEPS;
  const failFast = options.failFast === true;
  const artifactDir = options.artifactDir ?? DEFAULT_QA_BASELINE_ARTIFACT_DIR;
  const absoluteArtifactDir = resolvePath(artifactDir);
  const runStep = options.runStep ?? ((step) => runCommand(step.command, step.args, { env: step.env }));
  const now = options.now ?? (() => new Date().toISOString());

  mkdirSync(absoluteArtifactDir, { recursive: true });

  const startedAt = now();
  const results = [];

  for (const step of steps) {
    const command = formatCommand(step.command, step.args);
    const stepStartedAt = now();
    const stepResult = runStep(step);
    const stepFinishedAt = now();
    const durationMs = Date.parse(stepFinishedAt) - Date.parse(stepStartedAt);
    const output = typeof stepResult.output === "string" ? stepResult.output : "";
    const stdout = typeof stepResult.stdout === "string" ? stepResult.stdout : "";
    const stderr = typeof stepResult.stderr === "string" ? stepResult.stderr : "";
    const logFileName = `${step.id}.log`;
    const logPath = path.join(artifactDir, logFileName);
    const absoluteLogPath = path.join(absoluteArtifactDir, logFileName);

    writeFileSync(absoluteLogPath, output, "utf8");

    results.push({
      id: step.id,
      title: step.title,
      command,
      ok: stepResult.ok === true,
      exitCode: typeof stepResult.exitCode === "number" ? stepResult.exitCode : 1,
      output,
      stdout,
      stderr,
      logPath,
      startedAt: stepStartedAt,
      finishedAt: stepFinishedAt,
      durationMs: Number.isFinite(durationMs) ? Math.max(0, durationMs) : 0
    });

    if (failFast && stepResult.ok !== true) {
      break;
    }
  }

  const failedCount = results.filter((result) => !result.ok).length;
  const passedCount = results.length - failedCount;
  const finishedAt = now();
  const configuredStepCount = steps.length;
  const executedCount = results.length;
  const skippedCount = Math.max(0, configuredStepCount - executedCount);
  const aborted = failFast && failedCount > 0 && skippedCount > 0;
  const summary = {
    startedAt,
    finishedAt,
    artifactDir,
    failFastEnabled: failFast,
    configuredStepCount,
    executedCount,
    skippedCount,
    aborted,
    statusWord: failedCount > 0 ? "FAIL" : "PASS",
    hasFailure: failedCount > 0,
    passedCount,
    failedCount,
    totalCount: results.length,
    results: results.map((result) => ({
      id: result.id,
      title: result.title,
      command: result.command,
      ok: result.ok,
      exitCode: result.exitCode,
      logPath: result.logPath,
      startedAt: result.startedAt,
      finishedAt: result.finishedAt,
      durationMs: result.durationMs
    }))
  };

  const summaryJsonPath = path.join(absoluteArtifactDir, "summary.json");
  const summaryMarkdownPath = path.join(absoluteArtifactDir, "summary.md");

  writeFileSync(summaryJsonPath, JSON.stringify(summary, null, 2), "utf8");
  writeFileSync(summaryMarkdownPath, writeSummaryMarkdown(summary), "utf8");

  return {
    ...summary,
    summaryJsonPath: path.join(artifactDir, "summary.json"),
    summaryMarkdownPath: path.join(artifactDir, "summary.md"),
    details: results
  };
}

function printQaBaselineSummary(summary) {
  console.log(`QA baseline run: ${summary.startedAt}`);
  console.log(`Execution mode: ${summary.failFastEnabled ? "fail-fast" : "full-run"}`);
  console.log(
    `Steps: ${summary.executedCount} executed, ${summary.skippedCount} skipped, ${summary.configuredStepCount} configured`
  );

  for (const result of summary.results) {
    const state = result.ok ? "PASS" : "FAIL";
    console.log(`- [${state}] ${result.title} (${result.id})`);
    console.log(`  Command: ${result.command}`);
    console.log(`  Exit code: ${result.exitCode}`);
    console.log(`  Log: ${result.logPath}`);
  }

  console.log(
    `Overall QA baseline: ${summary.statusWord} ` +
      `(${summary.passedCount} passed, ${summary.failedCount} failed, ${summary.totalCount} total)`
  );
  console.log(`Summary JSON: ${summary.summaryJsonPath}`);
  console.log(`Summary Markdown: ${summary.summaryMarkdownPath}`);
}

export function main() {
  const args = parseQaBaselineArgs(process.argv.slice(2));
  const summary = runQaBaseline({
    failFast: args.failFast
  });
  printQaBaselineSummary(summary);

  if (summary.hasFailure) {
    process.exit(1);
  }
}

const isMainModule =
  process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMainModule) {
  main();
}
