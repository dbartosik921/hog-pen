// Emergency password reset for any account (e.g. the only admin is locked out).
// Usage: DATABASE_URL=... node scripts/reset-password.mjs you@example.com "new-password-12+chars"
import crypto from 'node:crypto';
import pg from 'pg';

const [email, pw] = process.argv.slice(2);
if (!email || !pw || pw.length < 12) { console.error('Usage: node scripts/reset-password.mjs <email> <new password, 12+ chars>'); process.exit(1); }
const salt = crypto.randomBytes(16);
const hash = crypto.scryptSync(pw, salt, 64, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
const url = process.env.DATABASE_URL;
const local = /localhost|127\.0\.0\.1/.test(url || '');
const c = new pg.Client({ connectionString: url, ssl: local ? false : { rejectUnauthorized: true } });
await c.connect();
const r = await c.query(
  `update users set pw_hash = $2, session_version = session_version + 1, active = true where email = lower($1) returning name`,
  [email, `scrypt$${salt.toString('base64')}$${hash.toString('base64')}`]);
await c.end();
console.log(r.rowCount ? `Password reset for ${r.rows[0].name}.` : 'No account with that email.');
