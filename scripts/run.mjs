import { spawnSync } from "node:child_process";
const actions = {
  "api:dev": ["--filter", "@workspace/api-server", "dev"],
  "api:start": ["--filter", "@workspace/api-server", "start"],
  "web:dev": ["--filter", "@workspace/ghaith-store", "dev"],
  "web:preview": ["--filter", "@workspace/ghaith-store", "serve"],
  "db:push": ["--filter", "@workspace/db", "push"],
  "db:migrate": ["--filter", "@workspace/db", "migrate"],
};
const action = process.argv[2];
if (!actions[action]) throw new Error("Unknown command");
const env = { ...process.env };
if (action.startsWith("api:")) {
  env.PORT = env.API_PORT ?? "8080";
  env.NODE_ENV = action === "api:start" ? "production" : "development";
  if (action === "api:start" && (!env.SESSION_SECRET || !env.ADMIN_PASSWORD || !env.DATABASE_URL)) {
    throw new Error("Production requires DATABASE_URL, SESSION_SECRET and ADMIN_PASSWORD");
  }
}
const result = spawnSync("pnpm", actions[action], { env, stdio: "inherit", shell: process.platform === "win32" });
if (result.error) throw result.error;
process.exit(result.status ?? 1);
