import 'server-only';
import { parse, type HTMLElement } from 'node-html-parser';
import { unstable_cache } from 'next/cache';

// Today's NCAA Division I softball scores from D1Softball's scoreboard feed (the same JSON the
// d1softball.com/scores page loads). Refreshed every 5 minutes, shared by everyone.

const FEED = 'https://d1softball.com/wp-content/plugins/integritive/dynamic-scores.php';
export const SCOREBOARD_URL = 'https://d1softball.com/scores/';
const UA = { 'User-Agent': 'TheHogPen/1.0 (Arkansas Softball staff hub; +https://hog-pen.vercel.app)' };
const SEC_ID = '66';

export type Side = { name: string; rank: string | null; record: string; runs: string | null; winner: boolean };
export type ScoreGame = {
  key: string;
  state: 'final' | 'live' | 'scheduled' | 'other';
  status: string;      // "FINAL", "Top 3", "6:00 PM CT", "Canceled"
  road: Side;
  home: Side;
  place: string;
  top25: boolean;
  sec: boolean;
  arkansas: boolean;
  start: number;       // unix seconds, for ordering
};

const clean = (s: string | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();

function side(team: HTMLElement | null): Side {
  const h5 = team?.querySelector('.team-title h5');
  const rank = clean(h5?.querySelector('.team-rank')?.text) || null;
  const record = clean(h5?.querySelector('small')?.text).replace(/^\(|\)$/g, '');
  let name = clean(h5?.text);
  if (rank && name.startsWith(rank)) name = name.slice(rank.length).trim();
  const small = clean(h5?.querySelector('small')?.text);
  if (small) name = name.replace(small, '').trim();
  const runs = clean(team?.querySelector('.score-runs')?.text).replace(/^R\s*/, '') || null;
  const winner = !!team?.querySelector('.team-score.winner');
  return { name, rank, record, runs, winner };
}

function centralTime(unix: number): string {
  return new Date(unix * 1000).toLocaleTimeString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', minute: '2-digit' }) + ' CT';
}

export function parseScores(html: string): ScoreGame[] {
  const root = parse(html);
  const games = new Map<string, ScoreGame>();
  for (const section of root.querySelectorAll('section.score-set')) {
    const conf = section.getAttribute('data-conference') ?? '';
    for (const tile of section.querySelectorAll('.d1-score-tile')) {
      const key = tile.getAttribute('data-key');
      if (!key) continue;
      const existing = games.get(key);
      if (existing) {
        if (conf === 'top-25') existing.top25 = true;
        if (conf === SEC_ID) existing.sec = true;
        continue;
      }
      const cls = tile.getAttribute('class') ?? '';
      const start = Number(tile.getAttribute('data-matchup-time') ?? 0);
      const raw = clean(tile.querySelector('.status-wrapper h5')?.text);
      // The class says what the tile shows; check "in progress" first (an archived live tile can also carry data-is-over=1).
      const state: ScoreGame['state'] = /in-progress/.test(cls) || tile.getAttribute('data-in-progress') === '1' ? 'live'
        : /status-final/.test(cls) || tile.getAttribute('data-is-over') === '1' ? 'final'
        : /cancel|postpon|suspend|delay/i.test(raw) ? 'other' : 'scheduled';
      const road = side(tile.querySelector('.team-1'));
      const home = side(tile.querySelector('.team-2'));
      games.set(key, {
        key, state, start,
        status: state === 'scheduled' && start ? centralTime(start) : raw || (state === 'final' ? 'FINAL' : ''),
        road, home,
        place: clean(tile.querySelector('.matchup-commentary')?.text),
        top25: conf === 'top-25',
        sec: conf === SEC_ID || /\bSEC\b/.test(`${road.record} ${home.record}`),
        arkansas: /^Arkansas$/i.test(road.name) || /^Arkansas$/i.test(home.name),
      });
    }
  }
  const order = { live: 0, scheduled: 1, final: 2, other: 3 } as const;
  return [...games.values()].sort((a, b) =>
    Number(b.arkansas) - Number(a.arkansas) || order[a.state] - order[b.state] || a.start - b.start);
}

async function readScores(ymd: string): Promise<ScoreGame[]> {
  const res = await fetch(`${FEED}?date=${ymd}&v=${Date.now()}`, { headers: UA, signal: AbortSignal.timeout(8000), cache: 'no-store' });
  if (!res.ok) throw new Error(`D1Softball scores answered ${res.status}`);
  const data = (await res.json()) as { content?: Record<string, string> };
  const html = data.content?.['d1-scores'];
  if (typeof html !== 'string') throw new Error('D1Softball scores feed had no scores');
  return parseScores(html);
}

export type ScoresToday = { dateLabel: string; games: ScoreGame[]; link: string } | null;

/** Today's D1 games (Central date). null if D1Softball can't be read right now; [] if there are no games. */
export async function scoresToday(now = new Date()): Promise<ScoresToday> {
  const iso = now.toLocaleDateString('en-CA', { timeZone: 'America/Chicago' }); // 2026-12-05
  const ymd = iso.replaceAll('-', '');
  const dateLabel = now.toLocaleDateString('en-US', { timeZone: 'America/Chicago', weekday: 'short', month: 'short', day: 'numeric' });
  try {
    const games = await unstable_cache(() => readScores(ymd), ['d1-scores', ymd], { revalidate: 300 })();
    return { dateLabel, games, link: `${SCOREBOARD_URL}?date=${ymd}` };
  } catch (e) {
    console.warn(`[scores] ${(e as Error).message}`);
    return null;
  }
}
