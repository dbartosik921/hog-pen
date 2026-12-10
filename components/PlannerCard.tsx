import { PLANNER_URL, type PlannerCard as Card } from '@/lib/planner';
import { PlannerRefresh } from '@/components/PlannerRefresh';

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function dayParts(k: string) {
  const [y, m, d] = k.split('-').map(Number);
  return { dow: DOW[new Date(Date.UTC(y, m - 1, d)).getUTCDay()], date: `${MONTH[m - 1]} ${d}` };
}
function updated(iso: string | null) {
  if (!iso) return 'Updated';
  return `Updated ${new Date(iso).toLocaleTimeString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', minute: '2-digit' })}`;
}

/** Next 10 Days, from the Team Planner's Dashboard: calendar codes, events and practice plans per day. */
export function PlannerCard({ card }: { card: Card }) {
  if (card.state === 'off') return null;
  return (
    <section className="p10" aria-labelledby="p10-h">
      <div className="ac-head">
        <h2 id="p10-h" className="section-label">Next 10 Days</h2>
        <span className="ac-updated">
          {card.state === 'error' ? <span className="ac-error">Not updated</span> : updated(card.fetchedAt)}
          <PlannerRefresh />
        </span>
      </div>
      {card.state === 'ok' && card.days.length > 0 ? (
        <ol className="p10-grid" tabIndex={0} aria-label="Next 10 days from the Team Planner">
          {card.days.map((d, i) => {
            const { dow, date } = dayParts(d.date);
            const off = d.items.length > 0 && d.items.every((x) => x.code === 'O' || x.code === 'A');
            return (
              <li key={d.date} className={`p10-day${i === 0 ? ' today' : ''}${off && !d.event && !d.plans.length ? ' quiet' : ''}`}>
                <span className="p10-date"><b>{i === 0 ? 'Today' : dow}</b> {date}</span>
                <span className="p10-items">
                  {d.items.length ? d.items.map((x, j) => (
                    <span key={j} className="p10-chip" style={{ background: x.bg, color: x.fg }}>{x.label}</span>
                  )) : <span className="p10-none">Nothing entered</span>}
                </span>
                {d.event && <span className="p10-event">{d.event}</span>}
                {d.plans.map((p, j) => (
                  <a key={j} className="p10-plan" href={`${PLANNER_URL}/#plans`} target="_blank" rel="noopener">{p.title}</a>
                ))}
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="ac-clear">The Team Planner couldn’t be reached right now.</p>
      )}
      <a className="ac-foot" href={`${PLANNER_URL}/#calendar`} target="_blank" rel="noopener">Season calendar in the Team Planner ↗</a>
    </section>
  );
}
