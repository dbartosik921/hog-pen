import 'server-only';
import { unstable_cache } from 'next/cache';

// Reads the public Arkansas Softball schedule on arkansasrazorbacks.com for the home page's Today strip: next game
// and record. Since the site's December 2026 redesign (WMT Digital, Nuxt) the page is built from a JSON API under
// /website-api/, which is what this reads:
//   /website-api/schedules                          every sport's season schedules (softball = sport_id 37)
//   /website-api/schedule-events?filter[schedule_id]=<id>&include=scheduleEventResult   that season's games
//   /website-api/schedules/<id>/statistics          overall / conference record and streak
// Read once per day: the cache is keyed by the Central-time date, so the first visit after midnight fetches fresh data
// and everyone shares it until the next midnight.

const SITE = 'https://arkansasrazorbacks.com';
const API = `${SITE}/website-api`;
const PAGE_URL = `${SITE}/sports/w-softbl/schedule/`;
const SOURCE_NAME = 'arkansasrazorbacks.com';
const SOFTBALL_SPORT_ID = 37;
const TZ = 'America/Chicago';
const UA = { 'User-Agent': 'TheHogPen/1.0 (Arkansas Softball staff hub; +https://hog-pen.vercel.app)', Accept: 'application/json' };

export type Game = {
  type: string;          // "home" | "away" | "neutral"
  date: Date;            // start time (midnight Central when the time is TBA)
  dayKey: string;        // "2027-02-11", the Central-time date
  dayLabel: string;      // "Thu, Feb 11"
  time: string;          // "4:00 PM" or "TBA"
  place: string;         // "Bogle Park", "Lake Charles, La."
  opponent: string;      // "at McNeese", "vs Texas", "SEC Tournament"
  result: string | null; // "W, 17-1 (5 inn.)"
  status: string;        // "as_scheduled", "completed", "canceled", ...
};
type Schedule = { id: number; label: string; seasonId: number };
type WinLoss = { wins: number; loses: number; ties: number };
export type SeasonRecord = { overall: WinLoss | null; conference: WinLoss | null };

// ---- API shapes (only the fields used) ----
type ApiSchedule = { id: number; name: string; sport_id: number; season_id: number };
type ApiEvent = {
  datetime: string; tba: string | null; is_all_day: boolean; venue_type: string; opponent_name: string | null;
  location: string | null; venue: string | null; status: string; is_exhibition?: boolean;
  schedule_event_result?: { result: string | null; text: string | null; winning_score: string | null; losing_score: string | null } | null;
};
type Page<T> = { data: T[]; meta?: { current_page: number; last_page: number } };

const clean = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(8000), cache: 'no-store' });
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return (await res.json()) as T;
}

async function getAllPages<T>(url: string, maxPages = 10): Promise<T[]> {
  const out: T[] = [];
  for (let page = 1; page <= maxPages; page++) {
    const body = await getJson<Page<T>>(`${url}${url.includes('?') ? '&' : '?'}per_page=100&page=${page}`);
    out.push(...body.data);
    if (!body.meta || body.meta.current_page >= body.meta.last_page) break;
  }
  return out;
}

/** Softball season schedules, newest season first. */
async function softballSchedules(): Promise<Schedule[]> {
  const all = await getAllPages<ApiSchedule>(`${API}/schedules`);
  return all
    .filter((s) => s.sport_id === SOFTBALL_SPORT_ID)
    .map((s) => ({ id: s.id, seasonId: s.season_id, label: s.name.match(/\d{4}-\d{2}/)?.[0] ?? s.name }))
    .sort((a, b) => b.seasonId - a.seasonId);
}

const central = (d: Date, opts: Intl.DateTimeFormatOptions) => d.toLocaleString('en-US', { timeZone: TZ, ...opts });
const centralDayKey = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: TZ });

function opponentLabel(venueType: string, raw: string): string {
  const t = clean(raw).replace(/^vs\.?\s+/i, '');
  if (/^at\s/i.test(t)) return t.replace(/^at\s+/i, 'at ');
  if (/tournament|championship|regional|world series|classic|invitational/i.test(t)) return t; // an event, not an opponent
  return venueType === 'away' ? `at ${t}` : `vs ${t}`;
}

function resultLabel(r: ApiEvent['schedule_event_result']): string | null {
  if (!r?.result) return null;
  const letter = r.result === 'win' ? 'W' : r.result === 'loss' ? 'L' : r.result === 'tie' ? 'T' : r.result.toUpperCase();
  const score = r.winning_score && r.losing_score ? `, ${Math.round(Number(r.winning_score))}-${Math.round(Number(r.losing_score))}` : '';
  return `${letter}${score}${r.text ? ` ${clean(r.text)}` : ''}`;
}

export function toGame(e: ApiEvent): Game | null {
  const date = new Date(e.datetime);
  if (Number.isNaN(date.getTime())) return null;
  const tba = Boolean(e.tba) || e.is_all_day;
  return {
    type: e.venue_type,
    date,
    dayKey: centralDayKey(date),
    dayLabel: central(date, { weekday: 'short', month: 'short', day: 'numeric' }), // "Thu, Feb 11"
    time: tba ? 'TBA' : central(date, { hour: 'numeric', minute: '2-digit' }),
    place: clean(e.venue) || clean(e.location),
    opponent: opponentLabel(e.venue_type, e.opponent_name ?? ''),
    result: resultLabel(e.schedule_event_result),
    status: e.status,
  };
}

async function loadGames(scheduleId: number): Promise<Game[]> {
  const events = await getAllPages<ApiEvent>(
    `${API}/schedule-events?filter[schedule_id]=${scheduleId}&filter[hide_from_specific_sport_schedule]=false&include=scheduleEventResult&sort=datetime`,
  );
  return events.filter((e) => !e.is_exhibition).map(toGame).filter((g): g is Game => g !== null);
}

async function loadRecord(scheduleId: number): Promise<SeasonRecord> {
  try {
    const { data } = await getJson<{ data: { overall?: WinLoss; conference?: WinLoss } }>(`${API}/schedules/${scheduleId}/statistics`);
    return { overall: data.overall ?? null, conference: data.conference ?? null };
  } catch (e) {
    console.warn(`[schedule] couldn't read the record: ${(e as Error).message}`);
    return { overall: null, conference: null };
  }
}

const games = (w: WinLoss | null) => (w ? w.wins + w.loses + w.ties : 0);
const wl = (w: WinLoss) => `${w.wins}–${w.loses}${w.ties ? `–${w.ties}` : ''}`;

export type TodayStat = { label: string; value: string; sub: string };
export type ScheduleToday = { stats: TodayStat[]; source: string; sourceUrl: string } | null;

/** Next game and record for the Today strip, or null if the site can't be read. Refreshed daily at midnight Central. */
export async function scheduleToday(now = new Date()): Promise<ScheduleToday> {
  const todayKey = centralDayKey(now); // "2026-12-05"
  const cached = unstable_cache(() => readToday(todayKey), ['schedule-today-v2', todayKey], { revalidate: 86400 });
  try {
    return await cached();
  } catch (e) {
    console.warn(`[schedule] couldn't read the schedule: ${(e as Error).message}`);
    return null; // not cached, so the next visit tries the site again
  }
}

const SKIP_STATUS = /cancel|postpon/i;

async function readToday(todayKey: string): Promise<NonNullable<ScheduleToday>> {
  const schedules = await softballSchedules();
  const current = schedules[0];
  if (!current) throw new Error('no softball schedule found on the site; the API may have changed');

  const [list, record] = await Promise.all([loadGames(current.id), loadRecord(current.id)]);
  const next = list.find((g) => !g.result && !SKIP_STATUS.test(g.status) && g.dayKey >= todayKey);

  // Before the season's first result, show last season's final record.
  let recordSeason: { label: string; record: SeasonRecord; isCurrent: boolean } = { label: current.label, record, isCurrent: true };
  if (games(record.overall) === 0 && schedules[1]) {
    recordSeason = { label: schedules[1].label, record: await loadRecord(schedules[1].id), isCurrent: false };
  }

  const stats: TodayStat[] = [];
  if (next) {
    stats.push({ label: 'Next game', value: next.opponent, sub: [next.dayLabel, next.time, next.place].filter(Boolean).join(' · ') });
  }
  const { overall, conference } = recordSeason.record;
  if (overall && games(overall) > 0) {
    const finalNote = recordSeason.isCurrent ? '' : `${recordSeason.label} final`;
    const conf = conference && games(conference) > 0 ? `SEC ${wl(conference)}` : '';
    stats.push({ label: 'Record', value: wl(overall), sub: [finalNote, conf].filter(Boolean).join(' · ') });
  }
  if (!stats.length) throw new Error('nothing to show');
  return { stats, source: SOURCE_NAME, sourceUrl: PAGE_URL };
}

// Exported for tests.
export const _readToday = readToday;
