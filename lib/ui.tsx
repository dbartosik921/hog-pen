import type { ReactNode } from 'react';

export type SP = Promise<Record<string, string | string[] | undefined>>;
export const str = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

export function Notice({ error, ok }: { error?: string; ok?: ReactNode }) {
  if (error) return <div className="notice bad" role="alert">{error}</div>;
  if (ok) return <div className="notice ok" role="status">{ok}</div>;
  return null;
}

export const when = (d: string | Date) =>
  new Date(d).toLocaleString('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

/** "Chrome on Mac", "Safari on iPhone"... from the browser's user agent. */
export function device(ua: string | null): string {
  const s = ua ?? '';
  const browser = /Edg\//.test(s) ? 'Edge' : /CriOS|Chrome\//.test(s) ? 'Chrome' : /FxiOS|Firefox\//.test(s) ? 'Firefox' : /Safari\//.test(s) ? 'Safari' : 'Browser';
  const os = /iPhone/.test(s) ? 'iPhone' : /iPad/.test(s) ? 'iPad' : /Android/.test(s) ? 'Android' : /Mac OS X|Macintosh/.test(s) ? 'Mac' : /Windows/.test(s) ? 'Windows' : /Linux/.test(s) ? 'Linux' : 'unknown device';
  return `${browser} on ${os}`;
}
