import express, { type Express } from "express";
import { existsSync } from "node:fs";
import path from "node:path";

/** Mount after API routes so the SPA cannot mask missing or unauthorized APIs. */
export function registerProductionWebsite(app: Express, publicDirectory: string) {
  const indexFile = path.join(publicDirectory, "index.html");
  if (!existsSync(indexFile)) {
    throw new Error("Built website not found. Run pnpm build before starting production.");
  }

  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "API route not found" });
  });
  app.use(express.static(publicDirectory, {
    index: false,
    dotfiles: "deny",
    setHeaders(res, filePath) {
      res.setHeader("Cache-Control", filePath.includes(`${path.sep}assets${path.sep}`)
        ? "public, max-age=31536000, immutable"
        : "no-cache");
    },
  }));
  app.get("/{*route}", (req, res) => {
    if (req.path.startsWith("/assets/") || path.extname(req.path) || !req.accepts("html")) {
      res.status(404).end();
      return;
    }
    res.setHeader("Cache-Control", "no-store");
    res.sendFile(indexFile);
  });
}
