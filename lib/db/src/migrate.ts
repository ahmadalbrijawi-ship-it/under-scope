import { readFile } from "node:fs/promises";
import { pool } from "./index.ts";

const migrations = await Promise.all([
  {
    id: "0001_under_scope_portal",
    url: new URL("../migrations/0001_under_scope_portal.sql", import.meta.url),
  },
  {
    id: "0002_portal_documents_database_storage",
    url: new URL("../migrations/0002_portal_documents_database_storage.sql", import.meta.url),
  },
  {
    id: "0003_under_scope_contract_requests",
    url: new URL("../migrations/0003_under_scope_contract_requests.sql", import.meta.url),
  },
  {
    id: "0004_contract_terms",
    url: new URL("../migrations/0004_contract_terms.sql", import.meta.url),
  },
  {
    id: "0005_admin_contract_archiving",
    url: new URL("../migrations/0005_admin_contract_archiving.sql", import.meta.url),
  },
].map(async (migration) => ({ ...migration, sql: await readFile(migration.url, "utf8") })));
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
  for (const migration of migrations) {
    const { rows } = await client.query(
      "SELECT id FROM under_scope_schema_migrations WHERE id = $1",
      [migration.id],
    );
    if (rows.length === 0) {
      await client.query(migration.sql);
      await client.query("INSERT INTO under_scope_schema_migrations (id) VALUES ($1)", [migration.id]);
    }
  }
  await client.query("COMMIT");
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  client.release();
  await pool.end();
}
