-- =====================================================================
-- Migration 002: student challenges (appeals) + rename to Cheatchecker
--
-- Safe to run on the live database: it only ADDS a table and renames
-- the demo e-mail addresses. No data is deleted. Safe to run twice.
-- =====================================================================

-- 12. appeals: a student challenges a confirmed copying decision
create table if not exists appeals (
  id           integer generated always as identity primary key,
  flag_id      integer not null references flags(id) on delete cascade,
  student_id   integer not null references users(id) on delete cascade,
  reason       text not null check (char_length(btrim(reason)) between 20 and 2000),
  status       text not null default 'open'
                 check (status in ('open', 'accepted', 'rejected')),
  response     text,                                   -- teacher's reply
  decided_by   integer references users(id),
  decided_at   timestamptz,
  created_at   timestamptz not null default now(),
  unique (flag_id, student_id),                        -- one challenge per student per flag
  check ((status = 'open') = (decided_at is null))
);

create index if not exists appeals_flag_idx    on appeals (flag_id);
create index if not exists appeals_student_idx on appeals (student_id);

-- Demo accounts follow the new name
update users
   set email = replace(email, '@verbatim.test', '@cheatchecker.test')
 where email like '%@verbatim.test';
