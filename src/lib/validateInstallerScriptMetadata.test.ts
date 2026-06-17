import { describe, expect, it } from "vitest";
import { installerScripts } from "../data/installerScripts";
import type { InstallerScript } from "../types";
import {
  assertValidInstallerScriptMetadata,
  DEFAULT_STALE_VERIFICATION_THRESHOLD_DAYS,
  validateInstallerScriptMetadata
} from "./validateInstallerScriptMetadata";

function cloneScripts(): InstallerScript[] {
  return installerScripts.map((script) => ({
    ...script,
    prerequisites: [...script.prerequisites],
    verifiedPlatforms: [...script.verifiedPlatforms]
  }));
}

describe("installer script metadata validation", () => {
  it("accepts seeded installer metadata", () => {
    expect(() => assertValidInstallerScriptMetadata(cloneScripts())).not.toThrow();
  });

  it("reports invalid id format and actionable guidance", () => {
    const scripts = cloneScripts();
    scripts[0].id = "Paperclip Onboard";

    const issues = validateInstallerScriptMetadata(scripts);
    expect(issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          index: 0,
          field: "id",
          rule: "kebab-case pattern"
        })
      ])
    );

    expect(() => assertValidInstallerScriptMetadata(scripts)).toThrowError(
      /scripts\[0\]\.id: kebab-case pattern/
    );
  });

  it("reports duplicate ids with first-seen index", () => {
    const scripts = cloneScripts();
    scripts[1].id = scripts[0].id;

    expect(() => assertValidInstallerScriptMetadata(scripts)).toThrowError(
      /scripts\[1\]\.id \(uniqueness\): unique id across all scripts/
    );
    expect(() => assertValidInstallerScriptMetadata(scripts)).toThrowError(
      /first seen at index 0/
    );
  });

  it("rejects blank required fields", () => {
    const scripts = cloneScripts();
    scripts[2].command = "   ";

    const issues = validateInstallerScriptMetadata(scripts);
    expect(issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          index: 2,
          field: "command",
          rule: "required non-empty string"
        })
      ])
    );
  });

  it("rejects command strings that fail preflight validation", () => {
    const scripts = cloneScripts();
    scripts[0].command = "brew install gh ; rm -rf /";

    expect(() => assertValidInstallerScriptMetadata(scripts)).toThrowError(
      /scripts\[0\]\.command: preflight-safe installer command shape/
    );
  });

  it("rejects invalid source provenance URL", () => {
    const scripts = cloneScripts();
    scripts[0].sourceUrl = "ftp://example.com/install";

    expect(() => assertValidInstallerScriptMetadata(scripts)).toThrowError(
      /scripts\[0\]\.sourceUrl: http\/https URL/
    );
  });

  it("rejects missing prerequisites and blank prerequisite entries", () => {
    const scripts = cloneScripts();
    scripts[0].prerequisites = [];
    scripts[1].prerequisites = ["ok", "   "];

    expect(() => assertValidInstallerScriptMetadata(scripts)).toThrowError(
      /scripts\[0\]\.prerequisites: required non-empty string array/
    );
    expect(() => assertValidInstallerScriptMetadata(scripts)).toThrowError(
      /scripts\[1\]\.prerequisites\[1\]: required non-empty string/
    );
  });

  it("rejects missing or unsupported governance metadata values", () => {
    const scripts = cloneScripts();
    scripts[0].maintainer = "";
    scripts[1].lastVerifiedAt = "not-a-date";

    (scripts[2] as unknown as { verificationStatus: string }).verificationStatus = "pending";
    (scripts[3] as unknown as { verifiedPlatforms: string[] }).verifiedPlatforms = ["Solaris"];

    expect(() => assertValidInstallerScriptMetadata(scripts)).toThrowError(
      /scripts\[0\]\.maintainer: required non-empty string/
    );
    expect(() => assertValidInstallerScriptMetadata(scripts)).toThrowError(
      /scripts\[1\]\.lastVerifiedAt: valid date string/
    );
    expect(() => assertValidInstallerScriptMetadata(scripts)).toThrowError(
      /scripts\[2\]\.verificationStatus: supported value \(verified\|stale\)/
    );
    expect(() => assertValidInstallerScriptMetadata(scripts)).toThrowError(
      /scripts\[3\]\.verifiedPlatforms\[0\]: supported platform value/
    );
  });

  it("enforces stale verification threshold window", () => {
    const scripts = cloneScripts();
    const now = new Date("2026-04-06T00:00:00.000Z");

    scripts[0].lastVerifiedAt = "2025-12-01T00:00:00.000Z";
    scripts[0].verificationStatus = "verified";

    scripts[1].lastVerifiedAt = "2026-03-25T00:00:00.000Z";
    scripts[1].verificationStatus = "stale";

    expect(() =>
      assertValidInstallerScriptMetadata(scripts, {
        now,
        staleThresholdDays: DEFAULT_STALE_VERIFICATION_THRESHOLD_DAYS
      })
    ).toThrowError(/scripts\[0\]\.verificationStatus: must match 90-day freshness window/);
    expect(() =>
      assertValidInstallerScriptMetadata(scripts, {
        now,
        staleThresholdDays: DEFAULT_STALE_VERIFICATION_THRESHOLD_DAYS
      })
    ).toThrowError(/scripts\[1\]\.verificationStatus: must match 90-day freshness window/);
  });
});
