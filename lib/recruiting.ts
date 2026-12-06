// NCAA Division I Softball recruiting calendar, entered from the NCAA's official PDF.
// The NCAA publishes the calendar as a designed PDF whose text doesn't tie each date range to its period type,
// so it can't be read reliably by a program. Each year, add the new season below from the new PDF
// (same URL pattern, e.g. .../2027-28/2027-28D1Rec_WSBRecruitingCalendar.pdf).

export type PeriodType = 'Contact Period' | 'Evaluation Period' | 'Quiet Period' | 'Dead Period' | 'Recruiting Shutdown';
type Range = { type: PeriodType; from: string; to: string; note?: string }; // inclusive, YYYY-MM-DD

const pdfUrl = (season: string) =>
  `https://ncaaorg.s3.amazonaws.com/compliance/recruiting/calendar/${season}/${season}D1Rec_WSBRecruitingCalendar.pdf`;

// Broad periods first, then the shorter periods inside them; the shortest range covering a day wins.
const SEASONS: { season: string; from: string; to: string; ranges: Range[] }[] = [
  {
    season: '2026-27', from: '2026-08-01', to: '2027-07-31',
    ranges: [
      { type: 'Contact Period', from: '2026-08-01', to: '2026-08-09' },
      { type: 'Evaluation Period', from: '2026-08-10', to: '2026-11-22', note: 'Scholastic events only' },
      { type: 'Dead Period', from: '2026-08-28', to: '2026-09-03' },
      ...[['10-17', '10-18'], ['10-24', '10-25'], ['10-31', '11-01'], ['11-07', '11-08'], ['11-14', '11-15'], ['11-21', '11-22']]
        .map(([a, b]) => ({ type: 'Evaluation Period' as const, from: `2026-${a}`, to: `2026-${b}`, note: 'Scholastic and nonscholastic events' })),
      { type: 'Dead Period', from: '2026-11-09', to: '2026-11-12' },
      { type: 'Quiet Period', from: '2026-11-23', to: '2027-01-02' },
      { type: 'Recruiting Shutdown', from: '2026-11-25', to: '2026-11-29' },
      { type: 'Dead Period', from: '2026-12-09', to: '2026-12-12' },
      { type: 'Recruiting Shutdown', from: '2026-12-22', to: '2026-12-26' },
      { type: 'Recruiting Shutdown', from: '2026-12-31', to: '2027-01-02' },
      { type: 'Evaluation Period', from: '2027-01-03', to: '2027-05-31', note: 'Scholastic events only' },
      { type: 'Dead Period', from: '2027-06-01', to: '2027-06-11', note: 'Ends with the Women’s College World Series' },
      { type: 'Contact Period', from: '2027-06-12', to: '2027-07-31', note: 'Starts after the Women’s College World Series' },
    ],
  },
];

const days = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 86400000;
const fmt = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' });
const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

function periodOn(day: string) {
  const s = SEASONS.find((x) => day >= x.from && day <= x.to);
  if (!s) return null;
  const covering = s.ranges.filter((r) => day >= r.from && day <= r.to);
  if (!covering.length) return null;
  const r = covering.reduce((a, b) => (days(b.from, b.to) < days(a.from, a.to) ? b : a));
  return { season: s.season, range: r };
}

export type RecruitingStat = { label: string; value: string; sub: string; href: string };

/** Today's recruiting period, when it ends, and what comes next; links to the official calendar. */
export function recruitingToday(now = new Date()): RecruitingStat | null {
  const today = now.toLocaleDateString('en-CA', { timeZone: 'America/Chicago' });
  const cur = periodOn(today);
  if (!cur) {
    // A new recruiting year with no calendar entered yet: still link to where the NCAA posts it.
    const y = Number(today.slice(0, 4)) - (Number(today.slice(5, 7)) < 8 ? 1 : 0);
    const season = `${y}-${String((y + 1) % 100).padStart(2, '0')}`;
    return { label: 'Recruiting', value: 'Calendar not entered', sub: `Open the ${season} NCAA calendar`, href: pdfUrl(season) };
  }
  // Walk forward to the first day whose period differs, for "through" and "next".
  let through = today;
  let next: { type: PeriodType; from: string; note?: string } | null = null;
  for (let i = 1; i <= 200; i++) {
    const d = addDays(today, i);
    const p = periodOn(d);
    if (!p || p.range !== cur.range) {
      if (p) next = { type: p.range.type, from: d, note: p.range.note };
      break;
    }
    through = d;
  }
  const parts = [`Through ${fmt(through)}`];
  if (cur.range.note) parts.push(cur.range.note);
  if (next) {
    const same = next.type === cur.range.type && next.note ? ` (${next.note.toLowerCase()})` : '';
    parts.push(`Next: ${next.type}${same}, ${fmt(next.from)}`);
  }
  return { label: 'Recruiting', value: cur.range.type, sub: parts.join(' · '), href: pdfUrl(cur.season) };
}
