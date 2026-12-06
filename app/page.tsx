import { requireUser } from '@/lib/auth';
import { GROUPS, type Dashboard } from '@/lib/dashboards';
import { getToday, isUp } from '@/lib/hub';
import { scheduleToday } from '@/lib/schedule';
import { recruitingToday } from '@/lib/recruiting';
import { Icon } from '@/lib/icons';
import { Shell } from '@/components/Shell';

export const dynamic = 'force-dynamic';

function Status({ up }: { up: boolean }) {
  return (
    <span className={`status ${up ? 'up' : 'down'}`}>
      <span className="dot" aria-hidden="true" />{up ? 'Online' : 'Not responding'}
    </span>
  );
}

function Tile({ d, up }: { d: Dashboard; up: boolean }) {
  return (
    <a className="tile" href={d.url} target="_blank" rel="noopener">
      <div className="tile-top">
        <span className="tile-icon"><Icon name={d.icon} /></span>
        <Status up={up} />
      </div>
      <div className="tile-body">
        <span className="tile-name">{d.name}</span>
        <span className="tile-purpose">{d.purpose}</span>
      </div>
    </a>
  );
}

function Row({ d, up }: { d: Dashboard; up: boolean }) {
  return (
    <a className="tile row-tile" href={d.url} target="_blank" rel="noopener">
      <span className="tile-icon"><Icon name={d.icon} /></span>
      <span className="tile-body">
        <span className="tile-name">{d.name}</span>
        <span className="tile-purpose">{d.purpose}</span>
      </span>
      <Status up={up} />
    </a>
  );
}

export default async function Home() {
  const me = await requireUser();
  const all = GROUPS.flatMap((g) => g.dashboards);
  const [today, auto, ...ups] = await Promise.all([getToday(), scheduleToday(), ...all.map((d) => isUp(d.url))]);
  const upOf = new Map(all.map((d, i) => [d.url, ups[i] as boolean]));
  const [core, ...grouped] = GROUPS;

  // Today strip: read from arkansasrazorbacks.com; an admin override in Settings wins for that card.
  type Stat = { label: string; value: string; sub: string; href?: string };
  const autoStat = (label: string) => auto?.stats.find((x) => x.label === label);
  const nextOverride: Stat | null = today.next_opponent
    ? { label: 'Next game', value: today.next_opponent, sub: [today.next_when, today.next_venue].filter(Boolean).join(' · ') } : null;
  const recordOverride: Stat | null = today.record
    ? { label: 'Record', value: today.record, sub: today.conf_record ? `SEC ${today.conf_record}` : '' } : null;
  const stats = [nextOverride ?? autoStat('Next game'), recordOverride ?? autoStat('Record'), recruitingToday()]
    .filter(Boolean) as Stat[];

  return (
    <Shell me={me} active="home" title="Home">
      <main className="hub">
        <div className="hub-inner">
          {stats.length > 0 ? (
            <section aria-labelledby="today-h" className="today">
              <h2 id="today-h" className="section-label">Today</h2>
              <div className="today-strip">
                {stats.map((s) => s.href ? (
                  <a key={s.label} className="stat stat-link" href={s.href} target="_blank" rel="noopener"
                    aria-label={`${s.label}: ${s.value}. Open the full NCAA recruiting calendar`}>
                    <span className="stat-label">{s.label} <Icon name="external" size={12} width={2} /></span>
                    <span className="stat-value">{s.value}</span>
                    {s.sub && <span className="stat-sub">{s.sub}</span>}
                  </a>
                ) : (
                  <div key={s.label} className="stat">
                    <span className="stat-label">{s.label}</span>
                    <span className="stat-value">{s.value}</span>
                    {s.sub && <span className="stat-sub">{s.sub}</span>}
                  </div>
                ))}
              </div>
              {auto && (
                <p className="source-note">
                  Schedule and record from <a href={auto.sourceUrl} target="_blank" rel="noopener">{auto.source}</a>, updated daily at midnight · Recruiting periods from the NCAA Division I Softball calendar
                </p>
              )}
            </section>
          ) : me.role === 'admin' ? (
            <a href="/settings#today" className="today-empty">The schedule on arkansasrazorbacks.com couldn’t be read right now. You can enter the next game and record in Settings.</a>
          ) : null}

          <section aria-label="Dashboards" className="core-grid">
            {core.dashboards.map((d) => <Tile key={d.url} d={d} up={upOf.get(d.url)!} />)}
          </section>

          <div className="group-grid">
            {grouped.map((g) => (
              <section key={g.title} aria-labelledby={`g-${g.title}`} className="group">
                <h2 id={`g-${g.title}`} className="section-label">{g.title}</h2>
                {g.dashboards.map((d) => <Row key={d.url} d={d} up={upOf.get(d.url)!} />)}
              </section>
            ))}
          </div>
        </div>
      </main>
    </Shell>
  );
}
