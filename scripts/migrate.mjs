// Applies db/migrations/*.sql in order, once each. Usage: DATABASE_URL=... npm run migrate
import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';

// Runs on every Vercel build so the Neon connection string never has to leave Vercel.
// Vercel's Neon integration may name the variable DATABASE_URL or POSTGRES_URL.
const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
if (!url) {
  if (process.env.VERCEL) { console.error('No database connected: add DATABASE_URL (or connect Neon) in Vercel, then redeploy.'); process.exit(1); }
  console.log('DATABASE_URL not set, skipping migrations.'); process.exit(0);
}
const local = /localhost|127\.0\.0\.1|\/var\/run/.test(url);
const client = new pg.Client({ connectionString: url, ssl: local ? false : { rejectUnauthorized: true } });
await client.connect();
try {
  await client.query('create table if not exists schema_migrations (version text primary key, applied_at timestamptz not null default now())');
  const done = new Set((await client.query('select version from schema_migrations')).rows.map((r) => r.version));
  const dir = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'db', 'migrations');
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
    if (done.has(file)) continue;
    const sql = fs.readFileSync(path.join(dir, file), 'utf8');
    await client.query('begin');
    try {
      await client.query(sql);
      await client.query('insert into schema_migrations (version) values ($1)', [file]);
      await client.query('commit');
      console.log('applied', file);
    } catch (e) {
      await client.query('rollback');
      throw new Error(`${file}: ${e.message}`);
    }
  }
  console.log('migrations up to date');
} finally {
  await client.end();
}
