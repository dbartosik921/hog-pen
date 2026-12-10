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
export type PlannerPlan = { id: string; title: string; start: string; minutes: number };
export type PlannerDay = { date: string; items: PlannerItem[]; event: string; plans: PlannerPlan[] };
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
    plans: (Array.isArray(d?.plans) ? d.plans : []).map((p: Record<string, unknown>) => ({
      id: str(p?.id), title: str(p?.title) || 'Practice plan',
      start: /^\d{1,2}:\d{2}$/.test(str(p?.start)) ? str(p.start) : '',
      minutes: typeof p?.minutes === 'number' && Number.isFinite(p.minutes) ? p.minutes : 0,
    })),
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

const clock = (m: number) => { m = ((m % 1440) + 1440) % 1440; const h = Math.floor(m / 60), mi = m % 60; return `${h % 12 || 12}:${String(mi).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`; };
const toMin = (t: string) => { const [h, m] = t.split(':').map(Number); return (h || 0) * 60 + (m || 0); };

/** The Rundown's "Today's practice" card: today's saved plan from the Team Planner, linked to open that plan there. */
export function practiceToday(card: PlannerCard): { label: string; value: string; sub: string; href: string; aria: string } | null {
  if (card.state !== 'ok' || !card.days.length) return null;
  const d = card.days[0];
  const href = `${PLANNER_URL}/#plans/${d.date}`;
  const base = { label: 'Today\u2019s practice', href };
  const p = d.plans[0];
  if (p) {
    const time = p.start ? (p.minutes ? `${clock(toMin(p.start))} – ${clock(toMin(p.start) + p.minutes)}` : clock(toMin(p.start))) : '';
    const sub = [time, p.minutes ? `${p.minutes} min` : '', d.plans.length > 1 ? `+${d.plans.length - 1} more` : ''].filter(Boolean).join(' · ');
    return { ...base, value: p.title, sub, aria: `Today's practice: ${p.title}. Open the plan in the Team Planner` };
  }
  const onCal = d.items.find((x) => x.code === 'P' || x.code === 'G' || x.code === 'I');
  if (onCal) return { ...base, value: onCal.label, sub: 'No practice plan saved yet', aria: `Today: ${onCal.label}, no plan saved yet. Open the Team Planner` };
  const off = d.items.length > 0 && d.items.every((x) => x.code === 'O' || x.code === 'A');
  const value = off ? 'No practice' : d.items.map((x) => x.label).join(' · ') || 'Nothing entered';
  return { ...base, value, sub: d.event || (off ? 'Off day' : 'No practice plan saved'), aria: `Today: ${value}. Open the Team Planner` };
}
