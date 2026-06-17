import { mkdirSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { createElement, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { InstallerCard } from "../src/components/InstallerCard";
import { installerScripts } from "../src/data/installerScripts";
import {
  ALL_FILTER_OPTION,
  LAST_VERIFIED_SORT_OPTION,
  TRUST_STATE_SORT_OPTION,
  filterInstallerScripts,
  sortInstallerScripts
} from "../src/lib/filterScripts";
import type { InstallerScript } from "../src/types";

const DEFAULT_ARTIFACT_PATH = "artifacts/performance/catalog-benchmark.latest.json";
const DEFAULT_SAMPLE_SIZE = 1200;
const DEFAULT_WARMUP_ITERATIONS = 40;
const DEFAULT_MEASURED_ITERATIONS = 90;
const DEFAULT_RENDER_BATCH_SIZE = 60;

const DEFAULT_BUDGETS_MS = {
  search: 8,
  filterSort: 10,
  render: 35
} as const;

type BenchmarkBudgets = {
  search: number;
  filterSort: number;
  render: number;
};

type ParsedCliArgs = {
  artifactPath: string;
  generatedAt: Date;
  sampleSize: number;
  warmupIterations: number;
  measuredIterations: number;
  budgetsMs: BenchmarkBudgets;
};

type ScenarioResult = {
  id: string;
  title: string;
  budgetMs: number;
  status: "pass" | "fail";
  stats: {
    minMs: number;
    meanMs: number;
    medianMs: number;
    p95Ms: number;
    maxMs: number;
  };
  checksum: number;
};

type BenchmarkArtifact = {
  schemaVersion: "1.0";
  benchmark: "catalog-interaction";
  generatedAt: string;
  config: {
    sampleSize: number;
    warmupIterations: number;
    measuredIterations: number;
    renderBatchSize: number;
    budgetsMs: BenchmarkBudgets;
  };
  environment: {
    nodeVersion: string;
    platform: NodeJS.Platform;
    arch: string;
    cpuModel: string;
  };
  scenarios: ScenarioResult[];
  summary: {
    status: "pass" | "fail";
    passedScenarios: number;
    failedScenarios: number;
    totalScenarios: number;
  };
};

type BenchmarkScenario = {
  id: string;
  title: string;
  budgetMs: number;
  run: () => number;
};

function printUsageAndExit(errorMessage: string): never {
  console.error(errorMessage);
  console.error(
    [
      "",
      "Usage:",
      "  tsx scripts/benchmark-catalog-performance.ts [options]",
      "",
      "Options:",
      `  --artifact <path>                Output artifact path (default: ${DEFAULT_ARTIFACT_PATH})`,
      "  --generated-at <iso-date>        Generated timestamp written to artifact",
      `  --sample-size <integer>          Synthetic catalog size (default: ${DEFAULT_SAMPLE_SIZE})`,
      `  --warmup-iterations <integer>    Warmup iterations per scenario (default: ${DEFAULT_WARMUP_ITERATIONS})`,
      `  --iterations <integer>           Measured iterations per scenario (default: ${DEFAULT_MEASURED_ITERATIONS})`,
      `  --search-budget-ms <number>      Search scenario median budget (default: ${DEFAULT_BUDGETS_MS.search})`,
      `  --filter-sort-budget-ms <number> Filter/sort scenario median budget (default: ${DEFAULT_BUDGETS_MS.filterSort})`,
      `  --render-budget-ms <number>      Render scenario median budget (default: ${DEFAULT_BUDGETS_MS.render})`
    ].join("\n")
  );
  process.exit(1);
}

function parsePositiveInteger(value: string, optionName: string): number {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    printUsageAndExit(`Invalid ${optionName} value \"${value}\". Provide a positive integer.`);
  }
  return parsed;
}

function parsePositiveNumber(value: string, optionName: string): number {
  const parsed = Number.parseFloat(value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    printUsageAndExit(`Invalid ${optionName} value \"${value}\". Provide a positive number.`);
  }
  return parsed;
}

function parseIsoDate(value: string, optionName: string): Date {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    printUsageAndExit(`Invalid ${optionName} value \"${value}\". Provide a valid ISO-8601 date.`);
  }
  return parsed;
}

function parseArgs(argv: string[]): ParsedCliArgs {
  let artifactPath = DEFAULT_ARTIFACT_PATH;
  let generatedAt = new Date();
  let sampleSize = DEFAULT_SAMPLE_SIZE;
  let warmupIterations = DEFAULT_WARMUP_ITERATIONS;
  let measuredIterations = DEFAULT_MEASURED_ITERATIONS;
  const budgetsMs: BenchmarkBudgets = {
    search: DEFAULT_BUDGETS_MS.search,
    filterSort: DEFAULT_BUDGETS_MS.filterSort,
    render: DEFAULT_BUDGETS_MS.render
  };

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

    if (arg === "--generated-at") {
      const next = argv[index + 1];
      if (!next) {
        printUsageAndExit("Missing value for --generated-at.");
      }
      generatedAt = parseIsoDate(next, "--generated-at");
      index += 1;
      continue;
    }

    if (arg === "--sample-size") {
      const next = argv[index + 1];
      if (!next) {
        printUsageAndExit("Missing value for --sample-size.");
      }
      sampleSize = parsePositiveInteger(next, "--sample-size");
      index += 1;
      continue;
    }

    if (arg === "--warmup-iterations") {
      const next = argv[index + 1];
      if (!next) {
        printUsageAndExit("Missing value for --warmup-iterations.");
      }
      warmupIterations = parsePositiveInteger(next, "--warmup-iterations");
      index += 1;
      continue;
    }

    if (arg === "--iterations") {
      const next = argv[index + 1];
      if (!next) {
        printUsageAndExit("Missing value for --iterations.");
      }
      measuredIterations = parsePositiveInteger(next, "--iterations");
      index += 1;
      continue;
    }

    if (arg === "--search-budget-ms") {
      const next = argv[index + 1];
      if (!next) {
        printUsageAndExit("Missing value for --search-budget-ms.");
      }
      budgetsMs.search = parsePositiveNumber(next, "--search-budget-ms");
      index += 1;
      continue;
    }

    if (arg === "--filter-sort-budget-ms") {
      const next = argv[index + 1];
      if (!next) {
        printUsageAndExit("Missing value for --filter-sort-budget-ms.");
      }
      budgetsMs.filterSort = parsePositiveNumber(next, "--filter-sort-budget-ms");
      index += 1;
      continue;
    }

    if (arg === "--render-budget-ms") {
      const next = argv[index + 1];
      if (!next) {
        printUsageAndExit("Missing value for --render-budget-ms.");
      }
      budgetsMs.render = parsePositiveNumber(next, "--render-budget-ms");
      index += 1;
      continue;
    }

    printUsageAndExit(`Unknown option \"${arg}\".`);
  }

  return {
    artifactPath,
    generatedAt,
    sampleSize,
    warmupIterations,
    measuredIterations,
    budgetsMs
  };
}

function buildSyntheticCatalog(baseScripts: InstallerScript[], targetSize: number): InstallerScript[] {
  return Array.from({ length: targetSize }, (_, index) => {
    const template = baseScripts[index % baseScripts.length];
    const replica = Math.floor(index / baseScripts.length) + 1;

    return {
      ...template,
      id: `${template.id}-replica-${replica}-${index + 1}`,
      name: `${template.name} Replica ${replica}-${index + 1}`
    };
  });
}

function computeMean(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function computePercentile(sortedValues: number[], percentile: number): number {
  if (sortedValues.length === 0) {
    return 0;
  }

  const index = Math.min(
    sortedValues.length - 1,
    Math.max(0, Math.ceil((percentile / 100) * sortedValues.length) - 1)
  );

  return sortedValues[index];
}

function roundMs(value: number): number {
  return Number(value.toFixed(4));
}

function runScenarioBenchmark(
  scenario: BenchmarkScenario,
  warmupIterations: number,
  measuredIterations: number
): ScenarioResult {
  let checksum = 0;

  for (let iteration = 0; iteration < warmupIterations; iteration += 1) {
    checksum += scenario.run();
  }

  const samplesMs: number[] = [];

  for (let iteration = 0; iteration < measuredIterations; iteration += 1) {
    const startedAt = process.hrtime.bigint();
    checksum += scenario.run();
    const endedAt = process.hrtime.bigint();
    const elapsedMs = Number(endedAt - startedAt) / 1_000_000;
    samplesMs.push(elapsedMs);
  }

  samplesMs.sort((left, right) => left - right);

  const stats = {
    minMs: roundMs(samplesMs[0]),
    meanMs: roundMs(computeMean(samplesMs)),
    medianMs: roundMs(computePercentile(samplesMs, 50)),
    p95Ms: roundMs(computePercentile(samplesMs, 95)),
    maxMs: roundMs(samplesMs[samplesMs.length - 1])
  };

  return {
    id: scenario.id,
    title: scenario.title,
    budgetMs: scenario.budgetMs,
    status: stats.medianMs <= scenario.budgetMs ? "pass" : "fail",
    stats,
    checksum
  };
}

function writeArtifact(artifactPath: string, artifact: BenchmarkArtifact): void {
  const absoluteArtifactPath = path.resolve(process.cwd(), artifactPath);
  mkdirSync(path.dirname(absoluteArtifactPath), { recursive: true });
  writeFileSync(absoluteArtifactPath, `${JSON.stringify(artifact, null, 2)}\n`, "utf8");
}

function benchmarkCatalogPerformance(args: ParsedCliArgs): BenchmarkArtifact {
  const syntheticCatalog = buildSyntheticCatalog(installerScripts, args.sampleSize);

  const scenarios: BenchmarkScenario[] = [
    {
      id: "search-pipeline",
      title: "Search + trust-state sort pipeline",
      budgetMs: args.budgetsMs.search,
      run: () => {
        const filtered = filterInstallerScripts(syntheticCatalog, {
          searchQuery: "cli",
          selectedCategory: ALL_FILTER_OPTION,
          selectedPlatform: ALL_FILTER_OPTION,
          selectedVerificationStatus: ALL_FILTER_OPTION
        });
        const sorted = sortInstallerScripts(filtered, TRUST_STATE_SORT_OPTION);
        return sorted.length + (sorted[0]?.id.length ?? 0);
      }
    },
    {
      id: "platform-filter-sort",
      title: "Platform/status filter + last-verified sort",
      budgetMs: args.budgetsMs.filterSort,
      run: () => {
        const filtered = filterInstallerScripts(syntheticCatalog, {
          searchQuery: "",
          selectedCategory: "Cloud & Infra",
          selectedPlatform: "Linux",
          selectedVerificationStatus: "verified"
        });
        const sorted = sortInstallerScripts(filtered, LAST_VERIFIED_SORT_OPTION);
        return sorted.length + (sorted[0]?.name.length ?? 0);
      }
    },
    {
      id: "render-batch",
      title: "Installer card render batch",
      budgetMs: args.budgetsMs.render,
      run: () => {
        const filtered = filterInstallerScripts(syntheticCatalog, {
          searchQuery: "",
          selectedCategory: ALL_FILTER_OPTION,
          selectedPlatform: ALL_FILTER_OPTION,
          selectedVerificationStatus: ALL_FILTER_OPTION
        });
        const sorted = sortInstallerScripts(filtered, TRUST_STATE_SORT_OPTION);
        const visibleScripts = sorted.slice(0, DEFAULT_RENDER_BATCH_SIZE);
        const markup = renderToStaticMarkup(
          createElement(
            Fragment,
            null,
            visibleScripts.map((script) =>
              createElement(InstallerCard, {
                key: script.id,
                script
              })
            )
          )
        );

        return markup.length + visibleScripts.length;
      }
    }
  ];

  const results = scenarios.map((scenario) =>
    runScenarioBenchmark(scenario, args.warmupIterations, args.measuredIterations)
  );

  const failedScenarios = results.filter((result) => result.status === "fail").length;

  return {
    schemaVersion: "1.0",
    benchmark: "catalog-interaction",
    generatedAt: args.generatedAt.toISOString(),
    config: {
      sampleSize: args.sampleSize,
      warmupIterations: args.warmupIterations,
      measuredIterations: args.measuredIterations,
      renderBatchSize: DEFAULT_RENDER_BATCH_SIZE,
      budgetsMs: args.budgetsMs
    },
    environment: {
      nodeVersion: process.version,
      platform: process.platform,
      arch: process.arch,
      cpuModel: os.cpus()[0]?.model ?? "unknown"
    },
    scenarios: results,
    summary: {
      status: failedScenarios > 0 ? "fail" : "pass",
      passedScenarios: results.length - failedScenarios,
      failedScenarios,
      totalScenarios: results.length
    }
  };
}

function formatScenarioResult(result: ScenarioResult): string {
  const state = result.status === "pass" ? "PASS" : "FAIL";
  return [
    `- [${state}] ${result.title}`,
    `  median ${result.stats.medianMs}ms (budget ${result.budgetMs}ms), p95 ${result.stats.p95Ms}ms, checksum ${result.checksum}`
  ].join("\n");
}

function main(): void {
  const args = parseArgs(process.argv.slice(2));
  const artifact = benchmarkCatalogPerformance(args);

  writeArtifact(args.artifactPath, artifact);

  console.log(`Catalog performance artifact written to ${args.artifactPath}`);
  for (const scenario of artifact.scenarios) {
    console.log(formatScenarioResult(scenario));
  }

  const overallStatus = artifact.summary.status === "pass" ? "PASS" : "FAIL";
  console.log(`Overall catalog performance budget: ${overallStatus}`);

  if (artifact.summary.status === "fail") {
    process.exit(1);
  }
}

main();
