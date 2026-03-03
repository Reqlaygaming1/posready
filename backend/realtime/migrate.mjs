import fs from "fs";
import path from "path";
import pg from "pg";

const { Client } = pg;

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error("Missing DATABASE_URL env var.");
  process.exit(1);
}

const args = new Set(process.argv.slice(2));
const showStatus = args.has("--status");

const migrationsDir = path.resolve(process.cwd(), "database", "migrations");
if (!fs.existsSync(migrationsDir)) {
  console.error("Missing database/migrations folder.");
  process.exit(1);
}

const files = fs.readdirSync(migrationsDir)
  .filter(f => f.endsWith(".sql"))
  .sort((a, b) => a.localeCompare(b, "en"));

const client = new Client({ connectionString: DATABASE_URL });

async function ensureMigrationsTable() {
  await client.query(`
    create table if not exists schema_migrations (
      filename text primary key,
      applied_at timestamptz not null default now()
    );
  `);
}

async function getApplied() {
  const { rows } = await client.query("select filename from schema_migrations");
  return new Set(rows.map(r => r.filename));
}

async function applyFile(filename) {
  const full = path.join(migrationsDir, filename);
  const sql = fs.readFileSync(full, "utf-8");

  // Simple safety: skip empty
  if (!sql.trim()) return;

  await client.query("begin");
  try {
    await client.query(sql);
    await client.query("insert into schema_migrations (filename) values ($1) on conflict do nothing", [filename]);
    await client.query("commit");
    console.log(`✓ Applied ${filename}`);
  } catch (e) {
    await client.query("rollback");
    console.error(`✗ Failed ${filename}`);
    console.error(String(e?.message ?? e));
    process.exit(1);
  }
}

async function main() {
  await client.connect();
  await ensureMigrationsTable();

  const applied = await getApplied();
  const pending = files.filter(f => !applied.has(f));

  if (showStatus) {
    console.log("Applied:", applied.size);
    console.log("Pending:", pending.length);
    if (pending.length) {
      for (const f of pending) console.log(" -", f);
    }
    await client.end();
    return;
  }

  if (!pending.length) {
    console.log("No pending migrations.");
    await client.end();
    return;
  }

  console.log(`Applying ${pending.length} migration(s)...`);
  for (const f of pending) {
    await applyFile(f);
  }
  console.log("Done.");
  await client.end();
}

main().catch((e) => {
  console.error(String(e?.message ?? e));
  process.exit(1);
});
