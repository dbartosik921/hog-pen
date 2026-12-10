import 'server-only';
import { ctWall } from '@/lib/armcare';

// Reads the Team Planner's "Next 10 days" (its Dashboard list: calendar codes, events and practice plans) for the
// home page's Next 10 Days card. The Team Planner serves it at /api/hub to callers holding the shared token:
// PLANNER_HUB_TOKEN here and HUB_TOKEN in the team-planner-dashboard Vercel project must be the same value.
// - Cached for 5 minutes; the card's refresh button reads again right away.
// - If the Team Planner can't be reached, the card says so and links to it.

export const PLANNER_URL = 'https://team-planner-dashboard.vercel.app';
export const PLANNER_TAG = 'planner-next10';

export type PlannerItem = { code: string; label: string; bg: string; fg: string };
export type PlannerDay = { date: string; items: PlannerItem[]; event: string; plans: { title: string }[] };
export type PlannerCard =
  | { state: 'off' }                                   // token not set
  | { state: 'ok'; days: PlannerDay[]; fetchedAt: string | null }
  | { state: 'error' };

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const HEX = /^#[0-9a-fA-F]{3,8}$/;

function clean(raw: unknown): PlannerDay[] {
  const days = (raw as { days?: unknown })?.days;
  if (!Array.isArray(days)) throw new Error('Unexpected response');
  return days.slice(0, 10).map((d) => ({
    date: str(d?.date),
    event: str(d?.event),
    items: (Array.isArray(d?.items) ? d.items : []).map((i: Record<string, unknown>) => ({
      code: str(i?.code), label: str(i?.label),
      bg: HEX.test(str(i?.bg)) ? str(i.bg) : '#5b6770', fg: HEX.test(str(i?.fg)) ? str(i.fg) : '#fff',
    })),
    plans: (Array.isArray(d?.plans) ? d.plans : []).map((p: Record<string, unknown>) => ({ title: str(p?.title) || 'Practice plan' })),
  })).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d.date));
}

export async function plannerNext10(now = new Date()): Promise<PlannerCard> {
  const token = process.env.PLANNER_HUB_TOKEN;
  if (!token) return { state: 'off' };
  const from = ctWall(now).slice(0, 10);
  try {
    const res = await fetch(`${PLANNER_URL}/api/hub?from=${from}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(8000),
      next: { revalidate: 300, tags: [PLANNER_TAG] },
    });
    if (!res.ok) throw new Error(`Team Planner answered ${res.status}`);
    const body = await res.json();
    return { state: 'ok', days: clean(body), fetchedAt: str(body?.at) || null };
  } catch (e) {
    console.warn('[planner]', (e as Error).message);
    return { state: 'error' };
  }
}
