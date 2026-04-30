import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import {
  DEFAULT_QA_BASELINE_STEPS,
  DEFAULT_QA_BASELINE_URL_STATE_JSON_PATH,
  DEFAULT_QA_BASELINE_URL_STATE_LOG_PATH,
  runQaBaseline
} from "./qa-baseline.mjs";

const tempDirs = [];

function makeTempDir() {
  const dir = mkdtempSync(path.join(tmpdir(), "qa-baseline-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();

    if (dir) {
      rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe("runQaBaseline", () => {
  it("includes URL-state permutation diagnostics summary assertions in default baseline steps", () => {
    const stepIds = DEFAULT_QA_BASELINE_STEPS.map((step) => step.id);
    const urlStateStep = DEFAULT_QA_BASELINE_STEPS.find(
      (step) => step.id === "url-state-determinism"
    );
    const diagnosticsStep = DEFAULT_QA_BASELINE_STEPS.find(
      (step) => step.id === "url-state-diagnostics-summary"
    );

    expect(stepIds).toEqual([
      "url-state-determinism",
      "url-state-diagnostics-summary",
      "installer-guardrail",
      "catalog-verification-artifact",
      "release-checklist"
    ]);
    expect(urlStateStep?.env).toMatchObject({
      URL_STATE_JSON_PATH: DEFAULT_QA_BASELINE_URL_STATE_JSON_PATH,
      URL_STATE_LOG_PATH: DEFAULT_QA_BASELINE_URL_STATE_LOG_PATH
    });
    expect(diagnosticsStep).toMatchObject({
      command: "node",
      args: ["scripts/assert-url-state-diagnostics.mjs"]
    });
    expect(diagnosticsStep?.env).toMatchObject({
      URL_STATE_JSON_PATH: DEFAULT_QA_BASELINE_URL_STATE_JSON_PATH,
      URL_STATE_LOG_PATH: DEFAULT_QA_BASELINE_URL_STATE_LOG_PATH
    });
  });

  it("runs steps in deterministic order and writes summary totals", () => {
    const executionOrder = [];
    const artifactDir = makeTempDir();
    const nowValues = [
      "2026-01-02T03:00:00.000Z",
      "2026-01-02T03:00:00.100Z",
      "2026-01-02T03:00:00.250Z",
      "2026-01-02T03:00:00.300Z",
      "2026-01-02T03:00:00.450Z",
      "2026-01-02T03:00:00.500Z",
      "2026-01-02T03:00:00.800Z",
      "2026-01-02T03:00:00.900Z"
    ];
    let nowIndex = 0;
    const steps = [
      { id: "step-a", title: "Step A", command: "npm", args: ["run", "a"] },
      { id: "step-b", title: "Step B", command: "npm", args: ["run", "b"] },
      { id: "step-c", title: "Step C", command: "npm", args: ["run", "c"] }
    ];

    const summary = runQaBaseline({
      artifactDir,
      steps,
      runStep: (step) => {
        executionOrder.push(step.id);
        if (step.id === "step-b") {
          return { ok: false, exitCode: 2, output: "failed" };
        }

        return { ok: true, exitCode: 0, output: "passed" };
      },
      now: () => nowValues[nowIndex++] ?? nowValues.at(-1)
    });

    expect(executionOrder).toEqual(["step-a", "step-b", "step-c"]);
    expect(summary.failFastEnabled).toBe(false);
    expect(summary.configuredStepCount).toBe(3);
    expect(summary.executedCount).toBe(3);
    expect(summary.skippedCount).toBe(0);
    expect(summary.aborted).toBe(false);
    expect(summary.passedCount).toBe(2);
    expect(summary.failedCount).toBe(1);
    expect(summary.totalCount).toBe(3);
    expect(summary.statusWord).toBe("FAIL");

    const summaryJsonPath = path.join(artifactDir, "summary.json");
    const summaryJson = JSON.parse(readFileSync(summaryJsonPath, "utf8"));
    const summaryMarkdownPath = path.join(artifactDir, "summary.md");
    const summaryMarkdown = readFileSync(summaryMarkdownPath, "utf8");

    expect(summaryJson.results).toEqual([
      expect.objectContaining({
        id: "step-a",
        command: "npm run a",
        exitCode: 0,
        startedAt: "2026-01-02T03:00:00.100Z",
        finishedAt: "2026-01-02T03:00:00.250Z",
        durationMs: 150
      }),
      expect.objectContaining({
        id: "step-b",
        command: "npm run b",
        exitCode: 2,
        startedAt: "2026-01-02T03:00:00.300Z",
        finishedAt: "2026-01-02T03:00:00.450Z",
        durationMs: 150
      }),
      expect.objectContaining({
        id: "step-c",
        command: "npm run c",
        exitCode: 0,
        startedAt: "2026-01-02T03:00:00.500Z",
        finishedAt: "2026-01-02T03:00:00.800Z",
        durationMs: 300
      })
    ]);
    expect(summaryJson.failFastEnabled).toBe(false);
    expect(summaryJson.configuredStepCount).toBe(3);
    expect(summaryJson.executedCount).toBe(3);
    expect(summaryJson.skippedCount).toBe(0);
    expect(summaryJson.aborted).toBe(false);
    expect(summaryMarkdown).toContain("- Totals: 2 passed, 1 failed, 3 total");
    expect(summaryMarkdown).toContain("- Execution mode: full-run");
    expect(summaryMarkdown).toContain("- Steps: 3 executed, 0 skipped, 3 configured");
    expect(summaryMarkdown).toContain("- Aborted early: no");
    expect(summaryMarkdown).toContain("## Step B (step-b)");
    expect(summaryMarkdown).toContain("- Status: FAIL");
    expect(summaryMarkdown).toContain("- Command: `npm run b`");
    expect(summaryMarkdown).toContain("- Duration (ms): 150");
    expect(summaryMarkdown).toContain("step-b.log");
  });

  it("stops at first failure in fail-fast mode and keeps deterministic totals", () => {
    const executionOrder = [];
    const artifactDir = makeTempDir();
    const nowValues = [
      "2026-01-02T04:00:00.000Z",
      "2026-01-02T04:00:00.050Z",
      "2026-01-02T04:00:00.150Z",
      "2026-01-02T04:00:00.200Z",
      "2026-01-02T04:00:00.400Z",
      "2026-01-02T04:00:00.500Z"
    ];
    let nowIndex = 0;
    const steps = [
      { id: "step-a", title: "Step A", command: "npm", args: ["run", "a"] },
      { id: "step-b", title: "Step B", command: "npm", args: ["run", "b"] },
      { id: "step-c", title: "Step C", command: "npm", args: ["run", "c"] }
    ];

    const summary = runQaBaseline({
      artifactDir,
      steps,
      failFast: true,
      runStep: (step) => {
        executionOrder.push(step.id);
        if (step.id === "step-b") {
          return { ok: false, exitCode: 11, output: "stop-here" };
        }

        return { ok: true, exitCode: 0, output: "ok" };
      },
      now: () => nowValues[nowIndex++] ?? nowValues.at(-1)
    });

    expect(executionOrder).toEqual(["step-a", "step-b"]);
    expect(summary.failFastEnabled).toBe(true);
    expect(summary.configuredStepCount).toBe(3);
    expect(summary.executedCount).toBe(2);
    expect(summary.skippedCount).toBe(1);
    expect(summary.aborted).toBe(true);
    expect(summary.passedCount).toBe(1);
    expect(summary.failedCount).toBe(1);
    expect(summary.totalCount).toBe(2);
    expect(summary.statusWord).toBe("FAIL");

    const summaryJsonPath = path.join(artifactDir, "summary.json");
    const summaryJson = JSON.parse(readFileSync(summaryJsonPath, "utf8"));
    const summaryMarkdownPath = path.join(artifactDir, "summary.md");
    const summaryMarkdown = readFileSync(summaryMarkdownPath, "utf8");

    expect(summaryJson.results).toHaveLength(2);
    expect(summaryJson.results.map((result) => result.id)).toEqual(["step-a", "step-b"]);
    expect(summaryJson.results[1]).toMatchObject({
      command: "npm run b",
      exitCode: 11,
      startedAt: "2026-01-02T04:00:00.200Z",
      finishedAt: "2026-01-02T04:00:00.400Z",
      durationMs: 200
    });
    expect(summaryMarkdown).toContain("- Execution mode: fail-fast");
    expect(summaryMarkdown).toContain("- Steps: 2 executed, 1 skipped, 3 configured");
    expect(summaryMarkdown).toContain("- Aborted early: yes (1 step skipped)");
    expect(summaryMarkdown).toContain("- Totals: 1 passed, 1 failed, 2 total");
    expect(summaryMarkdown).not.toContain("## Step C (step-c)");
  });
});
