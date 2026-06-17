import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { spawnSync } from "node:child_process";

const args = new Set(process.argv.slice(2));

const artifactDir = process.env.URL_STATE_ARTIFACT_DIR ?? ".ci-artifacts/url-state";
const logPath = process.env.URL_STATE_LOG_PATH ?? `${artifactDir}/url-state-vitest.log`;
const jsonPath = process.env.URL_STATE_JSON_PATH ?? `${artifactDir}/url-state-vitest.json`;

const includeBaseSuite = args.has("--include-base");
const testTargets = includeBaseSuite
  ? ["src/pages/DashboardPage.test.tsx", "src/pages/DashboardPage.urlStateStress.test.tsx"]
  : ["src/pages/DashboardPage.urlStateStress.test.tsx"];

mkdirSync(dirname(logPath), { recursive: true });
mkdirSync(dirname(jsonPath), { recursive: true });

const vitestArgs = [
  "vitest",
  "run",
  ...testTargets,
  "--reporter=default",
  "--reporter=json",
  `--outputFile=${jsonPath}`
];

const result = spawnSync("npx", vitestArgs, {
  env: process.env,
  encoding: "utf8",
  stdio: ["ignore", "pipe", "pipe"]
});

const stdout = result.stdout ?? "";
const stderr = result.stderr ?? "";
const combinedOutput = `${stdout}${stderr}`;

writeFileSync(logPath, combinedOutput);
process.stdout.write(stdout);
process.stderr.write(stderr);

if (result.error) {
  throw result.error;
}

process.exit(result.status ?? 1);
