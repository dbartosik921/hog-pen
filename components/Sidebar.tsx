import { GROUPS } from '@/lib/dashboards';

/** Left-hand menu: Home, every dashboard (grouped like the tiles), and Settings pinned at the bottom. */
export function Sidebar({ active }: { active: 'home' | 'settings' }) {
  return (
    <aside className="sidebar">
      <a className="brand" href="/" aria-label="The Hog Pen home">
        <img src="/assets/razorback-two-color.png" alt="" width={566} height={250} />
        <span>The Hog Pen</span>
      </a>
      <nav aria-label="Dashboards" className="nav-main">
        <a href="/" aria-current={active === 'home' ? 'page' : undefined}>Home</a>
        {GROUPS.map((g) => (
          <div key={g.title ?? 'main'} className="nav-group">
            {g.title && <span className="nav-label">{g.title}</span>}
            {g.dashboards.map((d) => (
              <a key={d.url} href={d.url} target="_blank" rel="noopener">{d.name}</a>
            ))}
          </div>
        ))}
      </nav>
      <nav aria-label="Account" className="nav-bottom">
        <a href="/settings" aria-current={active === 'settings' ? 'page' : undefined}>
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></svg>
          Settings
        </a>
      </nav>
    </aside>
  );
}
