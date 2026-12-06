'use client';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/lib/icons';
import { logout } from '@/app/actions/auth';

export type Me = { name: string; email: string; role: 'admin' | 'coach' };

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?';

/** Your name at the bottom of the menu. Opens Settings, the light/dark switch and Sign out. */
export function UserMenu({ me, theme, compact, active }: { me: Me; theme: 'dark' | 'light'; compact: boolean; active: boolean }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState(theme);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const switchTheme = () => {
    const next = mode === 'dark' ? 'light' : 'dark';
    setMode(next);
    document.documentElement.dataset.theme = next;
    document.cookie = `hp_theme=${next}; path=/; max-age=31536000; samesite=lax; secure`;
  };

  return (
    <div className="user-menu" ref={box}>
      {open && (
        <div className="menu-pop" role="menu">
          <div className="menu-who">
            <div className="who-name">{me.name}</div>
            <div className="who-mail">{me.email}</div>
          </div>
          <a href="/settings" role="menuitem" className="navi">
            <Icon name="settings" size={16} />Settings
          </a>
          <button type="button" role="menuitem" className="navi" onClick={switchTheme}>
            <Icon name={mode === 'dark' ? 'sun' : 'moon'} size={16} />{mode === 'dark' ? 'Light mode' : 'Dark mode'}
          </button>
          <form action={logout}>
            <button type="submit" role="menuitem" className="navi"><Icon name="signout" size={16} />Sign out</button>
          </form>
        </div>
      )}
      <button type="button" className={`user-btn${active ? ' active' : ''}`} onClick={() => setOpen(!open)}
        aria-haspopup="menu" aria-expanded={open} aria-label={`Account menu for ${me.name}`} title={compact ? me.name : undefined}>
        <span className="avatar" aria-hidden="true">{initials(me.name)}</span>
        <span className="nav-text user-text">
          <span className="who-name">{me.name}</span>
          <span className="who-role">{me.role === 'admin' ? 'Admin' : 'Coach'}</span>
        </span>
        <span className="nav-text"><Icon name="up" size={16} width={2} /></span>
      </button>
    </div>
  );
}
