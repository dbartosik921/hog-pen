import { requireUser } from '@/lib/auth';
import { GROUPS } from '@/lib/dashboards';
import { Sidebar } from '@/components/Sidebar';

export const dynamic = 'force-dynamic';

export default async function Home() {
  await requireUser();
  return (
    <div className="shell">
      <Sidebar active="home" />
      <div className="content">
        <header className="hero">
          <div className="wrap">
            <p className="eyebrow">The Hog Pen</p>
            <h1>Arkansas Softball</h1>
          </div>
        </header>

        <main className="field">
          <div className="wrap groups">
            {GROUPS.map((g) => {
              const id = g.title ? `g-${g.title.toLowerCase().replace(/\W+/g, '-')}` : undefined;
              return (
                <section key={g.title ?? 'main'} aria-labelledby={id} aria-label={g.title ? undefined : 'Dashboards'}>
                  {g.title && <h2 id={id}>{g.title}</h2>}
                  <ul className="tiles" role="list">
                    {g.dashboards.map((d) => (
                      <li key={d.url}>
                        <a className="tile" href={d.url} target="_blank" rel="noopener">
                          <span className="mono" aria-hidden="true">{d.mono}</span>
                          <span className="name">{d.name}</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        </main>
      </div>
    </div>
  );
}
