import { spawn } from "node:child_process";

const env = { ...process.env, WEB_PORT: process.env.WEB_PORT ?? "5000" };
const children = [];
let stopping = false;

function stop(code) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (child.pid) process.kill(-child.pid, "SIGTERM");
  }
  process.exitCode = code;
}

for (const action of ["api:dev", "web:dev"]) {
  const child = spawn(process.execPath, ["scripts/run.mjs", action], {
    env,
    stdio: "inherit",
    detached: true,
  });
  children.push(child);
  child.on("error", (error) => {
    console.error(error);
    stop(1);
  });
  child.on("exit", (code) => stop(code ?? 1));
}

process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));
