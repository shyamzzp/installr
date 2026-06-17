import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { checkVerificationArtifact, getChecklistChecks } from "./release-checklist.mjs";

const tempDirs = [];

function makeTempArtifactPath(fileName = "verification.json") {
  const dir = mkdtempSync(path.join(tmpdir(), "release-checklist-"));
  tempDirs.push(dir);
  return path.join(dir, fileName);
}

function writeArtifact(filePath, artifact) {
  writeFileSync(filePath, JSON.stringify(artifact, null, 2), "utf8");
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();

    if (dir) {
      rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe("checkVerificationArtifact", () => {
  it("includes catalog performance budget gate in default checklist", () => {
    const checks = getChecklistChecks();
    const gate = checks.find((check) => check.id === "catalog-performance");

    expect(gate).toBeDefined();
    expect(gate?.title).toBe("Catalog performance budget gate");
  });

  it("fails when artifact is missing", () => {
    const result = checkVerificationArtifact({ artifactPath: "/tmp/does-not-exist.json" });

    expect(result.ok).toBe(false);
    expect(result.output).toMatch(/missing/);
  });

  it("fails when generated timestamp is older than freshness window", () => {
    const artifactPath = makeTempArtifactPath();
    const now = Date.parse("2026-04-06T00:00:00.000Z");

    writeArtifact(artifactPath, {
      generatedAt: "2026-04-04T20:00:00.000Z",
      entries: [{ id: "python", status: "verified" }]
    });

    const result = checkVerificationArtifact({
      artifactPath,
      freshnessHours: 24,
      now
    });

    expect(result.ok).toBe(false);
    expect(result.output).toMatch(/stale/);
  });

  it("fails when entries include stale or failed statuses", () => {
    const artifactPath = makeTempArtifactPath();
    const now = Date.parse("2026-04-06T00:00:00.000Z");

    writeArtifact(artifactPath, {
      generatedAt: "2026-04-05T23:00:00.000Z",
      entries: [
        { id: "python", status: "verified" },
        { id: "terraform", status: "stale", reason: "last run > 90 days" },
        { id: "docker", status: "failed", reason: "verify command exited 1" }
      ]
    });

    const result = checkVerificationArtifact({ artifactPath, freshnessHours: 24, now });

    expect(result.ok).toBe(false);
    expect(result.output).toMatch(/Stale verification entries detected/);
    expect(result.output).toMatch(/Failed verification entries detected/);
  });

  it("fails when entries include unknown status values", () => {
    const artifactPath = makeTempArtifactPath();
    const now = Date.parse("2026-04-06T00:00:00.000Z");

    writeArtifact(artifactPath, {
      generatedAt: "2026-04-05T23:00:00.000Z",
      entries: [{ id: "python", status: "pending" }]
    });

    const result = checkVerificationArtifact({ artifactPath, freshnessHours: 24, now });

    expect(result.ok).toBe(false);
    expect(result.output).toMatch(/Unknown verification statuses detected/);
  });

  it("passes with a fresh artifact and passing statuses", () => {
    const artifactPath = makeTempArtifactPath();
    const now = Date.parse("2026-04-06T00:00:00.000Z");

    writeArtifact(artifactPath, {
      createdAt: "2026-04-05T23:45:00.000Z",
      results: [
        { scriptId: "python", result: "verified" },
        { scriptId: "terraform", result: "pass" },
        { scriptId: "docker", result: "success" }
      ]
    });

    const result = checkVerificationArtifact({ artifactPath, freshnessHours: 24, now });

    expect(result.ok).toBe(true);
    expect(result.output).toMatch(/fresh/);
    expect(result.output).toMatch(/3 passing entries/);
  });
});
