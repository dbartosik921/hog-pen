import { currentSessionId, IDLE_HOURS, MAX_HOURS, requireUser } from '@/lib/auth';
import { q } from '@/lib/db';
import { device, Notice, str, when, type SP } from '@/lib/ui';
import { Shell } from '@/components/Shell';
import { getToday } from '@/lib/hub';
import {
  addStaff, changeOwnPassword, logout, resetStaffPassword, saveToday, setStaffActive, setStaffRole,
  signOutEverywhere, signOutOtherDevices, signOutStaff,
} from '../actions/auth';

export const dynamic = 'force-dynamic';

type Sess = { id: string; created_at: string | Date; last_seen_at: string | Date; expires_at: string | Date; user_agent: string | null };
type Staff = { id: string; name: string; email: string; role: 'admin' | 'coach'; active: boolean; devices: number; last_seen: string | Date | null };

const MESSAGES: Record<string, string> = {
  welcome: 'Your admin account is ready. Add the rest of the staff below.',
  added: 'Staff member added. Share their email and temporary password with them; they can change it in Settings.',
  role: 'Role updated.',
  selfcoach: 'You’re now a coach, so staff management is hidden for you.',
  reset: 'Password reset. They’ve been signed out everywhere.',
  signedout: 'Signed out on every device.',
  password: 'Password changed. You’ve been signed out on your other devices.',
  others: 'Signed out on your other devices.',
  today: 'Rundown overrides saved.',
};

export default async function SettingsPage({ searchParams }: { searchParams: SP }) {
  const me = await requireUser();
  const sp = await searchParams;
  const isAdmin = me.role === 'admin';
  const [today, sessions, current, staff] = await Promise.all([
    isAdmin ? getToday() : Promise.resolve({} as Awaited<ReturnType<typeof getToday>>),
    q<Sess>(`select id, created_at, last_seen_at, expires_at, user_agent from sessions
             where user_id = $1 and revoked_at is null and expires_at > now() and last_seen_at > now() - make_interval(hours => $2)
             order by last_seen_at desc`, [me.id, IDLE_HOURS]),
    currentSessionId(),
    isAdmin
      ? q<Staff>(`select u.id, u.name, u.email, u.role, u.active,
            (select count(*)::int from sessions s where s.user_id = u.id and s.revoked_at is null and s.expires_at > now()
               and s.last_seen_at > now() - make_interval(hours => $1)) devices,
            (select max(last_seen_at) from sessions s where s.user_id = u.id) last_seen
          from users u order by u.active desc, (u.role = 'admin') desc, u.name`, [IDLE_HOURS])
      : Promise.resolve([] as Staff[]),
  ]);

  return (
    <Shell me={me} active="settings" title="Settings">
        <main className="page">
          <div className="wrap stack-lg">
            <Notice error={str(sp.error)} ok={MESSAGES[str(sp.ok)]} />

            {/* ---------- my account ---------- */}
            <section className="card row-between">
              <div>
                <h2 style={{ marginBottom: 4 }}>{me.name}</h2>
                <p className="muted" style={{ margin: 0 }}>{me.email} <span className={`pill ${me.role}`}>{me.role === 'admin' ? 'Admin' : 'Coach'}</span></p>
              </div>
              <form action={logout}><button type="submit">Sign out</button></form>
            </section>

            <div className="two-col">
              <section className="card stack">
                <h2>Where you’re signed in</h2>
                <p className="muted" style={{ margin: 0 }}>
                  For security, you’re signed out after {IDLE_HOURS} hours without activity and {MAX_HOURS / 24} days after signing in, whichever comes first.
                </p>
                <div className="tablewrap"><table className="data">
                  <thead><tr><th>Device</th><th>Signed in</th><th>Last active</th></tr></thead>
                  <tbody>{sessions.map((s) => (
                    <tr key={s.id}>
                      <td>{device(s.user_agent)}{s.id === current && <span className="pill coach" style={{ marginLeft: 6 }}>this device</span>}</td>
                      <td>{when(s.created_at)}</td>
                      <td>{when(s.last_seen_at)}</td>
                    </tr>))}</tbody>
                </table></div>
                <div className="row">
                  <form action={signOutOtherDevices}><button type="submit" disabled={sessions.length < 2}>Sign out other devices</button></form>
                  <form action={signOutEverywhere}><button type="submit">Sign out everywhere</button></form>
                </div>
              </section>

              <form action={changeOwnPassword} className="card stack">
                <h2>Change password</h2>
                <label className="form-field">Current password<input name="current" type="password" autoComplete="current-password" required /></label>
                <label className="form-field">New password (12+ characters)<input name="password" type="password" minLength={12} autoComplete="new-password" required /></label>
                <button className="primary" type="submit">Change password</button>
                <p className="faint" style={{ margin: 0 }}>Changing your password also signs you out on your other devices.</p>
              </form>
            </div>

            {/* ---------- install as an app ---------- */}
            <section className="card stack">
              <div className="row" style={{ gap: 14, flexWrap: 'nowrap' }}>
                <img className="app-icon" src="/icons/icon-192.png" alt="" width={56} height={56} />
                <div>
                  <h2>Install The Hog Pen as an app</h2>
                  <p className="muted" style={{ margin: 0 }}>Opens full screen from your home screen, dock or taskbar, with the cardinal Razorback icon.</p>
                </div>
              </div>
              <div className="install-grid">
                <div>
                  <h3>iPhone or iPad (Safari)</h3>
                  <ol className="install-steps">
                    <li>Tap the <strong>Share</strong> button.</li>
                    <li>Choose <strong>Add to Home Screen</strong>.</li>
                    <li>Tap <strong>Add</strong>.</li>
                  </ol>
                </div>
                <div>
                  <h3>Android (Chrome)</h3>
                  <ol className="install-steps">
                    <li>Tap the <strong>⋮</strong> menu.</li>
                    <li>Choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
                  </ol>
                </div>
                <div>
                  <h3>Computer (Chrome or Edge)</h3>
                  <ol className="install-steps">
                    <li>Click the <strong>install</strong> icon at the right end of the address bar.</li>
                    <li>Choose <strong>Install</strong>.</li>
                  </ol>
                </div>
              </div>
            </section>

            {/* ---------- admin: The Rundown overrides ---------- */}
            {isAdmin && (
              <form action={saveToday} id="today" className="card stack">
                <div>
                  <h2>The Rundown</h2>
                  <p className="muted" style={{ margin: 0 }}>
                    The next game and record fill in automatically from the softball schedule on arkansasrazorbacks.com, updated daily at midnight.
                    Use these fields only to override them (for example, a rainout the site hasn’t posted yet). Leave them blank to use the website.
                  </p>
                </div>
                <div className="form-grid">
                  <label className="form-field">Next opponent<input name="next_opponent" defaultValue={today.next_opponent ?? ''} placeholder="vs Texas" maxLength={120} /></label>
                  <label className="form-field">Date and time<input name="next_when" defaultValue={today.next_when ?? ''} placeholder="Fri, Feb 13 · 6:00 PM" maxLength={120} /></label>
                  <label className="form-field">Venue<input name="next_venue" defaultValue={today.next_venue ?? ''} placeholder="Bogle Park" maxLength={120} /></label>
                  <label className="form-field">Record<input name="record" defaultValue={today.record ?? ''} placeholder="12–3" maxLength={40} /></label>
                  <label className="form-field">SEC record<input name="conf_record" defaultValue={today.conf_record ?? ''} placeholder="4–2" maxLength={40} /></label>
                </div>
                <div><button className="primary" type="submit">Save overrides</button></div>
              </form>
            )}

            {/* ---------- admin: staff accounts ---------- */}
            {isAdmin && (
              <>
                <section className="card stack">
                  <div>
                    <h2>Staff accounts</h2>
                    <p className="muted" style={{ margin: 0 }}>Admins can add staff, switch people between coach and admin, reset passwords, and turn accounts off. Coaches can open The Hog Pen and manage their own account.</p>
                  </div>
                  <div className="tablewrap">
                    <table className="data">
                      <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Signed in</th><th>Reset password</th><th><span className="sr-only">Account on or off</span></th></tr></thead>
                      <tbody>
                        {staff.map((u) => (
                          <tr key={u.id} className={u.active ? undefined : 'off'}>
                            <td>{u.name}{u.id === me.id && <span className="faint"> (you)</span>}{!u.active && <div className="faint">Turned off</div>}</td>
                            <td>{u.email}</td>
                            <td>
                              <form action={setStaffRole} className="row tight">
                                <input type="hidden" name="id" value={u.id} />
                                <label className="sr-only" htmlFor={`role-${u.id}`}>Role for {u.name}</label>
                                <select id={`role-${u.id}`} name="role" defaultValue={u.role}>
                                  <option value="coach">Coach</option>
                                  <option value="admin">Admin</option>
                                </select>
                                <button type="submit">Save</button>
                              </form>
                            </td>
                            <td>
                              {u.devices ? `${u.devices} device${u.devices === 1 ? '' : 's'}` : <span className="faint">Not signed in</span>}
                              {u.last_seen && <div className="faint">Last active {when(u.last_seen)}</div>}
                              {u.devices > 0 && (
                                <form action={signOutStaff}><input type="hidden" name="id" value={u.id} /><button className="link" type="submit">Sign out all devices</button></form>
                              )}
                            </td>
                            <td>
                              <form action={resetStaffPassword} className="row tight">
                                <input type="hidden" name="id" value={u.id} />
                                <label className="sr-only" htmlFor={`pw-${u.id}`}>New temporary password for {u.name}</label>
                                <input id={`pw-${u.id}`} name="password" type="text" minLength={12} placeholder="Temporary password" required style={{ width: 165 }} />
                                <button type="submit">Reset</button>
                              </form>
                            </td>
                            <td>
                              {u.id !== me.id && (
                                <form action={setStaffActive}>
                                  <input type="hidden" name="id" value={u.id} />
                                  <input type="hidden" name="active" value={String(!u.active)} />
                                  <button className="link" type="submit">{u.active ? 'Turn off' : 'Turn on'}</button>
                                </form>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                <form action={addStaff} className="card stack" style={{ maxWidth: 560 }}>
                  <h2>Add a staff member</h2>
                  <label className="form-field">Name<input name="name" autoComplete="off" required /></label>
                  <label className="form-field">Email<input name="email" type="email" autoComplete="off" required /></label>
                  <label className="form-field">Temporary password (12+ characters)<input name="password" type="text" minLength={12} autoComplete="off" required /></label>
                  <label className="form-field">Role
                    <select name="role" defaultValue="coach">
                      <option value="coach">Coach</option>
                      <option value="admin">Admin (can manage staff accounts)</option>
                    </select>
                  </label>
                  <button className="primary" type="submit">Add staff member</button>
                </form>
              </>
            )}
          </div>
        </main>
    </Shell>
  );
}
