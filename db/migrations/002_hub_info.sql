-- Small admin-edited facts shown in the Today strip on the home page (next game, record).
create table hub_info (
  key        text primary key,
  value      text not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references users(id) on delete set null
);
