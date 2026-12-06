import { ARMCARE_LINK, ctWall, type ArmcareCard as Card, type Level } from '@/lib/armcare';
import { ArmcareRefresh } from '@/components/ArmcareRefresh';

const LEVEL: Record<Level, string> = { medical: 'Medical', warning: 'Warning', watch: 'Watch', normal: 'No alert' };
const MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function dayLabel(iso: string | null, now: Date): string {
  if (!iso) return '—';
  const d = ctWall(new Date(iso)).slice(0, 10);
  if (d === ctWall(now).slice(0, 10)) return 'Today';
  if (d === ctWall(new Date(now.getTime() - 864e5)).slice(0, 10)) return 'Yesterday';
  return `${MONTH[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8, 10))}`;
}
function timeLabel(iso: string, now: Date): string {
  const t = new Date(iso);
  const time = t.toLocaleTimeString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', minute: '2-digit' });
  return ctWall(t).slice(0, 10) === ctWall(now).slice(0, 10) ? time : `${dayLabel(iso, now)}, ${time}`;
}
function reason(s: Level | null, r: Level | null): string {
  const parts: string[] = [];
  const add = (name: string, l: Level | null) => { if (l && l !== 'normal') parts.push(`${name}: ${LEVEL[l]}`); };
  // List the worse one first.
  const order: Level[] = ['medical', 'warning', 'watch'];
  if (order.indexOf(r ?? 'normal') < order.indexOf(s ?? 'normal') && r && r !== 'normal') { add('Recovery', r); add('Strength', s); }
  else { add('Strength', s); add('Recovery', r); }
  return parts.join(' · ');
}

export function ArmcareCard({ card }: { card: Card }) {
  const now = new Date();
  if (card.state === 'off') return null;
  const { data } = card;
  const updated = card.fetchedAt ? `Updated ${timeLabel(card.fetchedAt, now)}` : 'Not read yet';
  return (
    <section className="stat ac-card" aria-labelledby="ac-h">
      <div className="ac-head">
        <h3 id="ac-h" className="stat-label">ArmCare · {data.medical} medical · {data.warning} warning</h3>
        <span className="ac-updated">
          {card.error && <span className="ac-error" title={card.error}>Not updated · </span>}
          {updated}
          <ArmcareRefresh disabled={!card.canRefresh} />
        </span>
      </div>
      {data.flags.length > 0 ? (
        <ul className="ac-list" tabIndex={0} aria-label="Players with a Medical or Warning alert">
          {data.flags.map((f) => {
            const stale = !f.date || now.getTime() - Date.parse(f.date) > 7 * 864e5;
            return (
              <li key={f.id || f.name}>
                <a className="ac-row" href={ARMCARE_LINK} target="_blank" rel="noopener">
                  <span className={`ac-chip ${f.level}`}>{LEVEL[f.level]}</span>
                  <span className="ac-name">{f.name}</span>
                  <span className="ac-reason">{reason(f.strength, f.recovery)}</span>
                  <span className={`ac-date${stale ? ' stale' : ''}`} title={stale ? 'More than 7 days old' : undefined}>{dayLabel(f.date, now)}</span>
                </a>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="ac-clear">{card.fetchedAt ? 'No Medical or Warning alerts.' : card.error ?? 'Waiting for the first read.'}</p>
      )}
      <a className="ac-foot" href={ARMCARE_LINK} target="_blank" rel="noopener">
        +{data.watch} on Watch · {data.overdue} overdue for an exam · Open ArmCare ↗
      </a>
    </section>
  );
}
