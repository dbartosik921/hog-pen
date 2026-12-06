import 'server-only';
import { parse, type HTMLElement } from 'node-html-parser';
import { unstable_cache } from 'next/cache';

// Reads the public Arkansas Softball schedule on arkansasrazorbacks.com (a WMT Digital site, server-rendered)
// for the home page's Today strip: next game and record. Read once per day: the cache is keyed by the
// Central-time date, so the first visit after midnight fetches fresh data and everyone shares it until the next midnight.

const BASE = 'https://arkansasrazorbacks.com/sport/w-softbl/schedule/';
const SOURCE_NAME = 'arkansasrazorbacks.com';

export type Game = {
  type: 'Home' | 'Away' | 'Neutral' | string;
  date: Date;            // noon Central on game day (time of day isn't always known)
  dayLabel: string;      // "Thu, Feb 11"
  time: string;          // "6:00 PM" or "TBA"
  place: string;         // "Bogle Park", "Lake Charles, La."
  opponent: string;      // "at McNeese", "vs Texas"
  result: string | null; // "W, 17-1 (5 inn.)"
};
export type Season = { label: string; seasonId: string | null; record: Record<string, string>; games: Game[] };

const MONTHS: Record<string, number> = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11 };
const clean = (s: string | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();

function opponentLabel(type: string, raw: string): string {
  const t = raw.replace(/^vs\.?\s+/i, '');
  if (/^at\s/i.test(t)) return t.replace(/^at\s+/i, 'at ');
  if (/tournament|championship|regional|super regional|world series|classic|invitational/i.test(t)) return t; // an event, not an opponent
  return `vs ${t}`;
}

function parseSeason(html: string): Season | null {
  const root = parse(html);
  const heading = clean(root.querySelector('h1')?.text);
  const m = heading.match(/(\d{4})-(\d{2})/);
  if (!m) return null;
  const startYear = Number(m[1]);
  const endYear = 2000 + Number(m[2]);

  // The record box is filled in by the page's own script from a JSON feed keyed by this season id.
  const seasonId = html.match(/pdf-schedule\?sport=\d+&(?:amp;)?season=(\d+)/)?.[1] ?? null;

  const games: Game[] = [];
  for (const item of root.querySelectorAll('section.events .item') as HTMLElement[]) {
    const type = clean(item.querySelector('.type')?.text);
    const monthText = clean(item.querySelector('.date .month')?.text); // "Thu. Feb. 11"
    const dm = monthText.match(/([A-Za-z]{3,4})\.?\s+([A-Za-z]{3,5})\.?\s+(\d{1,2})/);
    if (!dm) continue;
    const month = MONTHS[dm[2].toLowerCase()];
    if (month === undefined) continue;
    const year = month >= 7 ? startYear : endYear; // fall ball → first year, spring season → second
    const day = Number(dm[3]);
    const date = new Date(Date.UTC(year, month, day, 18)); // ~noon Central
    const result = clean(item.querySelector('.results-container .results')?.text) || null;
    games.push({
      type,
      date,
      dayLabel: `${dm[1].slice(0, 3)}, ${dm[2].slice(0, 3)} ${day}`,
      time: clean(item.querySelector('.date .time')?.text) || 'TBA',
      place: clean(item.querySelector('.time-container .place')?.text),
      opponent: opponentLabel(type, clean(item.querySelector('.opponent span')?.text)),
      result,
    });
  }
  return { label: `${m[1]}-${m[2]}`, seasonId, record: {}, games };
}

async function loadSeason(season?: string): Promise<Season | null> {
  try {
    const url = season ? `${BASE}?season=${encodeURIComponent(season)}` : BASE;
    const res = await fetch(url, {
      headers: UA,
      signal: AbortSignal.timeout(6000),
      cache: 'no-store',
    });
    if (!res.ok) { console.warn(`[schedule] ${url} answered ${res.status}`); return null; }
    const parsed = parseSeason(await res.text());
    if (!parsed) console.warn(`[schedule] couldn't find the season heading on ${url}; the page layout may have changed`);
    if (parsed?.seasonId) parsed.record = await loadRecord(parsed.seasonId);
    return parsed;
  } catch (e) {
    console.warn(`[schedule] couldn't read the schedule: ${(e as Error).message}`);
    return null;
  }
}

const UA = { 'User-Agent': 'TheHogPen/1.0 (Arkansas Softball staff hub; +https://hog-pen.vercel.app)' };

/** Overall / conference record and streak, from the same feed the schedule page uses: { overall: "47 - 13", conf: "15 - 9", streak: "L2" }. */
async function loadRecord(seasonId: string): Promise<Record<string, string>> {
  try {
    const res = await fetch(`https://arkansasrazorbacks.com/wp-json/arkansas/v2/load_schedule_records?sport_category_id=282&season_id=${encodeURIComponent(seasonId)}`, {
      headers: UA, signal: AbortSignal.timeout(6000), cache: 'no-store',
    });
    if (!res.ok) return {};
    const data = (await res.json()) as Record<string, { content?: string }>;
    return Object.fromEntries(Object.entries(data).map(([k, v]) => [k, clean(v?.content)]));
  } catch {
    return {};
  }
}

const dash = (s: string) => s.replace(/\s*-\s*/g, '–'); // "47 - 13" → "47–13"

export type TodayStat = { label: string; value: string; sub: string };
export type ScheduleToday = { stats: TodayStat[]; source: string; sourceUrl: string } | null;

/** Next game and record for the Today strip, or null if the site can't be read. Refreshed daily at midnight Central. */
export async function scheduleToday(now = new Date()): Promise<ScheduleToday> {
  const todayKey = now.toLocaleDateString('en-CA', { timeZone: 'America/Chicago' }); // "2026-12-05"
  const cached = unstable_cache(() => readToday(todayKey), ['schedule-today', todayKey], { revalidate: 86400 });
  try {
    return await cached();
  } catch {
    return null; // not cached, so the next visit tries the site again
  }
}

async function readToday(todayKey: string): Promise<NonNullable<ScheduleToday>> {
  const current = await loadSeason();
  if (!current || current.games.length === 0) throw new Error('schedule unavailable');

  const dayKey = (d: Date) => d.toISOString().slice(0, 10);
  const next = current.games.find((g) => !g.result && dayKey(g.date) >= todayKey);

  const played = current.games.filter((g) => g.result);
  // Before the season's first result, show last season's final record.
  const recordSeason = played.length > 0 ? current : await loadSeason(previousLabel(current.label));

  const stats: TodayStat[] = [];
  if (next) {
    stats.push({ label: 'Next game', value: next.opponent, sub: [next.dayLabel, next.time, next.place].filter(Boolean).join(' · ') });
  }
  if (recordSeason?.record.overall && recordSeason.record.overall !== '0 - 0') {
    const finalNote = recordSeason === current ? '' : `${recordSeason.label} final · `;
    const conf = recordSeason.record.conf ? `SEC ${dash(recordSeason.record.conf)}` : '';
    stats.push({ label: 'Record', value: dash(recordSeason.record.overall), sub: `${finalNote}${conf}`.replace(/ · $/, '') });
  }
  if (!stats.length) throw new Error('nothing to show');
  return { stats, source: SOURCE_NAME, sourceUrl: BASE };
}

function previousLabel(label: string): string {
  const start = Number(label.slice(0, 4)) - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
}

// Exported for tests.
export const _parseSeason = parseSeason;
export const _readToday = readToday;
