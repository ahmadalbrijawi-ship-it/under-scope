import { existsSync } from "node:fs";

// Publish runs the compiled API and website together; never use Vite in production.
const requiredSettings = ["DATABASE_URL", "SESSION_SECRET", "ADMIN_USERNAME", "ADMIN_PASSWORD"];
const missingSettings = requiredSettings.filter((key) => !process.env[key]?.trim());
if (missingSettings.length) {
  throw new Error(`Missing production settings: ${missingSettings.join(", ")}. Configure them securely before publishing.`);
}

const serverEntry = new URL("../artifacts/api-server/dist/index.mjs", import.meta.url);
const websiteEntry = new URL("../artifacts/ghaith-store/dist/public/index.html", import.meta.url);
if (!existsSync(serverEntry) || !existsSync(websiteEntry)) {
  throw new Error("Production build is missing. Run pnpm build before pnpm start.");
}

process.env.NODE_ENV = "production";
process.env.PORT ??= "5000";
await import(serverEntry.href);
