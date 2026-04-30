import type { InstallerScript, VerificationStatus, VerifiedPlatform } from "../types";

type LocalStorageLike = Pick<Storage, "getItem" | "setItem">;

export type CatalogSnapshot = {
  scripts: InstallerScript[];
  cachedAt: string;
};

export const CATALOG_SNAPSHOT_STORAGE_KEY = "installr.catalog.last-known-good.v1";

const VERIFIED_PLATFORMS: VerifiedPlatform[] = ["macOS", "Linux", "Windows"];
const VERIFICATION_STATUSES: VerificationStatus[] = ["verified", "stale"];

function getStorage(storage?: LocalStorageLike): LocalStorageLike | null {
  if (storage) {
    return storage;
  }

  if (typeof window === "undefined" || !window.localStorage) {
    return null;
  }

  return window.localStorage;
}

function isInstallerScript(candidate: unknown): candidate is InstallerScript {
  if (!candidate || typeof candidate !== "object") {
    return false;
  }

  const script = candidate as Partial<InstallerScript>;

  return (
    typeof script.id === "string" &&
    typeof script.name === "string" &&
    typeof script.category === "string" &&
    typeof script.command === "string" &&
    typeof script.description === "string" &&
    typeof script.platformNotes === "string" &&
    typeof script.trustSafetyNotes === "string" &&
    typeof script.sourceUrl === "string" &&
    Array.isArray(script.prerequisites) &&
    script.prerequisites.every((item) => typeof item === "string") &&
    typeof script.verifyCommand === "string" &&
    typeof script.rollbackCommand === "string" &&
    typeof script.maintainer === "string" &&
    typeof script.lastVerifiedAt === "string" &&
    Array.isArray(script.verifiedPlatforms) &&
    script.verifiedPlatforms.every(
      (platform): platform is VerifiedPlatform => VERIFIED_PLATFORMS.includes(platform as VerifiedPlatform)
    ) &&
    typeof script.verificationStatus === "string" &&
    VERIFICATION_STATUSES.includes(script.verificationStatus as VerificationStatus)
  );
}

function isCatalogSnapshot(candidate: unknown): candidate is CatalogSnapshot {
  if (!candidate || typeof candidate !== "object") {
    return false;
  }

  const snapshot = candidate as Partial<CatalogSnapshot>;
  const isTimestampValid =
    typeof snapshot.cachedAt === "string" && !Number.isNaN(Date.parse(snapshot.cachedAt));

  return Array.isArray(snapshot.scripts) && snapshot.scripts.every(isInstallerScript) && isTimestampValid;
}

export function persistCatalogSnapshot(
  scripts: InstallerScript[],
  storage?: LocalStorageLike
): void {
  const resolvedStorage = getStorage(storage);

  if (!resolvedStorage) {
    return;
  }

  const snapshot: CatalogSnapshot = {
    scripts,
    cachedAt: new Date().toISOString()
  };

  try {
    resolvedStorage.setItem(CATALOG_SNAPSHOT_STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage errors because persistence is best-effort.
  }
}

export function readCatalogSnapshot(storage?: LocalStorageLike): CatalogSnapshot | null {
  const resolvedStorage = getStorage(storage);

  if (!resolvedStorage) {
    return null;
  }

  let rawSnapshot: string | null = null;
  try {
    rawSnapshot = resolvedStorage.getItem(CATALOG_SNAPSHOT_STORAGE_KEY);
  } catch {
    return null;
  }

  if (!rawSnapshot) {
    return null;
  }

  try {
    const parsedSnapshot: unknown = JSON.parse(rawSnapshot);
    return isCatalogSnapshot(parsedSnapshot) ? parsedSnapshot : null;
  } catch {
    return null;
  }
}
