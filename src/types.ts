export type VerifiedPlatform = "macOS" | "Linux" | "Windows";

export type VerificationStatus = "verified" | "stale";

export type InstallerScript = {
  id: string;
  name: string;
  category: string;
  command: string;
  description: string;
  platformNotes: string;
  trustSafetyNotes: string;
  sourceUrl: string;
  prerequisites: string[];
  verifyCommand: string;
  rollbackCommand: string;
  maintainer: string;
  lastVerifiedAt: string;
  verifiedPlatforms: VerifiedPlatform[];
  verificationStatus: VerificationStatus;
};
