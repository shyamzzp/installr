import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(path.join(tmpdir(), "installr-benchmark-catalog-"));
  tempDirs.push(dir);
  return dir;
}

function baseArgs(artifactPath: string): string[] {
  return [
    "tsx",
    "scripts/benchmark-catalog-performance.ts",
    "--artifact",
    artifactPath,
    "--generated-at",
    "2026-04-06T00:00:00.000Z",
    "--sample-size",
    "240",
    "--warmup-iterations",
    "2",
    "--iterations",
    "5"
  ];
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) {
      rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe("benchmark-catalog-performance script", () => {
  it("writes machine-readable benchmark artifact and passes with realistic budgets", () => {
    const tempDir = makeTempDir();
    const artifactPath = path.join(tempDir, "catalog-performance.json");

    execFileSync(
      "npx",
      [
        ...baseArgs(artifactPath),
        "--search-budget-ms",
        "40",
        "--filter-sort-budget-ms",
        "40",
        "--render-budget-ms",
        "120"
      ],
      {
        cwd: process.cwd(),
        encoding: "utf8",
        stdio: "pipe"
      }
    );

    expect(existsSync(artifactPath)).toBe(true);

    const report = JSON.parse(readFileSync(artifactPath, "utf8"));

    expect(report.schemaVersion).toBe("1.0");
    expect(report.benchmark).toBe("catalog-interaction");
    expect(report.generatedAt).toBe("2026-04-06T00:00:00.000Z");
    expect(report.summary.status).toBe("pass");
    expect(report.summary.failedScenarios).toBe(0);
    expect(report.scenarios).toHaveLength(3);
    expect(report.scenarios.every((scenario: { status: string }) => scenario.status === "pass")).toBe(
      true
    );
  });

  it("fails when budget thresholds are exceeded", () => {
    const tempDir = makeTempDir();
    const artifactPath = path.join(tempDir, "catalog-performance-fail.json");

    const run = spawnSync(
      "npx",
      [
        ...baseArgs(artifactPath),
        "--search-budget-ms",
        "0.0001",
        "--filter-sort-budget-ms",
        "0.0001",
        "--render-budget-ms",
        "0.0001"
      ],
      {
        cwd: process.cwd(),
        encoding: "utf8",
        stdio: "pipe"
      }
    );

    expect(run.status).toBe(1);
    expect(existsSync(artifactPath)).toBe(true);

    const report = JSON.parse(readFileSync(artifactPath, "utf8"));

    expect(report.summary.status).toBe("fail");
    expect(report.summary.failedScenarios).toBeGreaterThan(0);
    expect(report.scenarios.some((scenario: { status: string }) => scenario.status === "fail")).toBe(
      true
    );
  });
});
