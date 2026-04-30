import { describe, expect, it } from "vitest";
import { installerScripts } from "../data/installerScripts";
import type { InstallerScript } from "../types";
import { verifyInstallerCatalog } from "./verifyInstallerCatalog";

const REFERENCE_NOW = new Date("2026-04-06T00:00:00.000Z");
const GENERATED_AT = new Date("2026-04-06T00:00:00.000Z");

function cloneScripts(): InstallerScript[] {
  return installerScripts.map((script) => ({
    ...script,
    prerequisites: [...script.prerequisites],
    verifiedPlatforms: [...script.verifiedPlatforms]
  }));
}

describe("verifyInstallerCatalog", () => {
  it("produces a passing verification report for seeded catalog data", () => {
    const report = verifyInstallerCatalog(cloneScripts(), {
      referenceNow: REFERENCE_NOW,
      generatedAt: GENERATED_AT
    });

    expect(report.summary.totalEntries).toBe(installerScripts.length);
    expect(report.summary.verifiedEntries).toBe(installerScripts.length);
    expect(report.summary.staleEntries).toBe(0);
    expect(report.summary.failedEntries).toBe(0);
    expect(report.summary.status).toBe("pass");
    expect(report.metadataParity.totalEntries).toBe(installerScripts.length);
    expect(report.metadataParity.catalogIds.length).toBe(installerScripts.length);
    expect(report.metadataParity.categoryLabels.length).toBeGreaterThan(0);
    expect(report.metadataParity.categoryMembership.length).toBe(
      report.metadataParity.categoryLabels.length
    );
    expect(report.entries.every((entry) => entry.status === "verified")).toBe(true);
    expect(report.entries.every((entry) => entry.category.length > 0)).toBe(true);
    expect(
      report.entries.every((entry) => entry.governedMetadata.command.length > 0)
    ).toBe(true);
  });

  it("records actionable failures for invalid metadata", () => {
    const scripts = cloneScripts();
    scripts[0].id = "Paperclip Invalid Id";
    scripts[0].verificationStatus = "stale";

    const report = verifyInstallerCatalog(scripts, {
      referenceNow: REFERENCE_NOW,
      generatedAt: GENERATED_AT
    });

    const failingEntry = report.entries.find((entry) => entry.catalogIndex === 0);
    expect(failingEntry?.status).toBe("failed");
    expect(failingEntry?.failures).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          field: "id",
          rule: "kebab-case pattern"
        }),
        expect.objectContaining({
          field: "verificationStatus",
          rule: "must match 90-day freshness window"
        })
      ])
    );
    expect(report.summary.failedEntries).toBeGreaterThan(0);
    expect(report.summary.status).toBe("fail");
  });

  it("returns deterministic output for the same inputs and options", () => {
    const scripts = cloneScripts();

    const first = verifyInstallerCatalog(scripts, {
      referenceNow: REFERENCE_NOW,
      generatedAt: GENERATED_AT
    });
    const second = verifyInstallerCatalog(scripts, {
      referenceNow: REFERENCE_NOW,
      generatedAt: GENERATED_AT
    });

    expect(second).toEqual(first);
  });
});
