import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import {
  REQUIRED_URL_STATE_PERMUTATION_ASSERTIONS,
  checkUrlStateDiagnosticsSummary
} from "./assert-url-state-diagnostics.mjs";

const tempDirs = [];

function makeTempDir() {
  const dir = mkdtempSync(path.join(tmpdir(), "url-state-diagnostics-"));
  tempDirs.push(dir);
  return dir;
}

function makeArtifacts(dir, report) {
  const logPath = path.join(dir, "url-state-vitest.log");
  const jsonPath = path.join(dir, "url-state-vitest.json");

  writeFileSync(logPath, "vitest output", "utf8");
  writeFileSync(jsonPath, JSON.stringify(report, null, 2), "utf8");

  return { logPath, jsonPath };
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();

    if (dir) {
      rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe("checkUrlStateDiagnosticsSummary", () => {
  it("fails when URL-state diagnostics artifacts are missing", () => {
    const dir = makeTempDir();

    const result = checkUrlStateDiagnosticsSummary({
      logPath: path.join(dir, "missing.log"),
      jsonPath: path.join(dir, "missing.json")
    });

    expect(result.ok).toBe(false);
    expect(result.output).toMatch(/missing/i);
    expect(result.output).toMatch(/test:url-state:determinism/);
  });

  it("fails when reload/navigation permutation assertions are missing", () => {
    const dir = makeTempDir();
    const { logPath, jsonPath } = makeArtifacts(dir, {
      success: true,
      numTotalTests: 3,
      numPassedTests: 3,
      numFailedTests: 0,
      testResults: [
        {
          assertionResults: [
            {
              fullName: "DashboardPage URL-state stress determinism smoke-check"
            }
          ]
        }
      ]
    });

    const result = checkUrlStateDiagnosticsSummary({ logPath, jsonPath });

    expect(result.ok).toBe(false);
    expect(result.output).toMatch(/required reload\/navigation permutation assertions/i);
    expect(result.output).toMatch(/Totals: passed=3, failed=0, total=3/);

    for (const expectedAssertion of REQUIRED_URL_STATE_PERMUTATION_ASSERTIONS) {
      expect(result.output).toContain(expectedAssertion);
    }
  });

  it("passes when diagnostics include required permutation assertions and totals", () => {
    const dir = makeTempDir();
    const { logPath, jsonPath } = makeArtifacts(dir, {
      success: true,
      numTotalTests: 2,
      numPassedTests: 2,
      numFailedTests: 0,
      testResults: [
        {
          assertionResults: REQUIRED_URL_STATE_PERMUTATION_ASSERTIONS.map((fullName) => ({
            fullName,
            status: "passed"
          }))
        }
      ]
    });

    const result = checkUrlStateDiagnosticsSummary({ logPath, jsonPath });

    expect(result.ok).toBe(true);
    expect(result.output).toMatch(/passed=2, failed=0, total=2/);
    expect(result.output).toMatch(/2\/2 present/);
  });
});
