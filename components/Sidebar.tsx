'use client';
import { useState } from 'react';
import { Icon, type IconName } from '@/lib/icons';
import { UserMenu, type Me } from './UserMenu';

export type NavGroup = { title: string | null; items: { name: string; url: string; icon: IconName }[] };

/** Left menu. Collapses to an icon rail; the choice is remembered in a cookie so the page renders that way next time. */
export function Sidebar({ groups, active, initialCollapsed, me, theme }: {
  groups: NavGroup[]; active: 'home' | 'settings'; initialCollapsed: boolean; me: Me; theme: 'dark' | 'light';
}) {
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `hp_sidebar=${next ? 'collapsed' : 'open'}; path=/; max-age=31536000; samesite=lax; secure`;
  };

  return (
    <aside className={`sidebar${collapsed ? ' collapsed' : ''}`}>
      <div className="side-head">
        <a href="/" className="brand" aria-label="The Hog Pen home">
          <img src="/icons/icon-192.png" alt="" width={32} height={32} />
          <span className="nav-text">The Hog Pen</span>
        </a>
        <button type="button" className="icon-btn collapse-btn" onClick={toggle} aria-label={collapsed ? 'Expand menu' : 'Collapse menu'} aria-expanded={!collapsed}>
          <Icon name={collapsed ? 'right' : 'left'} size={16} width={2} />
        </button>
      </div>

      <nav aria-label="Dashboards" className="side-nav">
        <a href="/" className="navi" aria-current={active === 'home' ? 'page' : undefined} title="Home">
          <Icon name="home" /><span className="nav-text">Home</span>
        </a>
        {groups.map((g) => (
          <div key={g.title ?? 'main'} className="nav-group">
            {g.title && <span className="nav-label">{g.title}</span>}
            {g.items.map((d) => (
              <a key={d.url} href={d.url} target="_blank" rel="noopener" className="navi" title={d.name}>
                <Icon name={d.icon} /><span className="nav-text">{d.name}</span>
              </a>
            ))}
          </div>
        ))}
      </nav>

      <UserMenu me={me} theme={theme} compact={collapsed} active={active === 'settings'} />
    </aside>
  );
}
