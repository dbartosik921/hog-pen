-- Latest ArmCare read for the Today strip: one row, shared by everyone.
-- Keeps only what the card shows (players with a Fresh-exam Warning or Medical alert, plus counts).
create table armcare_snapshot (
  id           int primary key default 1 check (id = 1),
  data         jsonb,
  fetched_at   timestamptz,   -- last successful read
  attempted_at timestamptz,   -- last try, successful or not (refresh guard)
  error        text,          -- last failure, cleared on success
  auth_failed  boolean not null default false
);
insert into armcare_snapshot (id) values (1);
