import 'server-only';
import { q } from './db';

// The Rundown overrides, edited by admins in Settings. Empty fields are simply not shown.
export const TODAY_KEYS = ['next_opponent', 'next_when', 'next_venue', 'record', 'conf_record'] as const;
export type TodayKey = (typeof TODAY_KEYS)[number];
export type TodayInfo = Partial<Record<TodayKey, string>>;

export async function getToday(): Promise<TodayInfo> {
  const rows = await q<{ key: TodayKey; value: string }>('select key, value from hub_info where key = any($1)', [TODAY_KEYS as unknown as string[]]);
  return Object.fromEntries(rows.map((r) => [r.key, r.value])) as TodayInfo;
}

/** Is a dashboard answering? Checked from the server, cached for 5 minutes. */
export async function isUp(url: string): Promise<boolean> {
  try {
    const r = await fetch(url, { method: 'GET', redirect: 'manual', signal: AbortSignal.timeout(3000), next: { revalidate: 300 } });
    return r.status < 500;
  } catch {
    return false;
  }
}
