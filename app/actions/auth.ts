'use server';
import { redirect } from 'next/navigation';
import { q, one } from '@/lib/db';
import {
  checkNewPassword, checkRateLimit, clearFailures, clientIp, endSession, hashPassword, normEmail,
  recordFailure, requireAdmin, requireUser, revokeSessions, safeEqual, startSession, verifyPassword,
} from '@/lib/auth';

const back = (path: string, msg: string): never => redirect(`${path}${path.includes('?') ? '&' : '?'}error=${encodeURIComponent(msg)}`);
const isId = (id: string) => /^[0-9a-f-]{36}$/i.test(id);

/** How many active admins there are, so the last one can't be removed or demoted. */
async function activeAdmins(): Promise<number> {
  const [{ n }] = await q<{ n: number }>(`select count(*)::int as n from users where role = 'admin' and active`);
  return n;
}

// ---------- sign in / out ----------
export async function login(form: FormData) {
  const ip = await clientIp();
  try { await checkRateLimit(ip); }
  catch (e) {
    const m = (e as Error).message;
    back('/login', m.startsWith('Too many') ? m : 'Sign-in isn’t available right now. Try again in a minute.');
  }
  const email = normEmail(form.get('email'));
  const password = String(form.get('password') || '');
  const row = await one<{ id: string; pw_hash: string | null; active: boolean }>(
    'select id, pw_hash, active from users where email = $1', [email]);
  const ok = !!row && row.active && verifyPassword(password, row.pw_hash);
  if (!ok || !row) {
    await recordFailure(ip);
    back('/login', 'That email and password don’t match.');
  }
  await clearFailures(ip);
  await startSession(row!.id);
  redirect('/');
}

export async function logout() {
  await endSession();
  redirect('/login');
}

/** First admin only. Needs SETUP_TOKEN and an empty users table. */
export async function setupAdmin(form: FormData) {
  const token = String(form.get('token') || '');
  const want = process.env.SETUP_TOKEN || '';
  const here = `/setup?token=${encodeURIComponent(token)}`;
  if (!want || !safeEqual(token, want)) back(here, 'That setup link isn’t valid.');
  const [{ n }] = await q<{ n: number }>('select count(*)::int as n from users');
  if (n > 0) back('/login', 'Setup is already done. Sign in instead.');
  const name = String(form.get('name') || '').trim();
  const email = normEmail(form.get('email'));
  if (!name || !email.includes('@')) back(here, 'Enter your name and email.');
  let pw = '';
  try { pw = checkNewPassword(form.get('password')); } catch (e) { back(here, (e as Error).message); }
  const row = await one<{ id: string }>(
    `insert into users (email, name, role, pw_hash) values ($1, $2, 'admin', $3) returning id`,
    [email, name, hashPassword(pw)]);
  await startSession(row!.id);
  redirect('/settings?ok=welcome');
}

// ---------- admin: staff accounts ----------
export async function addStaff(form: FormData) {
  await requireAdmin();
  const name = String(form.get('name') || '').trim();
  const email = normEmail(form.get('email'));
  const role = form.get('role') === 'admin' ? 'admin' : 'coach';
  if (!name || !email.includes('@')) back('/settings', 'Enter a name and email.');
  let pw = '';
  try { pw = checkNewPassword(form.get('password')); } catch (e) { back('/settings', (e as Error).message); }
  const exists = await one('select 1 from users where email = $1', [email]);
  if (exists) back('/settings', 'Someone already uses that email.');
  await q('insert into users (email, name, role, pw_hash) values ($1, $2, $3, $4)', [email, name, role, hashPassword(pw)]);
  redirect('/settings?ok=added');
}

/** Switch someone between coach and admin. */
export async function setStaffRole(form: FormData) {
  const me = await requireAdmin();
  const id = String(form.get('id') || '');
  const role = form.get('role') === 'admin' ? 'admin' : 'coach';
  if (!isId(id)) redirect('/settings');
  const target = await one<{ role: string; active: boolean }>('select role, active from users where id = $1', [id]);
  if (!target) redirect('/settings');
  if (target!.role === role) redirect('/settings');
  if (role === 'coach' && target!.role === 'admin' && target!.active && (await activeAdmins()) <= 1)
    back('/settings', 'There has to be at least one admin. Make someone else an admin first.');
  await q('update users set role = $2 where id = $1', [id, role]);
  if (id === me.id && role === 'coach') redirect('/settings?ok=selfcoach');
  redirect('/settings?ok=role');
}

/** Sets a new temporary password and signs that person out everywhere. */
export async function resetStaffPassword(form: FormData) {
  await requireAdmin();
  const id = String(form.get('id') || '');
  if (!isId(id)) redirect('/settings');
  let pw = '';
  try { pw = checkNewPassword(form.get('password')); } catch (e) { back('/settings', (e as Error).message); }
  await q('update users set pw_hash = $2, session_version = session_version + 1 where id = $1', [id, hashPassword(pw)]);
  await revokeSessions(id, 'password reset by admin');
  redirect('/settings?ok=reset');
}

export async function setStaffActive(form: FormData) {
  const me = await requireAdmin();
  const id = String(form.get('id') || '');
  const active = form.get('active') === 'true';
  if (!isId(id)) redirect('/settings');
  if (id === me.id && !active) back('/settings', 'You can’t turn off your own account.');
  await q('update users set active = $2, session_version = session_version + 1 where id = $1', [id, active]);
  if (!active) await revokeSessions(id, 'account turned off');
  redirect('/settings');
}

/** An admin signs someone out of every device (lost phone, shared computer, staff leaving). */
export async function signOutStaff(form: FormData) {
  const me = await requireAdmin();
  const id = String(form.get('id') || '');
  if (!isId(id)) redirect('/settings');
  await revokeSessions(id, id === me.id ? 'signed out everywhere' : 'signed out by admin');
  if (id === me.id) { await endSession(); redirect('/login?everywhere=1'); }
  redirect('/settings?ok=signedout');
}

// ---------- admin: The Rundown overrides on the home page ----------
const TODAY_FIELDS = ['next_opponent', 'next_when', 'next_venue', 'record', 'conf_record'] as const;

export async function saveToday(form: FormData) {
  const me = await requireAdmin();
  for (const key of TODAY_FIELDS) {
    const value = String(form.get(key) || '').trim().slice(0, 120);
    if (value) {
      await q(`insert into hub_info (key, value, updated_by) values ($1, $2, $3)
               on conflict (key) do update set value = excluded.value, updated_at = now(), updated_by = excluded.updated_by`, [key, value, me.id]);
    } else {
      await q('delete from hub_info where key = $1', [key]);
    }
  }
  redirect('/settings?ok=today#today');
}

// ---------- everyone: own account ----------
export async function changeOwnPassword(form: FormData) {
  const me = await requireUser();
  const row = await one<{ pw_hash: string }>('select pw_hash from users where id = $1', [me.id]);
  if (!verifyPassword(String(form.get('current') || ''), row?.pw_hash)) back('/settings', 'Your current password isn’t right.');
  let pw = '';
  try { pw = checkNewPassword(form.get('password')); } catch (e) { back('/settings', (e as Error).message); }
  await q('update users set pw_hash = $2, session_version = session_version + 1 where id = $1', [me.id, hashPassword(pw)]);
  // A new password signs out every other device; this browser stays signed in.
  await revokeSessions(me.id, 'password changed', true);
  redirect('/settings?ok=password');
}

export async function signOutOtherDevices() {
  const me = await requireUser();
  await revokeSessions(me.id, 'signed out from another device', true);
  redirect('/settings?ok=others');
}

export async function signOutEverywhere() {
  const me = await requireUser();
  await revokeSessions(me.id, 'signed out everywhere');
  await endSession();
  redirect('/login?everywhere=1');
}

// ---------- ArmCare card ----------
export async function refreshPlanner() {
  await requireUser();
  const { PLANNER_TAG } = await import('@/lib/planner');
  const { revalidatePath, revalidateTag } = await import('next/cache');
  revalidateTag(PLANNER_TAG);
  revalidatePath('/');
}

export async function refreshArmcare() {
  await requireUser();
  const { refreshArmcareNow } = await import('@/lib/armcare');
  const { revalidatePath } = await import('next/cache');
  await refreshArmcareNow();
  revalidatePath('/');
}
