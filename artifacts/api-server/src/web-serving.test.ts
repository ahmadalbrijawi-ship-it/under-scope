import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import express from "express";
import { registerProductionWebsite } from "./web-serving.ts";

test("production serves the website, deep links and assets without masking API errors", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "underscope-web-"));
  await mkdir(path.join(directory, "assets"));
  await writeFile(path.join(directory, "index.html"), "<!doctype html><title>Under Scope</title>");
  await writeFile(path.join(directory, "assets", "site-123.js"), "console.log('site');");
  const app = express();
  app.get("/api/healthz", (_req, res) => { res.json({ status: "ok" }); });
  app.get("/api/admin/site-content", (_req, res) => { res.status(401).json({ error: "Unauthorized" }); });
  registerProductionWebsite(app, directory);
  const server = app.listen(0, "127.0.0.1");
  try {
    await once(server, "listening");
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const origin = `http://127.0.0.1:${address.port}`;
    for (const route of ["/", "/admin/site-content", "/admin/service-requests", "/en"]) {
      const response = await fetch(`${origin}${route}`, { headers: { Accept: "text/html" } });
      assert.equal(response.status, 200);
      assert.match(await response.text(), /Under Scope/);
      assert.equal(response.headers.get("cache-control"), "no-store");
    }
    const asset = await fetch(`${origin}/assets/site-123.js`);
    assert.equal(asset.status, 200);
    assert.match(asset.headers.get("cache-control") ?? "", /immutable/);
    assert.equal((await fetch(`${origin}/assets/missing.js`)).status, 404);
    assert.equal((await fetch(`${origin}/missing-logo.png`)).status, 404);
    const api = await fetch(`${origin}/api/not-found`, { headers: { Accept: "text/html" } });
    assert.equal(api.status, 404);
    assert.match(api.headers.get("content-type") ?? "", /json/);
    assert.equal((await fetch(`${origin}/api/admin/site-content`)).status, 401);
    assert.deepEqual(await (await fetch(`${origin}/api/healthz`)).json(), { status: "ok" });
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    await rm(directory, { recursive: true, force: true });
  }
});

test("production refuses to start without a built website", () => {
  assert.throws(() => registerProductionWebsite(express(), path.join(os.tmpdir(), "nonexistent-underscope-build")), /Built website not found/);
});
