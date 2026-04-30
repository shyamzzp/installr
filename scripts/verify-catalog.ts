import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { installerScripts } from "../src/data/installerScripts";
import {
  verifyInstallerCatalog,
  type CatalogVerificationReport
} from "../src/lib/verifyInstallerCatalog";

const DEFAULT_ARTIFACT_PATH = "artifacts/verification/latest.json";

type ParsedCliArgs = {
  artifactPath: string;
  referenceNow: Date;
  generatedAt: Date;
  staleThresholdDays?: number;
};

function printUsageAndExit(errorMessage: string): never {
  console.error(errorMessage);
  console.error(
    [
      "",
      "Usage:",
      "  tsx scripts/verify-catalog.ts [--artifact <path>] [--reference-now <iso-date>] [--generated-at <iso-date>] [--stale-threshold-days <integer>]",
      "",
      "Defaults:",
      `  --artifact ${DEFAULT_ARTIFACT_PATH}`,
      "  --reference-now current UTC timestamp",
      "  --generated-at current UTC timestamp"
    ].join("\n")
  );
  process.exit(1);
}

function parseIntegerOption(value: string, optionName: string): number {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    printUsageAndExit(`Invalid ${optionName} value "${value}". Provide a positive integer.`);
  }
  return parsed;
}

function parseIsoDate(value: string, optionName: string): Date {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    printUsageAndExit(`Invalid ${optionName} value "${value}". Provide a valid ISO-8601 date.`);
  }
  return parsed;
}

function parseArgs(argv: string[]): ParsedCliArgs {
  let artifactPath = DEFAULT_ARTIFACT_PATH;
  let referenceNow = new Date();
  let generatedAt = new Date();
  let staleThresholdDays: number | undefined;

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];

    if (arg === "--artifact") {
      const next = argv[index + 1];
      if (!next) {
        printUsageAndExit("Missing value for --artifact.");
      }
      artifactPath = next;
      index += 1;
      continue;
    }

    if (arg === "--reference-now") {
      const next = argv[index + 1];
      if (!next) {
        printUsageAndExit("Missing value for --reference-now.");
      }
      referenceNow = parseIsoDate(next, "--reference-now");
      index += 1;
      continue;
    }

    if (arg === "--generated-at") {
      const next = argv[index + 1];
      if (!next) {
        printUsageAndExit("Missing value for --generated-at.");
      }
      generatedAt = parseIsoDate(next, "--generated-at");
      index += 1;
      continue;
    }

    if (arg === "--stale-threshold-days") {
      const next = argv[index + 1];
      if (!next) {
        printUsageAndExit("Missing value for --stale-threshold-days.");
      }
      staleThresholdDays = parseIntegerOption(next, "--stale-threshold-days");
      index += 1;
      continue;
    }

    printUsageAndExit(`Unknown option "${arg}".`);
  }

  return {
    artifactPath,
    referenceNow,
    generatedAt,
    staleThresholdDays
  };
}

function writeArtifact(artifactPath: string, report: CatalogVerificationReport): void {
  const absoluteArtifactPath = path.resolve(process.cwd(), artifactPath);
  mkdirSync(path.dirname(absoluteArtifactPath), { recursive: true });
  writeFileSync(absoluteArtifactPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
}

function main(): void {
  const args = parseArgs(process.argv.slice(2));
  const report = verifyInstallerCatalog(installerScripts, {
    referenceNow: args.referenceNow,
    generatedAt: args.generatedAt,
    staleThresholdDays: args.staleThresholdDays
  });

  writeArtifact(args.artifactPath, report);

  console.log(`Catalog verification artifact written to ${args.artifactPath}`);
  console.log(
    [
      `- Total entries: ${report.summary.totalEntries}`,
      `- Verified entries: ${report.summary.verifiedEntries}`,
      `- Stale entries: ${report.summary.staleEntries}`,
      `- Failed entries: ${report.summary.failedEntries}`,
      `- Total failures: ${report.summary.totalFailures}`
    ].join("\n")
  );

  if (report.summary.status === "fail") {
    process.exit(1);
  }
}

main();
