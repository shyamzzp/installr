import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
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

function generateCatalogArtifact(filePath, { referenceNow, generatedAt }) {
  execFileSync(
    "npx",
    [
      "tsx",
      "scripts/verify-catalog.ts",
      "--artifact",
      filePath,
      "--reference-now",
      referenceNow,
      "--generated-at",
      generatedAt
    ],
    {
      cwd: process.cwd(),
      encoding: "utf8",
      stdio: "pipe"
    }
  );

  return JSON.parse(readFileSync(filePath, "utf8"));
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

  it("includes installer command safety/provenance guardrail in default checklist", () => {
    const checks = getChecklistChecks();
    const gate = checks.find((check) => check.id === "installer-command-guardrail");

    expect(gate).toBeDefined();
    expect(gate?.title).toBe("Installer command safety/provenance guardrail");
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

  it("fails when governed metadata parity drifts from catalog data", () => {
    const artifactPath = makeTempArtifactPath();
    const now = Date.parse("2026-04-06T00:00:00.000Z");

    const artifact = generateCatalogArtifact(artifactPath, {
      referenceNow: "2026-04-06T00:00:00.000Z",
      generatedAt: "2026-04-05T23:45:00.000Z"
    });

    artifact.entries[0].governedMetadata.command = `${artifact.entries[0].governedMetadata.command} && echo drift`;
    writeArtifact(artifactPath, artifact);

    const result = checkVerificationArtifact({ artifactPath, freshnessHours: 24, now });

    expect(result.ok).toBe(false);
    expect(result.output).toMatch(/Catalog taxonomy\/governed metadata parity mismatch/);
    expect(result.output).toContain(artifact.entries[0].id);
  });

  it("fails when taxonomy category labels drift from catalog data", () => {
    const artifactPath = makeTempArtifactPath();
    const now = Date.parse("2026-04-06T00:00:00.000Z");

    const artifact = generateCatalogArtifact(artifactPath, {
      referenceNow: "2026-04-06T00:00:00.000Z",
      generatedAt: "2026-04-05T23:45:00.000Z"
    });

    artifact.entries[0].category = "Developer Tooling";
    artifact.metadataParity.categoryLabels = artifact.metadataParity.categoryLabels.filter(
      (category) => category !== "Developer Tools"
    );
    artifact.metadataParity.categoryLabels.push("Developer Tooling");
    writeArtifact(artifactPath, artifact);

    const result = checkVerificationArtifact({ artifactPath, freshnessHours: 24, now });

    expect(result.ok).toBe(false);
    expect(result.output).toMatch(/missing categories:/);
    expect(result.output).toMatch(/unexpected categories:/);
    expect(result.output).toMatch(/Developer Tooling/);
  });

  it("passes with a fresh artifact and matching governed metadata parity", () => {
    const artifactPath = makeTempArtifactPath();
    const now = Date.parse("2026-04-06T00:00:00.000Z");

    generateCatalogArtifact(artifactPath, {
      referenceNow: "2026-04-06T00:00:00.000Z",
      generatedAt: "2026-04-05T23:45:00.000Z"
    });

    const result = checkVerificationArtifact({ artifactPath, freshnessHours: 24, now });

    expect(result.ok).toBe(true);
    expect(result.output).toMatch(/fresh/);
    expect(result.output).toMatch(/passing entries/);
    expect(result.output).toMatch(/taxonomy\/governed metadata parity confirmed/);
  });
});
