import { requireUser } from '@/lib/auth';
import { GROUPS, type Dashboard } from '@/lib/dashboards';
import { getToday, isUp } from '@/lib/hub';
import { scheduleToday } from '@/lib/schedule';
import { recruitingToday } from '@/lib/recruiting';
import { scoresToday } from '@/lib/scores';
import { secStandings } from '@/lib/standings';
import { armcareToday } from '@/lib/armcare';
import { ArmcareCard } from '@/components/ArmcareCard';
import { plannerNext10, practiceToday } from '@/lib/planner';
import { PlannerCard } from '@/components/PlannerCard';
import { ScoresBox } from '@/components/ScoresBox';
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

type TabId = 'rundown' | 'dashboards';

export default async function Home({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const me = await requireUser();
  const tab: TabId = (await searchParams).tab === 'dashboards' ? 'dashboards' : 'rundown';
  const tabs = [
    { label: 'The Rundown', href: '/', current: tab === 'rundown' },
    { label: 'Dashboards', href: '/?tab=dashboards', current: tab === 'dashboards' },
  ];

  return (
    <Shell me={me} active="home" title="Home" tabs={tabs}>
      <main className="hub">
        <div className="hub-inner">
          {tab === 'dashboards' ? <DashboardsTab /> : <RundownTab role={me.role} />}
        </div>
      </main>
    </Shell>
  );
}

/** Dashboards tab: the main row of tiles, then the grouped boxes (Recruiting, Analytics, Camp). Only this tab pings the dashboards. */
async function DashboardsTab() {
  const all = GROUPS.flatMap((g) => g.dashboards);
  const ups = await Promise.all(all.map((d) => isUp(d.url)));
  const upOf = new Map(all.map((d, i) => [d.url, ups[i]]));
  const [core, ...grouped] = GROUPS;

  return (
    <>
      <section aria-labelledby="dash-h" className="dash">
        <h2 id="dash-h" className="section-label">Dashboards</h2>
        <div className="core-grid">
          {core.dashboards.map((d) => <Tile key={d.url} d={d} up={upOf.get(d.url)!} />)}
        </div>
      </section>

      <div className="group-grid">
        {grouped.map((g) => (
          <section key={g.title} aria-labelledby={`g-${g.title}`} className="group">
            <h2 id={`g-${g.title}`} className="section-label">{g.title}</h2>
            {g.dashboards.map((d) => <Row key={d.url} d={d} up={upOf.get(d.url)!} />)}
          </section>
        ))}
      </div>
    </>
  );
}

/** The Rundown tab: Next 10 Days, The Rundown strip and ArmCare, then D1 Scores and SEC Standings. */
async function RundownTab({ role }: { role: string }) {
  const [today, auto, scores, standings, armcare, planner] = await Promise.all([
    getToday(), scheduleToday(), scoresToday(), secStandings(), armcareToday(), plannerNext10(),
  ]);

  // The Rundown (today's practice from the Team Planner, next game, record, recruiting, ArmCare). Next game and record are read from arkansasrazorbacks.com; an admin override in Settings wins for that card.
  type Stat = { label: string; value: string; sub: string; href?: string; aria?: string };
  const autoStat = (label: string) => auto?.stats.find((x) => x.label === label);
  const nextOverride: Stat | null = today.next_opponent
    ? { label: 'Next game', value: today.next_opponent, sub: [today.next_when, today.next_venue].filter(Boolean).join(' · ') } : null;
  const recordOverride: Stat | null = today.record
    ? { label: 'Record', value: today.record, sub: today.conf_record ? `SEC ${today.conf_record}` : '' } : null;
  const stats = [practiceToday(planner), nextOverride ?? autoStat('Next game'), recordOverride ?? autoStat('Record'), recruitingToday()]
    .filter(Boolean) as Stat[];

  return (
    <>
      <PlannerCard card={planner} />

      {stats.length > 0 ? (
        <section aria-labelledby="today-h" className="today">
          <h2 id="today-h" className="section-label">The Rundown</h2>
          <div className="today-strip">
            {stats.map((s) => s.href ? (
              <a key={s.label} className="stat stat-link" href={s.href} target="_blank" rel="noopener"
                aria-label={s.aria ?? `${s.label}: ${s.value}. Open the full NCAA recruiting calendar`}>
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
          {armcare && <ArmcareCard card={armcare} />}
          {auto && (
            <p className="source-note">
              Schedule and record from <a href={auto.sourceUrl} target="_blank" rel="noopener">{auto.source}</a>, updated daily at midnight · Recruiting periods from the NCAA Division I Softball calendar{armcare && armcare.state !== 'off' ? ' · ArmCare Fresh-exam alerts, read at 7:30 AM and on refresh' : ''}
            </p>
          )}
        </section>
      ) : role === 'admin' ? (
        <a href="/settings#today" className="today-empty">The schedule on arkansasrazorbacks.com couldn’t be read right now. You can enter the next game and record in Settings.</a>
      ) : null}

      <div className="info-grid">
        {scores ? (
          <ScoresBox games={scores.games} dateLabel={scores.dateLabel} link={scores.link} />
        ) : (
          <section className="panel" aria-labelledby="scores-h">
            <div className="panel-head"><h2 id="scores-h" className="section-label">D1 Scores</h2></div>
            <p className="panel-empty">Scores aren’t available right now.</p>
            <a className="panel-foot" href="https://d1softball.com/scores/" target="_blank" rel="noopener">Open D1Softball scores ↗</a>
          </section>
        )}

        <section className="panel" aria-labelledby="standings-h">
          <div className="panel-head">
            <h2 id="standings-h" className="section-label">SEC Standings{standings ? ` · ${standings.season}` : ''}</h2>
          </div>
          {standings ? (
            <div className="panel-scroll" tabIndex={0} aria-label="SEC standings">
              <table className="standings">
                <thead>
                  <tr><th scope="col">#</th><th scope="col">Team</th><th scope="col">SEC</th><th scope="col">GB</th><th scope="col">Overall</th><th scope="col">Strk</th></tr>
                </thead>
                <tbody>
                  {standings.rows.map((r) => (
                    <tr key={r.team} className={r.team === 'Arkansas' ? 'ark' : undefined}>
                      <td>{r.tied ? `T${r.rank}` : r.rank}</td>
                      <th scope="row">{r.team}</th>
                      <td>{r.conf}</td>
                      <td>{r.gb}</td>
                      <td>{r.overall}</td>
                      <td className={r.streak.startsWith('W') ? 'strk-w' : r.streak.startsWith('L') ? 'strk-l' : undefined}>{r.streak}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="panel-empty">Standings aren’t available right now.</p>
          )}
          <a className="panel-foot" href={standings?.link ?? 'https://stats.secsports.com/?sport=softball#standings'} target="_blank" rel="noopener">Full standings on SECsports ↗</a>
        </section>
      </div>
    </>
  );
}
