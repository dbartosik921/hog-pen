'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon, type IconName } from '@/lib/icons';

type Item = { name: string; url: string; icon: IconName; purpose: string; group: string | null };

/** Dashboard search in the top bar. ⌘K / Ctrl+K focuses it; arrows + Enter open a result in a new tab. */
export function Search({ items }: { items: Item[] }) {
  const [text, setText] = useState('');
  const [sel, setSel] = useState(0);
  const [focused, setFocused] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); input.current?.focus(); input.current?.select(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const results = useMemo(() => {
    const s = text.trim().toLowerCase();
    if (!s) return [];
    return items.filter((i) => `${i.name} ${i.purpose} ${i.group ?? ''}`.toLowerCase().includes(s)).slice(0, 8);
  }, [text, items]);

  const go = (i: Item) => { window.open(i.url, '_blank', 'noopener'); setText(''); input.current?.blur(); };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setSel((v) => Math.min(v + 1, results.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((v) => Math.max(v - 1, 0)); }
    else if (e.key === 'Enter' && results[sel]) { e.preventDefault(); go(results[sel]); }
    else if (e.key === 'Escape') { setText(''); input.current?.blur(); }
  };

  const showList = focused && text.trim() !== '';
  return (
    <div className="search">
      <label className="search-box">
        <Icon name="search" size={16} width={2} />
        <input ref={input} type="search" aria-label="Search dashboards" placeholder="Search dashboards"
          value={text} onChange={(e) => { setText(e.target.value); setSel(0); }} onKeyDown={onKeyDown}
          onFocus={() => setFocused(true)} onBlur={() => setTimeout(() => setFocused(false), 150)}
          role="combobox" aria-expanded={showList} aria-controls="search-results" aria-autocomplete="list" />
        <kbd>⌘K</kbd>
      </label>
      {showList && (
        <ul id="search-results" className="search-results" role="listbox">
          {results.length === 0 && <li className="search-empty">No dashboards match “{text.trim()}”</li>}
          {results.map((r, i) => (
            <li key={r.url} role="option" aria-selected={i === sel}>
              <button type="button" className={i === sel ? 'on' : undefined} onMouseEnter={() => setSel(i)} onClick={() => go(r)}>
                <span className="tile-icon small"><Icon name={r.icon} size={16} /></span>
                <span className="sr-text"><span className="sr-name">{r.name}</span><span className="sr-sub">{r.group ? `${r.group} · ` : ''}{r.purpose}</span></span>
                <Icon name="external" size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
