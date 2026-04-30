import { describe, expect, it } from "vitest";
import type { InstallerScript } from "../types";
import {
  ALL_FILTER_OPTION,
  LAST_VERIFIED_SORT_OPTION,
  TRUST_STATE_SORT_OPTION,
  UNKNOWN_FILTER_OPTION,
  filterInstallerScripts,
  getScriptVerificationStatus,
  sortInstallerScripts
} from "./filterScripts";

const scripts: InstallerScript[] = [
  {
    id: "verified-script",
    name: "Verified Script",
    category: "Testing",
    command: "echo verified",
    description: "Verified metadata",
    platformNotes: "macOS",
    trustSafetyNotes: "safe",
    sourceUrl: "https://example.com/verified",
    prerequisites: ["Node.js"],
    verifyCommand: "echo ok",
    rollbackCommand: "echo rollback",
    maintainer: "Installr",
    lastVerifiedAt: "2026-04-05T00:00:00.000Z",
    verifiedPlatforms: ["macOS"],
    verificationStatus: "verified"
  },
  {
    id: "stale-script",
    name: "Stale Script",
    category: "Testing",
    command: "echo stale",
    description: "Stale metadata",
    platformNotes: "Linux",
    trustSafetyNotes: "safe",
    sourceUrl: "https://example.com/stale",
    prerequisites: ["Node.js"],
    verifyCommand: "echo ok",
    rollbackCommand: "echo rollback",
    maintainer: "Installr",
    lastVerifiedAt: "2025-10-01T00:00:00.000Z",
    verifiedPlatforms: ["Linux"],
    verificationStatus: "stale"
  },
  {
    id: "unknown-script",
    name: "Unknown Script",
    category: "Testing",
    command: "echo unknown",
    description: "Unknown metadata",
    platformNotes: "Windows",
    trustSafetyNotes: "safe",
    sourceUrl: "https://example.com/unknown",
    prerequisites: ["Node.js"],
    verifyCommand: "echo ok",
    rollbackCommand: "echo rollback",
    maintainer: "Installr",
    lastVerifiedAt: "",
    verifiedPlatforms: ["Windows"],
    verificationStatus: "verified"
  }
];

describe("filterScripts", () => {
  it("maps unsupported or incomplete verification metadata to Unknown", () => {
    expect(getScriptVerificationStatus({ ...scripts[0], verificationStatus: "pending" as never })).toBe(
      UNKNOWN_FILTER_OPTION
    );
    expect(getScriptVerificationStatus({ ...scripts[0], verificationStatus: "" as never })).toBe(
      UNKNOWN_FILTER_OPTION
    );
  });

  it("filters deterministically by trust-state option", () => {
    const filtered = filterInstallerScripts(scripts, {
      searchQuery: "",
      selectedCategory: ALL_FILTER_OPTION,
      selectedPlatform: ALL_FILTER_OPTION,
      selectedVerificationStatus: UNKNOWN_FILTER_OPTION
    });

    expect(filtered.map((script) => script.id)).toEqual(["unknown-script"]);
  });

  it("sorts by trust-state and newest verification date deterministically", () => {
    const sorted = sortInstallerScripts(scripts, TRUST_STATE_SORT_OPTION);

    expect(sorted.map((script) => script.id)).toEqual([
      "verified-script",
      "stale-script",
      "unknown-script"
    ]);
  });

  it("sorts by last verified date with unknown metadata last", () => {
    const sorted = sortInstallerScripts(scripts, LAST_VERIFIED_SORT_OPTION);

    expect(sorted.map((script) => script.id)).toEqual([
      "verified-script",
      "stale-script",
      "unknown-script"
    ]);
  });
});
