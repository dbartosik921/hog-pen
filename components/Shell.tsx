import { cookies } from 'next/headers';
import type { ReactNode } from 'react';
import { ALL_DASHBOARDS, GROUPS } from '@/lib/dashboards';
import { Sidebar } from './Sidebar';
import { Search } from './Search';
import type { Me } from './UserMenu';

export type Tab = { label: string; href: string; current: boolean };

/** The signed-in frame: collapsible sidebar on the left, slim top bar (title, search, date) above the page, and an optional tab row under it. */
export async function Shell({ me, active, title, tabs, children }: {
  me: Me; active: 'home' | 'settings'; title: string; tabs?: Tab[]; children: ReactNode;
}) {
  const jar = await cookies();
  const collapsed = jar.get('hp_sidebar')?.value === 'collapsed';
  const theme = jar.get('hp_theme')?.value === 'light' ? 'light' : 'dark';
  const today = new Date().toLocaleDateString('en-US', { timeZone: 'America/Chicago', weekday: 'long', month: 'long', day: 'numeric' });
  const groups = GROUPS.map((g) => ({ title: g.title, items: g.dashboards.map(({ name, url, icon }) => ({ name, url, icon })) }));

  return (
    <div className="shell">
      <Sidebar groups={groups} active={active} initialCollapsed={collapsed} me={me} theme={theme} />
      <div className="main-col">
        <div className="topbar-stack">
          <header className="topbar">
            <div className="topbar-title">
              <h1>{title}</h1>
              <span>Arkansas Softball</span>
            </div>
            <Search items={ALL_DASHBOARDS} />
            <span className="topbar-date">{today}</span>
          </header>
          {tabs && (
            <nav className="topbar-tabs" aria-label={`${title} sections`}>
              {tabs.map((t) => (
                <a key={t.href} href={t.href} className="tab" aria-current={t.current ? 'page' : undefined}>{t.label}</a>
              ))}
            </nav>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}
