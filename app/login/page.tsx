import { redirect } from 'next/navigation';
import { getUser, IDLE_HOURS, MAX_HOURS } from '@/lib/auth';
import { Notice, str, type SP } from '@/lib/ui';
import { login } from '../actions/auth';

export const dynamic = 'force-dynamic';

export default async function LoginPage({ searchParams }: { searchParams: SP }) {
  if (await getUser()) redirect('/');
  const sp = await searchParams;
  return (
    <div className="auth-page">
      <div className="auth card stack">
        <div className="auth-brand">
          <img src="/assets/razorback-full-color.png" alt="" width={566} height={250} />
          <div>
            <p className="eyebrow dark">The Hog Pen</p>
            <h1>Arkansas Softball</h1>
          </div>
        </div>
        <p className="muted" style={{ margin: 0 }}>Sign in with your staff email.</p>
        <Notice error={str(sp.error)} ok={sp.everywhere ? 'You’re signed out on every device.' : undefined} />
        {sp.expired && !sp.error && (
          <div className="notice">You were signed out for security: sessions end after {IDLE_HOURS} hours without activity, and {MAX_HOURS / 24} days after signing in. Sign in again to continue.</div>
        )}
        <form action={login} className="stack">
          <label className="form-field">Email<input name="email" type="email" autoComplete="username" required /></label>
          <label className="form-field">Password<input name="password" type="password" autoComplete="current-password" required /></label>
          <button className="primary" type="submit">Sign in</button>
        </form>
        <p className="faint" style={{ margin: 0 }}>Forgot your password? Ask an admin to reset it.</p>
      </div>
    </div>
  );
}
