import { cookies } from 'next/headers';
import type { ReactNode } from 'react';
import { ALL_DASHBOARDS, GROUPS } from '@/lib/dashboards';
import { Sidebar } from './Sidebar';
import { Search } from './Search';
import type { Me } from './UserMenu';

/** The signed-in frame: collapsible sidebar on the left, slim top bar (title, search, date) above the page. */
export async function Shell({ me, active, title, children }: { me: Me; active: 'home' | 'settings'; title: string; children: ReactNode }) {
  const jar = await cookies();
  const collapsed = jar.get('hp_sidebar')?.value === 'collapsed';
  const theme = jar.get('hp_theme')?.value === 'light' ? 'light' : 'dark';
  const today = new Date().toLocaleDateString('en-US', { timeZone: 'America/Chicago', weekday: 'long', month: 'long', day: 'numeric' });
  const groups = GROUPS.map((g) => ({ title: g.title, items: g.dashboards.map(({ name, url, icon }) => ({ name, url, icon })) }));

  return (
    <div className="shell">
      <Sidebar groups={groups} active={active} initialCollapsed={collapsed} me={me} theme={theme} />
      <div className="main-col">
        <header className="topbar">
          <div className="topbar-title">
            <h1>{title}</h1>
            <span>Arkansas Softball</span>
          </div>
          <Search items={ALL_DASHBOARDS} />
          <span className="topbar-date">{today}</span>
        </header>
        {children}
      </div>
    </div>
  );
}
