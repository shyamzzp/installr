import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(path.join(tmpdir(), "installr-verify-catalog-"));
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

describe("verify-catalog script", () => {
  it("writes machine-readable verification artifact", () => {
    const tempDir = makeTempDir();
    const artifactPath = path.join(tempDir, "latest.json");

    execFileSync(
      "npx",
      [
        "tsx",
        "scripts/verify-catalog.ts",
        "--artifact",
        artifactPath,
        "--reference-now",
        "2026-04-06T00:00:00.000Z",
        "--generated-at",
        "2026-04-06T00:00:00.000Z"
      ],
      {
        cwd: process.cwd(),
        encoding: "utf8",
        stdio: "pipe"
      }
    );

    expect(existsSync(artifactPath)).toBe(true);
    const report = JSON.parse(readFileSync(artifactPath, "utf8"));

    expect(report.schemaVersion).toBe("1.1");
    expect(report.generatedAt).toBe("2026-04-06T00:00:00.000Z");
    expect(report.referenceNow).toBe("2026-04-06T00:00:00.000Z");
    expect(report.summary.status).toBe("pass");
    expect(report.summary.failedEntries).toBe(0);
    expect(report.metadataParity.totalEntries).toBe(report.entries.length);
    expect(report.metadataParity.catalogIds.length).toBe(report.entries.length);
    expect(report.metadataParity.categoryLabels.length).toBeGreaterThan(0);
    expect(report.metadataParity.categoryMembership).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          category: expect.any(String),
          ids: expect.any(Array)
        })
      ])
    );
    expect(report.metadataParity.governedMetadataFields).toEqual([
      "command",
      "sourceUrl",
      "verifyCommand",
      "rollbackCommand",
      "maintainer",
      "lastVerifiedAt",
      "verifiedPlatforms",
      "verificationStatus"
    ]);
    expect(report.entries.length).toBeGreaterThan(0);
    expect(
      report.entries.every((entry: { status: string }) => entry.status === "verified")
    ).toBe(true);
    expect(
      report.entries.every(
        (entry: { governedMetadata?: { command?: string } }) =>
          typeof entry.governedMetadata?.command === "string"
      )
    ).toBe(true);
    expect(
      report.entries.every((entry: { category?: string }) => typeof entry.category === "string")
    ).toBe(true);
  });
});
