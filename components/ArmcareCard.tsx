import { ARMCARE_LINK, ctWall, type ArmcareCard as Card, type Level } from '@/lib/armcare';
import { ArmcareRefresh } from '@/components/ArmcareRefresh';

const LEVEL: Record<Level, string> = { medical: 'Medical', warning: 'Warning', watch: 'Watch', normal: 'No alert' };
const MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const STALE = 7 * 864e5;

function dayLabel(iso: string | null | undefined, now: Date): string {
  if (!iso) return '—';
  const d = ctWall(new Date(iso)).slice(0, 10);
  if (d === ctWall(now).slice(0, 10)) return 'Today';
  if (d === ctWall(new Date(now.getTime() - 864e5)).slice(0, 10)) return 'Yesterday';
  return `${MONTH[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8, 10))}`;
}
const isStale = (iso: string | null | undefined, now: Date) => !iso || now.getTime() - Date.parse(iso) > STALE;
function timeLabel(iso: string, now: Date): string {
  const t = new Date(iso);
  const time = t.toLocaleTimeString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', minute: '2-digit' });
  return ctWall(t).slice(0, 10) === ctWall(now).slice(0, 10) ? time : `${dayLabel(iso, now)}, ${time}`;
}
const lvl = (l: Level | null) => <span className={`ac-lvl ${l ?? 'none'}`}>{l ? LEVEL[l] : '—'}</span>;
const n = (v: number | null | undefined) => (v == null ? '—' : v);

export function ArmcareCard({ card }: { card: Card }) {
  const now = new Date();
  if (card.state === 'off') return null;
  const { data } = card;
  const updated = card.fetchedAt ? `Updated ${timeLabel(card.fetchedAt, now)}` : 'Not read yet';
  return (
    <section className="ac-card" aria-labelledby="ac-h">
      <div className="ac-head">
        <h3 id="ac-h" className="stat-label">ArmCare · {data.medical} medical · {data.warning} warning</h3>
        <span className="ac-updated">
          {card.error && <span className="ac-error" title={card.error}>Not updated · </span>}
          {updated}
          <ArmcareRefresh disabled={!card.canRefresh} />
        </span>
      </div>
      {data.flags.length > 0 ? (
        <div className="ac-scroll" tabIndex={0} aria-label="Players with a Medical or Warning alert">
          <table className="ac-table">
            <thead>
              <tr>
                <th scope="col">Alert</th><th scope="col">Player</th><th scope="col">Strength</th><th scope="col">Recovery</th>
                <th scope="col">Fresh exam</th><th scope="col" className="c">Arm feels</th><th scope="col" className="c">Body</th>
                <th scope="col" className="c">Sleep</th><th scope="col">Check-in</th><th scope="col"><span className="sr-only">Open in ArmCare</span></th>
              </tr>
            </thead>
            <tbody>
              {data.flags.map((f) => (
                <tr key={f.id || f.name}>
                  <td><span className={`ac-chip ${f.level}`}>{LEVEL[f.level]}</span></td>
                  <th scope="row">{f.name}</th>
                  <td>{lvl(f.strength)}</td>
                  <td>{lvl(f.recovery)}</td>
                  <td className={isStale(f.date, now) ? 'stale' : undefined}>{dayLabel(f.date, now)}</td>
                  <td className="c">{n(f.checkIn?.arm)}</td>
                  <td className="c">{n(f.checkIn?.body)}</td>
                  <td className="c">{n(f.checkIn?.sleep)}</td>
                  <td className={isStale(f.checkIn?.date, now) ? 'stale' : undefined}>{dayLabel(f.checkIn?.date, now)}</td>
                  <td className="r"><a href={ARMCARE_LINK} target="_blank" rel="noopener" aria-label={`Open ${f.name} in ArmCare`}>↗</a></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="ac-clear">{card.fetchedAt ? 'No Medical or Warning alerts.' : card.error ?? 'Waiting for the first read.'}</p>
      )}
      <a className="ac-foot" href={ARMCARE_LINK} target="_blank" rel="noopener">
        +{data.watch} on Watch · {data.overdue} overdue for an exam · Open ArmCare ↗
      </a>
    </section>
  );
}
