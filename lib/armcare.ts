import 'server-only';
import { q, one } from '@/lib/db';

// Reads the ArmCare team Activity table (the same data the coaches' dashboard at lab.armcare.com shows)
// for the Today strip's ArmCare card. Signs in as ARMCARE_EMAIL / ARMCARE_PASSWORD (set in Vercel).
// - Read once each morning: the first visit after 7:30 AM Central reads fresh data.
// - The card's refresh button reads again on demand, at most once every 5 minutes for everyone.
// - A failed read keeps the last good data. A rejected sign-in stops automatic reads until the next morning,
//   so a wrong password can't lock the ArmCare account.

const AUTH_URL = 'https://server.armcare.com/token';
const DATA_URL = 'https://newserver.armcare.com/v1/organizations/dashboard/activity-table';
export const ARMCARE_LINK = 'https://lab.armcare.com/players/dashboard';
const MORNING = '07:30';
const GUARD_MIN = 5;
const STALE_DAYS = 7;

export type Level = 'medical' | 'warning' | 'watch' | 'normal';
export type CheckIn = { date: string | null; arm: number | null; body: number | null; sleep: number | null };
export type Flag = { id: string; name: string; level: 'medical' | 'warning'; strength: Level | null; recovery: Level | null; date: string | null; checkIn?: CheckIn | null };
export type Snapshot = { flags: Flag[]; medical: number; warning: number; watch: number; overdue: number; players: number };
export type ArmcareCard =
  | { state: 'off' }                                   // not set up
  | { state: 'ok' | 'stale'; data: Snapshot; fetchedAt: string; error: string | null; canRefresh: boolean };

const RANK: Record<Level, number> = { normal: 0, watch: 1, warning: 2, medical: 3 };
function level(v: unknown): Level | null {
  if (typeof v !== 'string') return null;
  const t = v.trim().toLowerCase();
  if (t === 'normal' || t === 'no alerts') return 'normal';
  return t === 'medical' || t === 'warning' || t === 'watch' ? t : null;
}

/** "YYYY-MM-DD HH:MM" wall-clock time in Central. */
export function ctWall(d: Date): string {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
}
/** The most recent 7:30 AM Central at or before now. */
export function lastMorning(now: Date): string {
  const w = ctWall(now);
  const day = w.slice(11) >= MORNING ? w.slice(0, 10) : ctWall(new Date(now.getTime() - 864e5)).slice(0, 10);
  return `${day} ${MORNING}`;
}

type Row = { data: Snapshot | null; fetched_at: Date | null; attempted_at: Date | null; error: string | null; auth_failed: boolean };

class AuthError extends Error {}

async function signIn(): Promise<string> {
  const res = await fetch(AUTH_URL, {
    method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(10000),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: process.env.ARMCARE_EMAIL, password: process.env.ARMCARE_PASSWORD, grant_type: 'password' }),
  });
  const body = await res.json().catch(() => null) as { access_token?: string } | null;
  if (!body?.access_token) {
    if (res.status === 400 || res.status === 401 || res.status === 403) throw new AuthError(`ArmCare didn't accept the sign-in (${res.status}).`);
    throw new Error(`ArmCare sign-in failed (${res.status}).`);
  }
  return body.access_token;
}

type ApiRow = {
  playerId?: unknown; playerName?: unknown;
  freshAlerts?: { date?: unknown; strengthAlert?: unknown; recoveryAlert?: unknown } | null;
  dailyCheckIn?: { date?: unknown; armFeels?: unknown; bodyFeels?: unknown; sleepQuality?: unknown } | null;
};
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

export function summarize(rows: ApiRow[], now = new Date()): Snapshot {
  const flags: Flag[] = [];
  let watch = 0, overdue = 0;
  for (const r of rows) {
    const f = r.freshAlerts && typeof r.freshAlerts === 'object' ? r.freshAlerts : null;
    const date = typeof f?.date === 'string' ? f.date : null;
    const strength = level(f?.strengthAlert), recovery = level(f?.recoveryAlert);
    const top = Math.max(RANK[strength ?? 'normal'], RANK[recovery ?? 'normal']);
    const t = date ? Date.parse(date) : NaN;
    if (Number.isNaN(t) || now.getTime() - t > STALE_DAYS * 864e5) overdue++;
    if (top >= RANK.warning) {
      const c = r.dailyCheckIn && typeof r.dailyCheckIn === 'object' ? r.dailyCheckIn : null;
      const checkIn = c ? { date: typeof c.date === 'string' ? c.date : null, arm: num(c.armFeels), body: num(c.bodyFeels), sleep: num(c.sleepQuality) } : null;
      flags.push({ id: String(r.playerId ?? ''), name: String(r.playerName ?? 'Unknown player'), level: top === RANK.medical ? 'medical' : 'warning', strength, recovery, date, checkIn });
    } else if (top === RANK.watch) watch++;
  }
  flags.sort((a, b) => RANK[b.level] - RANK[a.level] || (Date.parse(b.date ?? '') || 0) - (Date.parse(a.date ?? '') || 0) || a.name.localeCompare(b.name));
  return {
    flags, watch, overdue, players: rows.length,
    medical: flags.filter((f) => f.level === 'medical').length,
    warning: flags.filter((f) => f.level === 'warning').length,
  };
}

async function readArmcare(): Promise<Snapshot> {
  const token = await signIn();
  const rows: ApiRow[] = [];
  for (let page = 1; page <= 10; page++) {
    const res = await fetch(`${DATA_URL}?page=${page}&limit=100`, {
      cache: 'no-store', signal: AbortSignal.timeout(10000),
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    });
    if (res.status === 401 || res.status === 403) throw new AuthError(`ArmCare refused the data request (${res.status}).`);
    if (!res.ok) throw new Error(`ArmCare data request failed (${res.status}).`);
    const body = await res.json() as { data?: ApiRow[]; pagination?: { total?: number } };
    const got = Array.isArray(body.data) ? body.data : [];
    rows.push(...got);
    const total = typeof body.pagination?.total === 'number' ? body.pagination.total : rows.length;
    if (got.length === 0 || rows.length >= total) break;
  }
  return summarize(rows);
}

/** Claims the 5-minute slot and reads ArmCare. Returns false if someone read within the last 5 minutes. */
async function readAndSave(): Promise<boolean> {
  const claimed = await one(
    `update armcare_snapshot set attempted_at = now()
      where id = 1 and (attempted_at is null or attempted_at < now() - make_interval(mins => $1)) returning id`, [GUARD_MIN]);
  if (!claimed) return false;
  try {
    const data = await readArmcare();
    await q(`update armcare_snapshot set data = $1, fetched_at = now(), error = null, auth_failed = false where id = 1`, [JSON.stringify(data)]);
  } catch (e) {
    const auth = e instanceof AuthError;
    console.warn('[armcare]', (e as Error).message);
    await q(`update armcare_snapshot set error = $1, auth_failed = $2 where id = 1`,
      [auth ? 'ArmCare didn’t accept the sign-in. Check ARMCARE_EMAIL and ARMCARE_PASSWORD in Vercel.' : 'ArmCare couldn’t be reached.', auth]);
  }
  return true;
}

const configured = () => !!process.env.ARMCARE_EMAIL && !!process.env.ARMCARE_PASSWORD;
const getRow = () => one<Row>('select data, fetched_at, attempted_at, error, auth_failed from armcare_snapshot where id = 1');

export async function armcareToday(now = new Date()): Promise<ArmcareCard | null> {
  if (!configured()) return { state: 'off' };
  try {
    let row = await getRow();
    if (!row) return null;
    const morning = lastMorning(now);
    const due = !row.fetched_at || ctWall(row.fetched_at) < morning;
    // After a rejected sign-in, don't retry on its own until the next morning (protects the account from lockout).
    const blocked = row.auth_failed && row.attempted_at && ctWall(row.attempted_at) >= morning;
    if (due && !blocked && await readAndSave()) row = await getRow();
    if (!row?.data || !row.fetched_at) return row?.error ? { state: 'stale', data: emptySnap(), fetchedAt: '', error: row.error, canRefresh: true } : null;
    return {
      state: ctWall(row.fetched_at) < morning ? 'stale' : 'ok',
      data: row.data, fetchedAt: row.fetched_at.toISOString(), error: row.error,
      canRefresh: !row.attempted_at || now.getTime() - row.attempted_at.getTime() > GUARD_MIN * 60e3,
    };
  } catch (e) {
    console.warn('[armcare]', (e as Error).message);
    return null;
  }
}

const emptySnap = (): Snapshot => ({ flags: [], medical: 0, warning: 0, watch: 0, overdue: 0, players: 0 });

/** Refresh button. Returns 'read' when it read ArmCare, 'recent' when a read happened in the last 5 minutes. */
export async function refreshArmcareNow(): Promise<'read' | 'recent' | 'off'> {
  if (!configured()) return 'off';
  return (await readAndSave()) ? 'read' : 'recent';
}
