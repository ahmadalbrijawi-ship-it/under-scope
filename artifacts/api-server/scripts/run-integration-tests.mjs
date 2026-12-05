import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
if (!testDatabaseUrl) {
  throw new Error("Set TEST_DATABASE_URL to a dedicated PostgreSQL test database; never use production.");
}

const apiRoot = fileURLToPath(new URL("../", import.meta.url));
const repositoryRoot = resolve(apiRoot, "..", "..");
const env = { ...process.env, DATABASE_URL: testDatabaseUrl };
const runner = resolve(repositoryRoot, "scripts/run.mjs");
for (const setup of ["db:push", "db:migrate"]) {
  const result = spawnSync(process.execPath, [runner, setup], {
    cwd: repositoryRoot,
    env,
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

const tests = spawnSync(process.execPath, [
  "--test",
  "--experimental-strip-types",
  "src/payment-lifecycle.integration.ts",
  "src/underscope-persistence.integration.ts",
], {
  cwd: apiRoot,
  env,
  stdio: "inherit",
});
if (tests.error) throw tests.error;
process.exit(tests.status ?? 1);
