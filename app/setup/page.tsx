import { redirect } from 'next/navigation';
import { q } from '@/lib/db';
import { Notice, str, type SP } from '@/lib/ui';
import { setupAdmin } from '../actions/auth';

export const dynamic = 'force-dynamic';

export default async function SetupPage({ searchParams }: { searchParams: SP }) {
  const [{ n }] = await q<{ n: number }>('select count(*)::int as n from users');
  if (n > 0) redirect('/login');
  const sp = await searchParams;
  return (
    <div className="auth-page">
      <div className="auth card stack">
        <div>
          <p className="eyebrow dark">The Hog Pen</p>
          <h1>Create the admin account</h1>
          <p className="muted" style={{ margin: 0 }}>This page only works once, before anyone has an account.</p>
        </div>
        <Notice error={str(sp.error)} />
        <form action={setupAdmin} className="stack">
          <input type="hidden" name="token" value={str(sp.token)} />
          <label className="form-field">Your name<input name="name" autoComplete="name" required /></label>
          <label className="form-field">Email<input name="email" type="email" autoComplete="username" required /></label>
          <label className="form-field">Password (12+ characters)<input name="password" type="password" minLength={12} autoComplete="new-password" required /></label>
          <button className="primary" type="submit">Create account</button>
        </form>
      </div>
    </div>
  );
}
