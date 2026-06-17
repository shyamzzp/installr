import { describe, expect, it } from "vitest";
import type { InstallerScript } from "../types";
import { getTrustStateViewModel } from "./trustState";

const baseScript: InstallerScript = {
  id: "test-script",
  name: "Test Script",
  category: "Testing",
  command: "echo test",
  description: "A script used by tests.",
  platformNotes: "Runs everywhere.",
  trustSafetyNotes: "Safe for tests.",
  sourceUrl: "https://example.com",
  prerequisites: ["Node.js 18+"],
  verifyCommand: "echo verify",
  rollbackCommand: "echo rollback",
  maintainer: "Installr Core",
  lastVerifiedAt: "2026-04-01T00:00:00.000Z",
  verifiedPlatforms: ["macOS"],
  verificationStatus: "verified"
};

describe("getTrustStateViewModel", () => {
  it("returns verified trust state details", () => {
    const result = getTrustStateViewModel(baseScript, {
      now: new Date("2026-04-06T00:00:00.000Z")
    });

    expect(result).toEqual({
      badgeLabel: "Verified",
      badgeTone: "verified",
      freshnessLabel: "Last verified 2026-04-01 (5 days ago)."
    });
  });

  it("returns stale trust state details", () => {
    const result = getTrustStateViewModel(
      {
        ...baseScript,
        verificationStatus: "stale",
        lastVerifiedAt: "2025-12-01T00:00:00.000Z"
      },
      { now: new Date("2026-04-06T00:00:00.000Z") }
    );

    expect(result.badgeLabel).toBe("Stale");
    expect(result.badgeTone).toBe("stale");
    expect(result.freshnessLabel).toContain("Re-verify this script before use.");
  });

  it("returns unknown state when metadata is incomplete", () => {
    const result = getTrustStateViewModel({
      ...baseScript,
      lastVerifiedAt: ""
    });

    expect(result).toEqual({
      badgeLabel: "Unknown",
      badgeTone: "unknown",
      freshnessLabel: "Verification metadata unavailable. Re-validate before running."
    });
  });
});
