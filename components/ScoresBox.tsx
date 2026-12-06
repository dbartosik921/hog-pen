'use client';
import { useMemo, useState } from 'react';
import type { ScoreGame } from '@/lib/scores';

type Filter = 'all' | 'top25' | 'sec';
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'top25', label: 'Top 25' },
  { id: 'sec', label: 'SEC' },
];

function Team({ s, final }: { s: ScoreGame['home']; final: boolean }) {
  return (
    <div className={`sc-team${final && s.winner ? ' won' : ''}`}>
      <span className="sc-name">
        {s.rank && <span className="sc-rank">{s.rank}</span>}
        {s.name}
        {s.record && <span className="sc-rec">{s.record.split(',')[0]}</span>}
      </span>
      <span className="sc-runs">{s.runs ?? ''}</span>
    </div>
  );
}

/** Compact, scrollable list of today's D1 games with All / Top 25 / SEC filters. Arkansas games are pinned first. */
export function ScoresBox({ games, dateLabel, link }: { games: ScoreGame[]; dateLabel: string; link: string }) {
  const [filter, setFilter] = useState<Filter>('all');
  const shown = useMemo(
    () => games.filter((g) => filter === 'all' || (filter === 'top25' ? g.top25 : g.sec)),
    [games, filter],
  );
  const live = games.filter((g) => g.state === 'live').length;

  return (
    <section className="panel" aria-labelledby="scores-h">
      <div className="panel-head">
        <h2 id="scores-h" className="section-label">D1 Scores · {dateLabel}</h2>
        {live > 0 && <span className="live-pill"><span className="live-dot" aria-hidden="true" />{live} live</span>}
      </div>
      {games.length > 0 && (
        <div className="chips" role="group" aria-label="Filter games">
          {FILTERS.map((f) => (
            <button key={f.id} type="button" className={`chip${filter === f.id ? ' on' : ''}`} aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>
              {f.label}
            </button>
          ))}
          <span className="chip-count">{shown.length} {shown.length === 1 ? 'game' : 'games'}</span>
        </div>
      )}
      <div className="panel-scroll" tabIndex={0} aria-label="Games">
        {games.length === 0 ? (
          <p className="panel-empty">No Games Today</p>
        ) : shown.length === 0 ? (
          <p className="panel-empty">No {filter === 'sec' ? 'SEC' : 'Top 25'} games today</p>
        ) : (
          shown.map((g) => (
            <div key={g.key} className={`sc-game${g.arkansas ? ' ark' : ''}`}>
              <span className={`sc-status ${g.state}`}>{g.status}</span>
              <div className="sc-teams">
                <Team s={g.road} final={g.state === 'final'} />
                <Team s={g.home} final={g.state === 'final'} />
              </div>
            </div>
          ))
        )}
      </div>
      <a className="panel-foot" href={link} target="_blank" rel="noopener">Full scoreboard on D1Softball ↗</a>
    </section>
  );
}
