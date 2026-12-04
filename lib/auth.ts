// Per-person email + password sign-in, the same design as the Recruit Database:
// scrypt password hashes, an HttpOnly session cookie backed by a sessions table, and a per-IP brute-force limit.
import 'server-only';
import crypto from 'node:crypto';
import { cache } from 'react';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { q, one } from './db';

const PROD = process.env.NODE_ENV === 'production';
const COOKIE = PROD ? '__Host-hp_session' : 'hp_session';

export type User = { id: string; email: string; name: string; role: 'admin' | 'coach' };

// ---------- passwords ----------
const SCRYPT = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
export function hashPassword(pw: string): string {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(pw, salt, 64, SCRYPT);
  return `scrypt$${salt.toString('base64')}$${hash.toString('base64')}`;
}
export function verifyPassword(pw: string, stored: string | null | undefined): boolean {
  const [alg, s, h] = String(stored || '').split('$');
  if (alg !== 'scrypt' || !s || !h) return false;
  const want = Buffer.from(h, 'base64');
  const got = crypto.scryptSync(pw, Buffer.from(s, 'base64'), want.length, SCRYPT);
  return crypto.timingSafeEqual(got, want);
}
export function checkNewPassword(pw: unknown): string {
  const s = String(pw || '');
  if (s.length < 12) throw new Error('Use at least 12 characters.');
  if (s.length > 200) throw new Error('That password is too long.');
  return s;
}
export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}
export const normEmail = (e: unknown) => String(e || '').trim().toLowerCase();

// ---------- sessions ----------
// Each sign-in is a row in `sessions`. The cookie holds a random token; only its hash is stored.
// A session ends after 12 hours without activity, 3 days after sign-in at the latest, or when revoked
// (sign out, sign out everywhere, password change or reset, account turned off).
export const IDLE_HOURS = 12;
export const MAX_HOURS = 72;
const TOUCH_MINUTES = 5;   // write last_seen_at at most this often
const tokenHash = (t: string) => crypto.createHash('sha256').update(t).digest('hex');
const cookieOpts = (maxAge: number) => ({ httpOnly: true, secure: PROD, sameSite: 'lax' as const, path: '/', maxAge });

export async function startSession(userId: string) {
  const token = crypto.randomBytes(32).toString('base64url');
  const h = await headers();
  await q(`insert into sessions (user_id, token_hash, expires_at, user_agent, ip) values ($1, $2, now() + make_interval(hours => $3), $4, $5)`,
    [userId, tokenHash(token), MAX_HOURS, String(h.get('user-agent') || '').slice(0, 300), await clientIp()]);
  // Housekeeping: forget sessions that ended more than 30 days ago.
  await q(`delete from sessions where coalesce(revoked_at, expires_at) < now() - interval '30 days'`);
  (await cookies()).set(COOKIE, token, cookieOpts(MAX_HOURS * 3600));
}

/** Signs out this browser. */
export async function endSession() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (token) await q(`update sessions set revoked_at = now(), revoked_reason = 'signed out' where token_hash = $1 and revoked_at is null`, [tokenHash(token)]);
  // __Host- cookies are only replaced by a Set-Cookie that is also Secure with Path=/,
  // so clear it with the same attributes it was set with (a bare delete is ignored).
  (await cookies()).set(COOKIE, '', cookieOpts(0));
}

/** Ends a staff member's sessions everywhere, optionally keeping this browser's. */
export async function revokeSessions(userId: string, reason: string, keepCurrent = false) {
  const token = keepCurrent ? (await cookies()).get(COOKIE)?.value : undefined;
  await q(`update sessions set revoked_at = now(), revoked_reason = $2 where user_id = $1 and revoked_at is null and ($3::text is null or token_hash <> $3)`,
    [userId, reason, token ? tokenHash(token) : null]);
}

type SessionRow = User & { session_id: string; last_seen_at: string; active: boolean };
/** The signed-in staff member, or null. Checked once per request. */
export const getUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || token.length < 20 || token.length > 100) return null;
  const row = await one<SessionRow>(
    `select u.id, u.email, u.name, u.role, u.active, s.id session_id, s.last_seen_at
     from sessions s join users u on u.id = s.user_id
     where s.token_hash = $1 and s.revoked_at is null and s.expires_at > now()
       and s.last_seen_at > now() - make_interval(hours => $2)`, [tokenHash(token), IDLE_HOURS]);
  if (!row || !row.active) return null;
  await q(`update sessions set last_seen_at = now() where id = $1 and last_seen_at < now() - make_interval(mins => $2)`, [row.session_id, TOUCH_MINUTES]);
  return { id: row.id, email: row.email, name: row.name, role: row.role };
});

/** This browser's session id (to mark "this device" in the list). */
export async function currentSessionId(): Promise<string | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  return (await one<{ id: string }>('select id from sessions where token_hash = $1', [tokenHash(token)]))?.id ?? null;
}

export async function requireUser(): Promise<User> {
  const u = await getUser();
  if (!u) redirect((await cookies()).get(COOKIE)?.value ? '/login?expired=1' : '/login');
  return u;
}
export async function requireAdmin(): Promise<User> {
  const u = await requireUser();
  if (u.role !== 'admin') redirect('/');
  return u;
}

// ---------- brute-force limits ----------
export async function clientIp(): Promise<string> {
  const h = await headers();
  return String(h.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
}
export async function checkRateLimit(ip: string) {
  await q(`delete from login_attempts where at < now() - interval '1 day'`);
  const [mine] = await q<{ n: number }>(`select count(*)::int as n from login_attempts where ip = $1 and at > now() - interval '15 minutes'`, [ip]);
  const [all] = await q<{ n: number }>(`select count(*)::int as n from login_attempts where at > now() - interval '15 minutes'`);
  if (mine.n >= 8 || all.n >= 40) throw new Error('Too many attempts. Wait 15 minutes and try again.');
}
export const recordFailure = (ip: string) => q('insert into login_attempts (ip) values ($1)', [ip]);
export const clearFailures = (ip: string) => q('delete from login_attempts where ip = $1', [ip]);
