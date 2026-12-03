import { readFile } from "node:fs/promises";
import { pool } from "./index.ts";

const migrationId = "0001_under_scope_portal";
const migrationSql = await readFile(new URL("../migrations/0001_under_scope_portal.sql", import.meta.url), "utf8");
const client = await pool.connect();

try {
  await client.query("BEGIN");
  await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", ["under-scope-schema-migrations"]);
  await client.query(`
    CREATE TABLE IF NOT EXISTS under_scope_schema_migrations (
      id text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  const { rows } = await client.query(
    "SELECT id FROM under_scope_schema_migrations WHERE id = $1",
    [migrationId],
  );
  if (rows.length === 0) {
    await client.query(migrationSql);
    await client.query("INSERT INTO under_scope_schema_migrations (id) VALUES ($1)", [migrationId]);
  }
  await client.query("COMMIT");
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  client.release();
  await pool.end();
}
