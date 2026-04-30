import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import {
  checkUrlStateArtifacts,
  getInstallerGuardrailChecks
} from "./installer-guardrail.mjs";

const tempDirs = [];

function makeTempDir() {
  const dir = mkdtempSync(path.join(tmpdir(), "installer-guardrail-"));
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

describe("getInstallerGuardrailChecks", () => {
  it("includes URL-state stress and artifact validation checks", () => {
    const checks = getInstallerGuardrailChecks();
    const checkIds = checks.map((check) => check.id);

    expect(checkIds).toContain("command-preflight-validator");
    expect(checkIds).toContain("provenance-trust-rendering-regressions");
    expect(checkIds).toContain("url-state-determinism-stress");
    expect(checkIds).toContain("url-state-artifacts");
  });
});

describe("checkUrlStateArtifacts", () => {
  it("fails when URL-state report artifacts are missing", () => {
    const tempDir = makeTempDir();
    const result = checkUrlStateArtifacts({
      logPath: path.join(tempDir, "missing.log"),
      jsonPath: path.join(tempDir, "missing.json")
    });

    expect(result.ok).toBe(false);
    expect(result.output).toMatch(/missing/i);
  });

  it("fails when report indicates failed tests", () => {
    const tempDir = makeTempDir();
    const logPath = path.join(tempDir, "url-state.log");
    const jsonPath = path.join(tempDir, "url-state.json");

    writeFileSync(logPath, "vitest output", "utf8");
    writeFileSync(
      jsonPath,
      JSON.stringify({
        success: false,
        numTotalTests: 3,
        numPassedTests: 2,
        numFailedTests: 1
      }),
      "utf8"
    );

    const result = checkUrlStateArtifacts({ logPath, jsonPath });

    expect(result.ok).toBe(false);
    expect(result.output).toMatch(/regression/i);
  });

  it("passes when report indicates deterministic success", () => {
    const tempDir = makeTempDir();
    const logPath = path.join(tempDir, "url-state.log");
    const jsonPath = path.join(tempDir, "url-state.json");

    writeFileSync(logPath, "vitest output", "utf8");
    writeFileSync(
      jsonPath,
      JSON.stringify({
        success: true,
        numTotalTests: 4,
        numPassedTests: 4,
        numFailedTests: 0
      }),
      "utf8"
    );

    const result = checkUrlStateArtifacts({ logPath, jsonPath });

    expect(result.ok).toBe(true);
    expect(result.output).toMatch(/4\/4 tests passed/);
  });
});
