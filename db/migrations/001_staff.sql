-- The Hog Pen: staff accounts and sign-in sessions.
-- Same design as the Recruit Database: one account per staff member, role is admin or coach,
-- server-side sessions (the cookie holds a random token; only its SHA-256 hash is stored here).

create extension if not exists pgcrypto;

create table users (
  id              uuid primary key default gen_random_uuid(),
  email           text not null unique check (email = lower(email)),
  name            text not null,
  role            text not null default 'coach' check (role in ('admin', 'coach')),
  pw_hash         text,
  session_version int  not null default 1,
  active          boolean not null default true,
  created_at      timestamptz not null default now()
);

create table login_attempts (
  ip text not null,
  at timestamptz not null default now()
);
create index login_attempts_at on login_attempts (at);

create table sessions (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references users(id) on delete cascade,
  token_hash     text not null unique,
  created_at     timestamptz not null default now(),
  last_seen_at   timestamptz not null default now(),
  expires_at     timestamptz not null,
  revoked_at     timestamptz,
  revoked_reason text,
  user_agent     text,
  ip             text
);
create index sessions_user on sessions (user_id) where revoked_at is null;
