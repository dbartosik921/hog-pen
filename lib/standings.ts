import 'server-only';
import { unstable_cache } from 'next/cache';

// SEC softball standings from the SEC's official stats site (stats.secsports.com), which publishes them as JSON.
// The site's seasons file names the current season, so this rolls over on its own. Refreshed hourly.

const BASE = 'https://stats.secsports.com/json/softball';
export const STANDINGS_URL = 'https://stats.secsports.com/?sport=softball#standings';
const UA = { 'User-Agent': 'TheHogPen/1.0 (Arkansas Softball staff hub; +https://hog-pen.vercel.app)' };

export type StandingRow = { rank: number; tied: boolean; team: string; conf: string; gb: string; overall: string; streak: string };
export type Standings = { season: string; rows: StandingRow[]; link: string } | null;

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(8000), cache: 'no-store' });
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return (await res.json()) as T;
}

async function readStandings(): Promise<NonNullable<Standings>> {
  const { latest } = await getJson<{ latest: string }>(`${BASE}/seasons.json`);
  const data = await getJson<{ standings: Array<Record<string, unknown>> }>(`${BASE}/${encodeURIComponent(latest)}/overall/standings.json`);
  const rows = (data.standings ?? []).map((r) => ({
    rank: Number(r.rank),
    tied: Boolean(r.tied),
    team: String(r.team ?? ''),
    conf: String(r.conf ?? ''),
    gb: String(r.games_back ?? ''),
    overall: String(r.overall ?? ''),
    streak: String(r.streak ?? ''),
  })).filter((r) => r.team);
  if (!rows.length) throw new Error('SEC standings were empty');
  return { season: latest, rows, link: STANDINGS_URL };
}

export async function secStandings(): Promise<Standings> {
  try {
    return await unstable_cache(readStandings, ['sec-standings'], { revalidate: 3600 })();
  } catch (e) {
    console.warn(`[standings] ${(e as Error).message}`);
    return null;
  }
}
